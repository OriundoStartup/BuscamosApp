import React from 'react';
import Link from 'next/link';
import { ShieldCheck, Heart } from 'lucide-react';
import { SITE_CONFIG } from '@/lib/config/site';

export default function Footer() {
  return (
    <footer className="w-full bg-slate-900 text-slate-300 border-t border-slate-800 mt-16 text-sm">
      <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
        <div className="p-4 rounded-xl bg-slate-800/80 border border-slate-700 text-xs sm:text-sm text-slate-300 leading-relaxed">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-5 h-5 text-yellow-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-white mb-1">
                Aviso Legal y Titularidad (Iniciativa Personal Sin Fines de Lucro)
              </p>
              <p>
                Este servicio es una iniciativa ciudadana independiente y 100% gratuita, mantenida por una persona natural.
                No cuenta con publicidad, cobros ni recaudación de donaciones. El responsable del tratamiento de datos personales
                según la Ley 19.628 y Ley 21.719 es <strong>{SITE_CONFIG.responsibleName}</strong>. Para consultas, rectificaciones o solicitud
                inmediata de supresión de datos, escribe a:{' '}
                <a
                  href={`mailto:${SITE_CONFIG.contactEmail}`}
                  className="text-yellow-400 font-semibold underline hover:text-yellow-300"
                >
                  {SITE_CONFIG.contactEmail}
                </a>.
              </p>
              <p className="mt-2 text-xs text-amber-300 font-semibold">
                * Documentos y textos legales en calidad de borrador, pendientes de revisión legal especializada.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-800 pt-6 text-xs text-slate-400">
          <p className="flex items-center gap-1.5">
            Construido con <Heart className="w-4 h-4 text-red-500 fill-current" /> para apoyar a las familias de Chile.
          </p>

          <div className="flex flex-wrap items-center gap-4 font-medium">
            <Link href="/privacidad" className="hover:text-yellow-400 underline min-h-[48px] inline-flex items-center">
              Política de Privacidad
            </Link>
            <Link href="/terminos" className="hover:text-yellow-400 underline min-h-[48px] inline-flex items-center">
              Términos de Servicio
            </Link>
            <Link href="/moderacion" className="hover:text-slate-200 min-h-[48px] inline-flex items-center">
              Acceso Moderación
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
