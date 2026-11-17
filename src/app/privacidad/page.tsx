import React from 'react';
import Link from 'next/link';
import { ShieldCheck, ArrowLeft, Mail, AlertTriangle } from 'lucide-react';

export default function PrivacidadPage() {
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-slate-700 font-bold hover:text-slate-950 min-h-[44px]"
      >
        <ArrowLeft className="w-5 h-5" />
        <span>Volver al inicio</span>
      </Link>

      <div className="bg-white rounded-3xl shadow-xl border-2 border-slate-200 p-6 sm:p-10 space-y-6 text-slate-800 leading-relaxed">
        {/* Banner de borrador legal */}
        <div className="p-4 bg-amber-50 border-2 border-amber-300 rounded-2xl flex items-start gap-3">
          <AlertTriangle className="w-6 h-6 text-amber-700 flex-shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-amber-900 font-semibold">
            <strong>DOCUMENTO EN BORRADOR:</strong> Este texto es una versión preliminar para el prototipo funcional y está <strong>pendiente de revisión legal especializada</strong> según la Ley 19.628 y Ley 21.719 de la República de Chile.
          </div>
        </div>

        <div className="border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2 text-red-600 mb-1">
            <ShieldCheck className="w-7 h-7" />
            <span className="text-xs font-bold uppercase tracking-wider">Chile · Ley 19.628 y Ley 21.719</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black text-slate-950">
            Política de Privacidad y Tratamiento de Datos
          </h1>
          <p className="text-xs text-slate-500 mt-1">Última actualización: Noviembre 2026</p>
        </div>

        <section className="space-y-3">
          <h2 className="text-lg font-black text-slate-900">1. Responsable del Tratamiento</h2>
          <p className="text-sm">
            La plataforma &quot;Red de Búsqueda Ciudadana – Adultos Mayores&quot; es una iniciativa personal y comunitaria sin fines de lucro, operada de manera individual por una persona natural.
          </p>
          <ul className="list-disc list-inside text-sm space-y-1 pl-2">
            <li><strong>Responsable:</strong> [NOMBRE RESPONSABLE]</li>
            <li><strong>Contacto y solicitudes de derechos ARCO:</strong> <a href="mailto:[CORREO CONTACTO]" className="text-blue-700 underline font-semibold">[CORREO CONTACTO]</a></li>
            <li><strong>Finalidad exclusiva:</strong> Facilitar la localización rápida y auxilio comunitario de adultos mayores extraviados o desorientados en el territorio chileno.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-black text-slate-900">2. Datos Recolectados y Medidas de Protección</h2>
          <p className="text-sm">
            Recolectamos únicamente los datos indispensables para cumplir la labor de búsqueda de emergencia:
          </p>
          <ul className="list-disc list-inside text-sm space-y-2 pl-2 text-slate-700">
            <li><strong>Fotografías:</strong> Se procesan y comprimen en el dispositivo del usuario antes de ser subidas, eliminando de forma irreversible todos los metadatos EXIF (incluyendo coordenadas GPS del hogar del familiar o modelo del teléfono).</li>
            <li><strong>Teléfonos de contacto:</strong> El número de quien publica o quien reporta se almacena de forma privada y <strong>NUNCA se publica en internet ni en vistas públicas</strong> accesibles por indexadores o bots de scraping. El contacto se realiza mediante intermediación directa.</li>
            <li><strong>Ubicación:</strong> Se restringe a nivel de comuna y referencia pública de calle (se prohíbe expresamente ingresar domicilios particulares exactos).</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-black text-slate-900">3. Consentimiento y Base Legal</h2>
          <p className="text-sm">
            El tratamiento de datos de la persona extraviada se efectúa con base en el consentimiento explícito otorgado por el familiar o tutor en el formulario de publicación, o en su defecto bajo la causal de interés vital y resguardo de la integridad física de una persona vulnerable según el marco legal chileno.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-black text-slate-900">4. Plazo de Retención y Expiración</h2>
          <p className="text-sm">
            Las alertas activas expiran a los 30 días si no son renovadas por el familiar. Una vez que la persona es reportada como encontrada o la alerta es cerrada por el creador mediante su token secreto, los datos se anonimizan o retiran de la difusión pública.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-black text-slate-900">5. Derechos ARCO y Supresión Inmediata</h2>
          <p className="text-sm">
            Cualquier titular o familiar con legítimo interés puede solicitar el acceso, rectificación, cancelación u oposición (supresión total e inmediata) de cualquier publicación escribiendo directamente a:
          </p>
          <div className="p-4 bg-slate-100 rounded-2xl border border-slate-300 text-sm font-semibold flex items-center gap-2">
            <Mail className="w-5 h-5 text-red-600" />
            <span>[CORREO CONTACTO]</span>
          </div>
          <p className="text-xs text-slate-500">
            Las solicitudes de eliminación por derecho al olvido se procesan en un plazo máximo de 24 horas hábiles.
          </p>
        </section>
      </div>
    </div>
  );
}

