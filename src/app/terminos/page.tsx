import React from 'react';
import Link from 'next/link';
import { Shield, ArrowLeft, PhoneCall, AlertTriangle } from 'lucide-react';

export default function TerminosPage() {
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
            <strong>DOCUMENTO EN BORRADOR:</strong> Este texto preliminar define las condiciones de uso no comercial y está <strong>pendiente de revisión legal especializada</strong> en Chile.
          </div>
        </div>

        <div className="border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2 text-blue-700 mb-1">
            <Shield className="w-7 h-7" />
            <span className="text-xs font-bold uppercase tracking-wider">Términos y Condiciones</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black text-slate-950">
            Términos de Servicio y Uso Ciudadano
          </h1>
          <p className="text-xs text-slate-500 mt-1">Última actualización: Noviembre 2026</p>
        </div>

        <section className="space-y-3">
          <h2 className="text-lg font-black text-slate-900">
            1. Carácter Complementario – No Reemplaza a las Fuerzas Policiales
          </h2>
          <div className="p-4 bg-red-50 border-2 border-red-300 rounded-2xl space-y-2 text-red-950 text-sm">
            <div className="flex items-center gap-2 font-black text-base text-red-800">
              <PhoneCall className="w-5 h-5" />
              <span>AVISO PERMANENTE DE SEGURIDAD PÚBLICA</span>
            </div>
            <p>
              La Red de Búsqueda Ciudadana es una herramienta de auxilio comunitario y <strong>NUNCA sustituye la denuncia formal</strong> ante las autoridades competentes:
            </p>
            <ul className="list-disc list-inside font-bold space-y-1">
              <li>Carabineros de Chile: Llamar al 133</li>
              <li>Policía de Investigaciones (PDI) - Brigada de Ubicación de Personas: Llamar al 134</li>
            </ul>
            <p className="text-xs">
              En Chile <strong>NO es necesario esperar 24 horas</strong> para estampar una denuncia por presunta desgracia cuando un adulto mayor o persona vulnerable se extravía.
            </p>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-black text-slate-900">
            2. Naturaleza del Proyecto y Gratuidad Absoluta
          </h2>
          <p className="text-sm">
            Esta plataforma es un proyecto personal, independiente y de utilidad pública comunitaria, liderado por <strong>[NOMBRE RESPONSABLE]</strong>. No tiene fines de lucro, no contiene publicidad comercial, no cobra tarifas ni solicita donaciones en dinero.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-black text-slate-900">
            3. Reglas de Publicación y Convivencia
          </h2>
          <ul className="list-disc list-inside text-sm space-y-1 text-slate-700">
            <li>Queda estrictamente prohibido publicar información falsa, difamatoria, bromas o imágenes engañosas.</li>
            <li>No se deben publicar direcciones exactas de domicilios particulares para resguardar la seguridad de las familias.</li>
            <li>El usuario creador de la alerta es responsable de marcarla como &quot;encontrada&quot; una vez resuelta la emergencia.</li>
            <li>Cualquier alerta denunciada por la comunidad puede ser ocultada preventivamente por el equipo de moderación.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-black text-slate-900">
            4. Limitación de Responsabilidad
          </h2>
          <p className="text-sm">
            El servicio se provee &quot;tal cual&quot; (as-is), haciendo los mejores esfuerzos técnicos de disponibilidad, seguridad y resguardo de datos personales, sin garantías explícitas de hallazgo o rescate de personas, las cuales competen exclusivamente a los organismos policiales y de emergencia del Estado de Chile.
          </p>
        </section>
      </div>
    </div>
  );
}

