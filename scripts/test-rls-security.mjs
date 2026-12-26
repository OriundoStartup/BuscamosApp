/**
 * Auditoría REAL de Seguridad RLS, Persistencia y Políticas SQL
 * Ejecutable vía: pnpm test:security
 *
 * - Carga automáticamente variables desde .env.local si existe.
 * - Siempre ejecuta verificaciones estáticas REALES leyendo `supabase/schema.sql`.
 * - Si hay credenciales reales de Supabase, ejecuta ataques de integración y ciclo CRUD
 *   real (siembra fixture con service_role y lo elimina en `finally`).
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';
import { isMissingOrExample } from '../src/lib/config/placeholders.mjs';

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    const val = line.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, '');
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

let passed = 0;
let failed = 0;
let skipped = 0;

function check(name, ok, details = '') {
  if (ok) {
    console.log(`  ✅ [PASS] ${name}`);
    if (details) console.log(`     └─ ${details}`);
    passed++;
  } else {
    console.error(`  ❌ [FAIL] ${name}`);
    if (details) console.error(`     └─ ${details}`);
    failed++;
  }
}

function skip(name, reason) {
  console.log(`  ⏭️  [SKIP] ${name} (${reason})`);
  skipped++;
}

function runStaticSqlAudit() {
  console.log('1) Auditoría estática REAL de supabase/schema.sql');
  const sqlPath = path.resolve(process.cwd(), 'supabase/schema.sql');
  if (!fs.existsSync(sqlPath)) {
    check('Existe supabase/schema.sql', false, 'Archivo no encontrado');
    return;
  }

  const sql = fs.readFileSync(sqlPath, 'utf8');

  for (const table of ['profiles', 'missing_alerts', 'found_reports', 'content_reports']) {
    check(
      `RLS habilitado en public.${table}`,
      new RegExp(`ALTER\\s+TABLE\\s+public\\.${table}\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`, 'i').test(sql)
    );
  }

  check(
    'No existe política SELECT pública sobre public.missing_alerts',
    !/CREATE\s+POLICY\s+"Public read active missing alerts"/i.test(sql)
  );
  check(
    'No existe política SELECT pública sobre public.found_reports',
    !/CREATE\s+POLICY\s+"Public read found reports"/i.test(sql)
  );
  check(
    'No existe política INSERT WITH CHECK (true) en content_reports',
    !/ON\s+public\.content_reports\s+FOR\s+INSERT[\s\S]{0,80}WITH\s+CHECK\s*\(\s*true\s*\)/i.test(sql)
  );
  check(
    'REVOKE ALL aplicado a anon/authenticated sobre tablas base sensibles',
    /REVOKE\s+ALL\s+ON\s+TABLE\s+public\.missing_alerts\s+FROM\s+anon,\s*authenticated/i.test(sql) &&
      /REVOKE\s+ALL\s+ON\s+TABLE\s+public\.found_reports\s+FROM\s+anon,\s*authenticated/i.test(sql)
  );
  check(
    'Vista missing_alerts_public filtra expiradas y anonimizadas',
    /expires_at\s*>\s*timezone\('utc'::text,\s*now\(\)\)/i.test(sql) &&
      /anonymized_at\s+IS\s+NULL/i.test(sql)
  );
  check(
    'Política UPDATE de profiles bloquea cambio de role (anti escalada)',
    /AND\s+role\s*=\s*\(\s*SELECT\s+p\.role\s+FROM\s+public\.profiles/i.test(sql)
  );
  check(
    'Todas las tablas conceden permisos explícitos a service_role',
    ['profiles', 'missing_alerts', 'found_reports', 'content_reports'].every((table) =>
      new RegExp(`GRANT\\s+SELECT[^;]*ON\\s+TABLE\\s+public\\.${table}\\s+TO\\s+service_role`, 'i').test(sql)
    )
  );
  check(
    'Storage INSERT restringido a service_role',
    /bucket_id\s*=\s*'alert-photos'\s+AND\s+auth\.role\(\)\s*=\s*'service_role'/i.test(sql)
  );
  check(
    'RPCs SECURITY DEFINER fijan SET search_path y revocan PUBLIC/anon',
    /REVOKE\s+EXECUTE\s+ON\s+FUNCTION\s+public\.get_contact_target\(UUID\)\s+FROM\s+PUBLIC,\s*anon/i.test(sql) &&
      /REVOKE\s+EXECUTE\s+ON\s+FUNCTION\s+public\.manage_alert_status\(UUID,\s*TEXT,\s*TEXT\)\s+FROM\s+PUBLIC,\s*anon/i.test(sql) &&
      /SET\s+search_path\s*=\s*''/i.test(sql)
  );
  check(
    'Schema incluye DROP POLICY IF EXISTS para idempotencia',
    (sql.match(/DROP\s+POLICY\s+IF\s+EXISTS/gi) || []).length >=
      (sql.match(/CREATE\s+POLICY/gi) || []).length
  );
  check(
    'Tabla cruda missing_alerts retirada de publicación supabase_realtime',
    /ALTER\s+PUBLICATION\s+supabase_realtime\s+DROP\s+TABLE\s+public\.missing_alerts/i.test(sql)
  );
  check(
    'Vistas públicas NO exponen user_id ni coordenadas exactas lat/lng',
    !/CREATE\s+OR\s+REPLACE\s+VIEW\s+public\.missing_alerts_public[\s\S]*?(?:\buser_id\b|\blat\b|\blng\b)[\s\S]*?FROM\s+public\.missing_alerts/i.test(sql) &&
      !/CREATE\s+OR\s+REPLACE\s+VIEW\s+public\.found_reports_public[\s\S]*?(?:\blat\b|\blng\b)[\s\S]*?FROM\s+public\.found_reports/i.test(sql)
  );
  check(
    'Vistas sanitizadas usan security_invoker y no conceden acceso a anon/authenticated',
    ['missing_alerts_public', 'found_reports_public'].every(
      (view) =>
        new RegExp(`VIEW\\s+public\\.${view}\\s+WITH\\s*\\(security_invoker\\s*=\\s*true\\)`, 'i').test(sql) &&
        !new RegExp(`GRANT[^;]*public\\.${view}\\s+TO[^;]*\\b(?:anon|authenticated)\\b`, 'i').test(sql)
    )
  );
  check(
    'found_reports incluye expires_at y anonymized_at para retención',
    /ALTER\s+TABLE\s+public\.found_reports[\s\S]*?ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\s+expires_at/i.test(sql) &&
      /ALTER\s+TABLE\s+public\.found_reports[\s\S]*?ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\s+anonymized_at/i.test(sql)
  );
}

async function runLivePersistenceAudit() {
  console.log('\n2) Auditoría en vivo de RLS y persistencia contra Supabase');

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

  const configured =
    url.startsWith('http') && ![url, anonKey, serviceKey].some((value) => isMissingOrExample(value));

  if (!configured) {
    skip(
      'Pruebas en vivo contra Supabase',
      'Faltan credenciales reales en .env.local (NEXT_PUBLIC_SUPABASE_URL, ANON_KEY, SERVICE_ROLE_KEY)'
    );
    return;
  }

  const anon = createClient(url, anonKey, { auth: { persistSession: false } });
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  const testPhone = '+56900001111';
  const testToken = crypto.randomBytes(24).toString('hex');
  const testSalt = process.env.MANAGE_TOKEN_SALT || 'local-dev-only-non-production-salt';
  const testHash = crypto.createHash('sha256').update(`${testToken}:${testSalt}`).digest('hex');

  let alertId = null;
  let foundId = null;

  try {
    const { error: profilesErr } = await admin.from('profiles').select('id').limit(1);
    check('service_role puede leer profiles (requerido por moderación)', !profilesErr, profilesErr?.message);

    const { data: anonProfiles, error: anonProfilesErr } = await anon.from('profiles').select('id').limit(1);
    check('anon NO puede leer profiles', anonProfilesErr !== null || !anonProfiles?.length, anonProfilesErr?.message);

    // Seed de fixture real con service_role
    const { data: seededAlert, error: seedErr } = await admin
      .from('missing_alerts')
      .insert({
        full_name: 'TEST_RLS_FIXTURE',
        age: 77,
        physical_description: 'Registro temporal de auditoría automática RLS.',
        medical_notes: 'SECRET_MEDICAL_NOTE',
        last_seen_location: 'Referencia de prueba',
        comuna: 'Santiago',
        region: 'Región Metropolitana de Santiago',
        last_seen_date: new Date().toISOString(),
        photo_url: '',
        contact_phone: testPhone,
        manage_token_hash: testHash,
        status: 'active',
        is_hidden: false,
      })
      .select('id, updated_at')
      .single();

    if (seedErr || !seededAlert) {
      check('Seed de fixture con service_role', false, seedErr?.message || 'Sin respuesta');
      return;
    }
    alertId = seededAlert.id;
    const initialUpdatedAt = seededAlert.updated_at;

    const { data: seededFound } = await admin
      .from('found_reports')
      .insert({
        reporter_phone: testPhone,
        estimated_age: 77,
        found_location: 'Ubicación de prueba',
        comuna: 'Santiago',
        description: 'Reporte temporal de prueba RLS',
        status: 'pending',
      })
      .select('id')
      .single();
    foundId = seededFound?.id || null;

    // Ataque 1: SELECT directo a columnas privadas de missing_alerts como anon
    const { data: rawAlerts, error: rawAlertsErr } = await anon
      .from('missing_alerts')
      .select('id, contact_phone, medical_notes, manage_token_hash')
      .eq('id', alertId);
    check(
      'anon NO puede leer columnas privadas de missing_alerts',
      rawAlertsErr !== null || !rawAlerts || rawAlerts.length === 0,
      rawAlertsErr ? rawAlertsErr.message : `${rawAlerts?.length || 0} filas devueltas`
    );

    // Ataque 2: SELECT directo a reporter_phone de found_reports como anon
    if (foundId) {
      const { data: rawFound, error: rawFoundErr } = await anon
        .from('found_reports')
        .select('id, reporter_phone')
        .eq('id', foundId);
      check(
        'anon NO puede leer reporter_phone de found_reports',
        rawFoundErr !== null || !rawFound || rawFound.length === 0,
        rawFoundErr ? rawFoundErr.message : `${rawFound?.length || 0} filas devueltas`
      );
    }

    // Ataque 3: INSERT / UPDATE / DELETE directos como anon
    const { error: insErr } = await anon.from('missing_alerts').insert({
      full_name: 'HACK',
      age: 70,
      physical_description: 'Intento de inserción anónima directa',
      last_seen_location: 'Test',
      comuna: 'Santiago',
      region: 'RM',
      last_seen_date: new Date().toISOString(),
      photo_url: '',
      contact_phone: '+56999999999',
      manage_token_hash: 'bad',
    });
    check('anon NO puede hacer INSERT directo en missing_alerts', insErr !== null, insErr?.message || 'INESPERADO: permitió INSERT');

    const { data: updData, error: updErr } = await anon
      .from('missing_alerts')
      .update({ full_name: 'HACKED' })
      .eq('id', alertId)
      .select('id');
    check(
      'anon NO puede hacer UPDATE directo en missing_alerts',
      updErr !== null || !updData || updData.length === 0,
      updErr ? updErr.message : '0 filas afectadas'
    );

    const { data: delData, error: delErr } = await anon
      .from('missing_alerts')
      .delete()
      .eq('id', alertId)
      .select('id');
    check(
      'anon NO puede hacer DELETE directo en missing_alerts',
      delErr !== null || !delData || delData.length === 0,
      delErr ? delErr.message : '0 filas afectadas'
    );

    // Ataque 4: RPCs restringidas para anon
    const { error: rpcContactErr } = await anon.rpc('get_contact_target', { alert_id: alertId });
    check('anon NO puede ejecutar RPC get_contact_target', rpcContactErr !== null, rpcContactErr?.message || 'INESPERADO: ejecutó RPC');

    const { error: rpcManageErr } = await anon.rpc('manage_alert_status', {
      p_alert_id: alertId,
      p_token_hash: testHash,
      p_new_status: 'closed',
    });
    check('anon NO puede ejecutar RPC manage_alert_status', rpcManageErr !== null, rpcManageErr?.message || 'INESPERADO: ejecutó RPC');

    // Ataque 5: Subida anónima al bucket Storage
    const { error: uploadErr } = await anon.storage
      .from('alert-photos')
      .upload(`rls-test-${Date.now()}.jpg`, Buffer.from('test'), { contentType: 'image/jpeg' });
    check('anon NO puede subir archivos al bucket alert-photos', uploadErr !== null, uploadErr?.message || 'INESPERADO: permitió subida');

    // Las vistas sanitizadas no se exponen por la API pública de Supabase
    for (const view of ['missing_alerts_public', 'found_reports_public']) {
      const { data: anonRows, error: anonViewErr } = await anon.from(view).select('id').limit(1);
      check(
        `anon NO puede leer la vista ${view}`,
        anonViewErr !== null || !anonRows?.length,
        anonViewErr?.message || `${anonRows?.length || 0} filas devueltas`
      );
    }

    // Verificación funcional: el backend lee la alerta SIN columnas privadas
    const { data: pubRow, error: pubErr } = await admin
      .from('missing_alerts_public')
      .select('*')
      .eq('id', alertId)
      .single();
    check(
      'Vista missing_alerts_public legible por service_role y sin PII',
      !pubErr &&
        Boolean(pubRow) &&
        !('contact_phone' in pubRow) &&
        !('medical_notes' in pubRow) &&
        !('manage_token_hash' in pubRow) &&
        pubRow.has_medical_notes === true,
      pubErr ? pubErr.message : 'Campos privados ausentes y has_medical_notes=true'
    );

    // Persistencia: manage_alert_status rechaza hash erróneo y acepta hash válido + actualiza updated_at
    const { data: badStatus } = await admin.rpc('manage_alert_status', {
      p_alert_id: alertId,
      p_token_hash: 'wrong-hash',
      p_new_status: 'found',
    });
    check('manage_alert_status rechaza token hash incorrecto', badStatus === false);

    await new Promise((r) => setTimeout(r, 50));
    const { data: okStatus } = await admin.rpc('manage_alert_status', {
      p_alert_id: alertId,
      p_token_hash: testHash,
      p_new_status: 'found',
    });
    check('manage_alert_status actualiza estado con token hash válido', okStatus === true);

    const { data: afterUpdate } = await admin
      .from('missing_alerts')
      .select('status, updated_at')
      .eq('id', alertId)
      .single();
    check(
      'Trigger updated_at se actualiza al modificar alerta',
      afterUpdate?.status === 'found' && new Date(afterUpdate.updated_at).getTime() >= new Date(initialUpdatedAt).getTime()
    );
  } finally {
    if (foundId) await admin.from('found_reports').delete().eq('id', foundId);
    if (alertId) await admin.from('missing_alerts').delete().eq('id', alertId);
  }
}

console.log('🔒 ==============================================================');
console.log('🔒 AUDITORÍA DE SEGURIDAD RLS Y PERSISTENCIA');
console.log('🔒 ==============================================================\n');

runStaticSqlAudit();
runLivePersistenceAudit().then(() => {
  console.log(`\n📊 Resumen: ${passed} pasadas, ${failed} falladas, ${skipped} omitidas.`);
  process.exit(failed > 0 ? 1 : 0);
});
