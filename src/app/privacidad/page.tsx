import React from 'react';
import { ShieldCheck, Mail } from 'lucide-react';
import LegalPage from '@/components/LegalPage';
import { EXPIRATION_DAYS } from '@/lib/config/rules';
import { SITE_CONFIG } from '@/lib/config/site';

export default function PrivacidadPage() {
  return (
    <LegalPage
      title="Política de Privacidad y Tratamiento de Datos"
      kickerClassName="text-red-600"
      kicker={
      <>
        <ShieldCheck className="w-7 h-7" />
        <span className="text-xs font-bold uppercase tracking-wider">Chile · Ley 19.628 y Ley 21.719</span>
      </>
      }
      draftNotice={
      <>
        Este texto es una versión preliminar y está <strong>pendiente de revisión legal especializada</strong> según la Ley 19.628 y Ley 21.719 de la República de Chile.
      </>
      }
    >

      <section className="space-y-3">
        <h2 className="text-lg font-black text-slate-900">1. Responsable del Tratamiento</h2>
        <p className="text-sm">
          La plataforma &quot;{SITE_CONFIG.appName}&quot; es una iniciativa personal y comunitaria sin fines de lucro, operada de manera individual por una persona natural.
        </p>
        <ul className="list-disc list-inside text-sm space-y-1 pl-2">
          <li><strong>Responsable:</strong> {SITE_CONFIG.responsibleName}</li>
          <li>
            <strong>Contacto y solicitudes de derechos ARCO:</strong>{' '}
            <a href={`mailto:${SITE_CONFIG.contactEmail}`} className="text-blue-700 underline font-semibold">
              {SITE_CONFIG.contactEmail}
            </a>
          </li>
          <li><strong>Finalidad exclusiva:</strong> Facilitar la localización rápida y auxilio comunitario de adultos mayores extraviados o desorientados en el territorio chileno.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-black text-slate-900">2. Datos Recolectados y Medidas de Protección</h2>
        <p className="text-sm">
          Recolectamos únicamente los datos indispensables para cumplir la labor de búsqueda de emergencia:
        </p>
        <ul className="list-disc list-inside text-sm space-y-2 pl-2 text-slate-700">
          <li><strong>Fotografías:</strong> Se procesan y comprimen en el dispositivo del usuario antes de ser subidas, eliminando de forma irreversible los metadatos EXIF (incluyendo coordenadas GPS y modelo del teléfono).</li>
          <li><strong>Teléfonos de contacto:</strong> El número de quien publica o reporta se almacena de forma privada y <strong>NUNCA se expone en vistas públicas ni respuestas anónimas</strong>. El contacto se intermedia en el servidor hacia WhatsApp.</li>
          <li><strong>Ubicación:</strong> Se restringe a nivel de comuna y referencia pública de calle (se prohíbe ingresar domicilios particulares exactos).</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-black text-slate-900">3. Consentimiento y Base Legal</h2>
        <p className="text-sm">
          El tratamiento de datos de la persona extraviada se efectúa con base en el consentimiento explícito otorgado por el familiar o tutor en el formulario de publicación, o bajo la causal de interés vital y resguardo de la integridad física conforme al marco legal chileno.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-black text-slate-900">4. Plazo de Retención y Expiración</h2>
        <p className="text-sm">
          Las alertas activas expiran a los {EXPIRATION_DAYS} días si no son renovadas. Una vez que la persona es reportada como encontrada o la alerta es cerrada mediante su token secreto, los datos personales se anonimizan automáticamente pasados {SITE_CONFIG.retentionDays} días.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-black text-slate-900">5. Derechos ARCO y Supresión Inmediata</h2>
        <p className="text-sm">
          Cualquier titular o familiar con legítimo interés puede solicitar el acceso, rectificación, cancelación u oposición escribiendo a:
        </p>
        <div className="p-4 bg-slate-100 rounded-2xl border border-slate-300 text-sm font-semibold flex items-center gap-2">
          <Mail className="w-5 h-5 text-red-600" />
          <a href={`mailto:${SITE_CONFIG.contactEmail}`} className="underline">
            {SITE_CONFIG.contactEmail}
          </a>
        </div>
        <p className="text-xs text-slate-500">
          Las solicitudes de eliminación se procesan a la brevedad posible (objetivo: 24 horas hábiles).
        </p>
      </section>
    </LegalPage>
  );
}
