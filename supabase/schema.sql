-- ==============================================================================
-- Red de Búsqueda Ciudadana – Adultos Mayores (Chile)
-- Esquema de Base de Datos y Políticas de Seguridad RLS (Endurecido)
-- Idempotente y optimizado para Supabase (PostgreSQL 15+)
-- ==============================================================================

-- 1. Extensiones necesarias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 2. Tabla: profiles (Cuidadores y Moderadores con Supabase Auth)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    phone TEXT,
    role TEXT NOT NULL CHECK (role IN ('caregiver', 'moderator')) DEFAULT 'caregiver',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- ==============================================================================
-- 3. Tabla: missing_alerts (Alertas de extravío de adultos mayores)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.missing_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    full_name TEXT NOT NULL,
    nickname TEXT,
    age INTEGER NOT NULL CHECK (age >= 18 AND age <= 130),
    gender TEXT,
    physical_description TEXT NOT NULL,
    medical_notes TEXT, -- Sensible: nunca expuesto en vistas públicas
    last_seen_location TEXT NOT NULL, -- Referencia comunitaria (NUNCA domicilio exacto)
    comuna TEXT NOT NULL,
    region TEXT NOT NULL,
    lat NUMERIC(10, 7),
    lng NUMERIC(10, 7),
    last_seen_date TIMESTAMPTZ NOT NULL,
    photo_url TEXT NOT NULL,
    contact_phone TEXT NOT NULL, -- Privado: protegido contra lectura directa anónima
    manage_token_hash TEXT NOT NULL, -- Hash SHA-256 del token de gestión
    consent_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    status TEXT NOT NULL CHECK (status IN ('active', 'found', 'closed')) DEFAULT 'active',
    is_hidden BOOLEAN NOT NULL DEFAULT false, -- Ocultado por moderación
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (timezone('utc'::text, now()) + INTERVAL '30 days'),
    anonymized_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Columna compatible si se actualiza un esquema previo
ALTER TABLE public.missing_alerts
    ADD COLUMN IF NOT EXISTS anonymized_at TIMESTAMPTZ;

-- Índices para búsquedas de alta concurrencia
CREATE INDEX IF NOT EXISTS idx_missing_alerts_status ON public.missing_alerts(status);
CREATE INDEX IF NOT EXISTS idx_missing_alerts_comuna ON public.missing_alerts(comuna);
CREATE INDEX IF NOT EXISTS idx_missing_alerts_created_at ON public.missing_alerts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_missing_alerts_expires_at ON public.missing_alerts(expires_at);
CREATE INDEX IF NOT EXISTS idx_missing_alerts_token_hash ON public.missing_alerts(manage_token_hash);

-- ==============================================================================
-- 4. Tabla: found_reports (Reportes de personas desorientadas encontradas)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.found_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_phone TEXT NOT NULL, -- Privado: solo accesible por servidor/moderación
    estimated_age INTEGER CHECK (estimated_age >= 18 AND estimated_age <= 130),
    found_location TEXT NOT NULL,
    comuna TEXT NOT NULL,
    lat NUMERIC(10, 7),
    lng NUMERIC(10, 7),
    description TEXT NOT NULL,
    photo_url TEXT,
    status TEXT NOT NULL CHECK (status IN ('pending', 'matched', 'resolved')) DEFAULT 'pending',
    matched_alert_id UUID REFERENCES public.missing_alerts(id) ON DELETE SET NULL,
    is_hidden BOOLEAN NOT NULL DEFAULT false,
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (timezone('utc'::text, now()) + INTERVAL '30 days'),
    anonymized_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.found_reports
    ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ NOT NULL DEFAULT (timezone('utc'::text, now()) + INTERVAL '30 days');
ALTER TABLE public.found_reports
    ADD COLUMN IF NOT EXISTS anonymized_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_found_reports_status ON public.found_reports(status);
CREATE INDEX IF NOT EXISTS idx_found_reports_comuna ON public.found_reports(comuna);
CREATE INDEX IF NOT EXISTS idx_found_reports_created_at ON public.found_reports(created_at DESC);

-- ==============================================================================
-- 5. Tabla: content_reports (Denuncias ciudadanas de contenido engañoso o spam)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.content_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    target_type TEXT NOT NULL CHECK (target_type IN ('missing_alert', 'found_report')),
    target_id UUID NOT NULL,
    reason TEXT NOT NULL,
    details TEXT,
    status TEXT NOT NULL CHECK (status IN ('pending', 'reviewed', 'dismissed')) DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_content_reports_target ON public.content_reports(target_id);
CREATE INDEX IF NOT EXISTS idx_content_reports_status ON public.content_reports(status);

-- ==============================================================================
-- 6. Triggers para auto-actualización de `updated_at`
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_missing_alerts_updated_at ON public.missing_alerts;
CREATE TRIGGER trigger_missing_alerts_updated_at
    BEFORE UPDATE ON public.missing_alerts
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- ==============================================================================
-- 7. Vistas Públicas Sanitizadas (sin teléfonos, sin medical_notes, sin tokens)
--    Solo las lee el backend (service_role), que publica los datos por la API con
--    límite de peticiones. Con security_invoker aplican los permisos y RLS de quien
--    consulta, no los del propietario de la vista.
-- ==============================================================================
CREATE OR REPLACE VIEW public.missing_alerts_public
WITH (security_invoker = true) AS
SELECT
    id,
    full_name,
    nickname,
    age,
    gender,
    physical_description,
    last_seen_location,
    comuna,
    region,
    last_seen_date,
    photo_url,
    status,
    is_hidden,
    expires_at,
    created_at,
    updated_at,
    (medical_notes IS NOT NULL AND trim(medical_notes) <> '') AS has_medical_notes
FROM public.missing_alerts
WHERE is_hidden = false
  AND anonymized_at IS NULL
  AND (status <> 'active' OR expires_at > timezone('utc'::text, now()));

CREATE OR REPLACE VIEW public.found_reports_public
WITH (security_invoker = true) AS
SELECT
    id,
    estimated_age,
    found_location,
    comuna,
    description,
    photo_url,
    status,
    matched_alert_id,
    is_hidden,
    expires_at,
    created_at
FROM public.found_reports
WHERE is_hidden = false
  AND anonymized_at IS NULL
  AND (status <> 'pending' OR expires_at > timezone('utc'::text, now()));

-- ==============================================================================
-- 8. Permisos de tabla/vista (principio de menor privilegio)
-- ==============================================================================
-- Nadie anónimo puede leer ni escribir tablas base directamente
REVOKE ALL ON TABLE public.missing_alerts FROM anon, authenticated;
REVOKE ALL ON TABLE public.found_reports FROM anon, authenticated;
REVOKE ALL ON TABLE public.content_reports FROM anon, authenticated;
REVOKE ALL ON TABLE public.profiles FROM anon, authenticated;

-- Solo service_role opera tablas base; authenticated solo lectura si es moderador (via RLS)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.missing_alerts TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.found_reports TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.content_reports TO service_role;
-- Supabase ya no concede permisos automáticos en `public`: sin esto /api/moderation responde 403
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.profiles TO service_role;

GRANT SELECT ON TABLE public.missing_alerts TO authenticated;
GRANT SELECT ON TABLE public.found_reports TO authenticated;
GRANT SELECT, UPDATE ON TABLE public.content_reports TO authenticated;
-- Cada usuario ve y edita su perfil (via RLS), pero nunca la columna `role`
GRANT SELECT, UPDATE (full_name, phone) ON TABLE public.profiles TO authenticated;

-- Vistas sanitizadas: solo lectura y solo desde el backend
REVOKE ALL ON TABLE public.missing_alerts_public FROM anon, authenticated;
REVOKE ALL ON TABLE public.found_reports_public FROM anon, authenticated;
GRANT SELECT ON TABLE public.missing_alerts_public TO service_role;
GRANT SELECT ON TABLE public.found_reports_public TO service_role;

-- ==============================================================================
-- 9. Seguridad a Nivel de Fila (RLS - Row Level Security)
-- ==============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.missing_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.found_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_reports ENABLE ROW LEVEL SECURITY;

-- Helper function: verificar si el usuario conectado es moderador
CREATE OR REPLACE FUNCTION public.is_moderator()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = auth.uid() AND role = 'moderator'
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.is_moderator() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_moderator() TO authenticated, service_role;

-- --- Políticas para `profiles` ---
DROP POLICY IF EXISTS "Users can view own profile or moderators" ON public.profiles;
CREATE POLICY "Users can view own profile or moderators"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id OR public.is_moderator() OR auth.role() = 'service_role');

-- Impide escalada de privilegios: un usuario NO puede cambiar su propio `role`
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (
        auth.uid() = id
        AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
    );

DROP POLICY IF EXISTS "Service role manages profiles" ON public.profiles;
CREATE POLICY "Service role manages profiles"
    ON public.profiles FOR ALL
    USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');

-- --- Políticas para `missing_alerts` ---
-- SELECT directo restringido a moderadores o service_role (público usa missing_alerts_public)
DROP POLICY IF EXISTS "Public read active missing alerts" ON public.missing_alerts;
DROP POLICY IF EXISTS "Moderators and service read missing alerts" ON public.missing_alerts;
CREATE POLICY "Moderators and service read missing alerts"
    ON public.missing_alerts FOR SELECT
    USING (auth.role() = 'service_role' OR public.is_moderator());

-- Escritura pública anónima PROHIBIDA: solo vía backend (service_role) tras Turnstile + Zod + rate limit
DROP POLICY IF EXISTS "Insert missing alerts via backend service or authenticated" ON public.missing_alerts;
DROP POLICY IF EXISTS "Insert missing alerts restricted to service role" ON public.missing_alerts;
CREATE POLICY "Insert missing alerts restricted to service role"
    ON public.missing_alerts FOR INSERT
    WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Update missing alerts via backend or moderator" ON public.missing_alerts;
CREATE POLICY "Update missing alerts via backend or moderator"
    ON public.missing_alerts FOR UPDATE
    USING (auth.role() = 'service_role' OR public.is_moderator())
    WITH CHECK (auth.role() = 'service_role' OR public.is_moderator());

DROP POLICY IF EXISTS "Delete missing alerts restricted to service or moderator" ON public.missing_alerts;
CREATE POLICY "Delete missing alerts restricted to service or moderator"
    ON public.missing_alerts FOR DELETE
    USING (auth.role() = 'service_role' OR public.is_moderator());

-- --- Políticas para `found_reports` ---
DROP POLICY IF EXISTS "Public read found reports" ON public.found_reports;
DROP POLICY IF EXISTS "Moderators and service read found reports" ON public.found_reports;
CREATE POLICY "Moderators and service read found reports"
    ON public.found_reports FOR SELECT
    USING (auth.role() = 'service_role' OR public.is_moderator());

DROP POLICY IF EXISTS "Insert found reports via service or authenticated" ON public.found_reports;
DROP POLICY IF EXISTS "Insert found reports restricted to service role" ON public.found_reports;
CREATE POLICY "Insert found reports restricted to service role"
    ON public.found_reports FOR INSERT
    WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Update found reports restricted" ON public.found_reports;
CREATE POLICY "Update found reports restricted"
    ON public.found_reports FOR UPDATE
    USING (auth.role() = 'service_role' OR public.is_moderator())
    WITH CHECK (auth.role() = 'service_role' OR public.is_moderator());

DROP POLICY IF EXISTS "Delete found reports restricted" ON public.found_reports;
CREATE POLICY "Delete found reports restricted"
    ON public.found_reports FOR DELETE
    USING (auth.role() = 'service_role' OR public.is_moderator());

-- --- Políticas para `content_reports` (Denuncias) ---
-- Inserción también restringida al backend para exigir Turnstile, rate limit y Zod
DROP POLICY IF EXISTS "Insert content reports via service" ON public.content_reports;
DROP POLICY IF EXISTS "Insert content reports restricted to service role" ON public.content_reports;
CREATE POLICY "Insert content reports restricted to service role"
    ON public.content_reports FOR INSERT
    WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Select content reports restricted to moderators" ON public.content_reports;
CREATE POLICY "Select content reports restricted to moderators"
    ON public.content_reports FOR SELECT
    USING (public.is_moderator() OR auth.role() = 'service_role');

DROP POLICY IF EXISTS "Update content reports restricted to moderators" ON public.content_reports;
CREATE POLICY "Update content reports restricted to moderators"
    ON public.content_reports FOR UPDATE
    USING (public.is_moderator() OR auth.role() = 'service_role')
    WITH CHECK (public.is_moderator() OR auth.role() = 'service_role');

-- ==============================================================================
-- 10. Funciones RPC (SOLO ejecutables por service_role)
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.get_contact_target(alert_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    phone_number TEXT;
    person_name TEXT;
BEGIN
    SELECT contact_phone, full_name INTO phone_number, person_name
    FROM public.missing_alerts
    WHERE id = alert_id
      AND is_hidden = false
      AND status = 'active'
      AND anonymized_at IS NULL
      AND expires_at > timezone('utc'::text, now());

    IF NOT FOUND THEN
        RETURN jsonb_build_object('error', 'Alerta no encontrada o no disponible');
    END IF;

    RETURN jsonb_build_object(
        'phone', phone_number,
        'name', person_name
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_contact_target(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_contact_target(UUID) TO service_role;

CREATE OR REPLACE FUNCTION public.manage_alert_status(
    p_alert_id UUID,
    p_token_hash TEXT,
    p_new_status TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    rows_affected INTEGER;
BEGIN
    IF p_new_status NOT IN ('found', 'closed') THEN
        RAISE EXCEPTION 'Estado no permitido';
    END IF;

    UPDATE public.missing_alerts
    SET status = p_new_status,
        updated_at = timezone('utc'::text, now())
    WHERE id = p_alert_id
      AND manage_token_hash = p_token_hash
      AND status <> 'closed'
      AND anonymized_at IS NULL;

    GET DIAGNOSTICS rows_affected = ROW_COUNT;
    RETURN rows_affected > 0;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.manage_alert_status(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.manage_alert_status(UUID, TEXT, TEXT) TO service_role;

-- Retención y anonimización automática de alertas cerradas/encontradas o expiradas
CREATE OR REPLACE FUNCTION public.cleanup_expired_alerts(p_retention_days INTEGER DEFAULT 30)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    closed_count INTEGER := 0;
    expired_count INTEGER := 0;
    found_expired_count INTEGER := 0;
    found_anonymized_count INTEGER := 0;
BEGIN
    -- Cerrar alertas activas vencidas (>30 días sin reconfirmación)
    UPDATE public.missing_alerts
    SET status = 'closed',
        updated_at = timezone('utc'::text, now())
    WHERE status = 'active'
      AND expires_at <= timezone('utc'::text, now());
    GET DIAGNOSTICS expired_count = ROW_COUNT;

    -- Anonimizar alertas cerradas/encontradas después de N días
    UPDATE public.missing_alerts
    SET full_name = 'Alerta anonimizada',
        nickname = NULL,
        physical_description = 'Datos eliminados por política de retención.',
        medical_notes = NULL,
        last_seen_location = comuna,
        lat = NULL,
        lng = NULL,
        contact_phone = 'ANONIMIZADO',
        photo_url = '',
        is_hidden = true,
        anonymized_at = timezone('utc'::text, now()),
        updated_at = timezone('utc'::text, now())
    WHERE status IN ('found', 'closed')
      AND anonymized_at IS NULL
      AND updated_at <= (timezone('utc'::text, now()) - make_interval(days => p_retention_days));
    GET DIAGNOSTICS closed_count = ROW_COUNT;

    -- Resolver reportes de hallazgo vencidos
    UPDATE public.found_reports
    SET status = 'resolved'
    WHERE status = 'pending'
      AND expires_at <= timezone('utc'::text, now());
    GET DIAGNOSTICS found_expired_count = ROW_COUNT;

    -- Anonimizar reportes de hallazgo resueltos tras N días
    UPDATE public.found_reports
    SET reporter_phone = 'ANONIMIZADO',
        found_location = comuna,
        lat = NULL,
        lng = NULL,
        description = 'Datos eliminados por política de retención.',
        photo_url = NULL,
        is_hidden = true,
        anonymized_at = timezone('utc'::text, now())
    WHERE status = 'resolved'
      AND anonymized_at IS NULL
      AND created_at <= (timezone('utc'::text, now()) - make_interval(days => p_retention_days));
    GET DIAGNOSTICS found_anonymized_count = ROW_COUNT;

    RETURN jsonb_build_object(
        'expired_closed', expired_count,
        'anonymized', closed_count,
        'found_expired', found_expired_count,
        'found_anonymized', found_anonymized_count
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.cleanup_expired_alerts(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_alerts(INTEGER) TO service_role;

-- ==============================================================================
-- 11. Configuración de Storage para Fotos (Bucket 'alert-photos')
-- ==============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'alert-photos',
    'alert-photos',
    true,
    5242880, -- 5 MB máximo (el cliente comprime a ~300KB-800KB)
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
    public = true,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "Public read for alert photos" ON storage.objects;
CREATE POLICY "Public read for alert photos"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'alert-photos');

-- Subida, edición y borrado SOLO desde el servidor (service_role)
DROP POLICY IF EXISTS "Upload alert photos via service or users" ON storage.objects;
DROP POLICY IF EXISTS "Upload alert photos restricted to service role" ON storage.objects;
CREATE POLICY "Upload alert photos restricted to service role"
    ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'alert-photos' AND auth.role() = 'service_role');

DROP POLICY IF EXISTS "Delete alert photos restricted to service role" ON storage.objects;
CREATE POLICY "Delete alert photos restricted to service role"
    ON storage.objects FOR DELETE
    USING (bucket_id = 'alert-photos' AND auth.role() = 'service_role');

-- ==============================================================================
-- 12. Seguridad de Supabase Realtime
--     Se RETIRA `public.missing_alerts` de la publicación `supabase_realtime`
--     para evitar que eventos de postgres_changes filtren columnas privadas.
--     Los avisos de actualización se emiten por canal Broadcast (`alerts_updates`).
-- ==============================================================================
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = 'missing_alerts'
    ) THEN
        ALTER PUBLICATION supabase_realtime DROP TABLE public.missing_alerts;
    END IF;
END;
$$;
