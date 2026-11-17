import React from 'react';
import Link from 'next/link';
import AlertsFeed from '@/components/AlertsFeed';
import { UserX, HelpCircle, Shield, ArrowRight } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="space-y-8 sm:space-y-12">
      {/* Sección Hero de Alto Impacto */}
      <section
        aria-labelledby="hero-title"
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 text-white p-6 sm:p-10 shadow-xl border border-slate-700"
      >
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-red-600/30 border border-red-500/50 text-red-300 text-xs sm:text-sm font-bold tracking-wide uppercase">
            <span className="w-2 h-2 rounded-full bg-red-400 animate-ping" />
            <span>Red Comunitaria de Respuesta Inmediata</span>
          </div>

          <h1
            id="hero-title"
            className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-tight"
          >
            Cada minuto cuenta para un adulto mayor extraviado.
          </h1>

          <p className="text-base sm:text-lg text-slate-300 font-medium leading-relaxed">
            Publica una alerta rápida con foto o reporta si auxiliaste a una persona desorientada en la calle.
            Conectamos familias y peatones en segundos en todo Chile.
          </p>
        </div>

        {/* Dos Botones Gigantes de Acción Inmediata (WCAG AA: >=64px, texto >=20px, alto contraste) */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4 relative z-10">
          {/* Botón 1: Busco a un Familiar */}
          <Link
            href="/alertar"
            className="group flex items-center justify-between p-5 sm:p-6 bg-red-600 hover:bg-red-700 text-white rounded-2xl shadow-lg border-2 border-red-500 transition-all transform active:scale-[0.98] min-h-[80px] focus:ring-4 focus:ring-yellow-400"
            aria-label="Ir al formulario para buscar a un familiar extraviado"
          >
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center flex-shrink-0 group-hover:bg-white/30 transition-colors">
                <UserX className="w-8 h-8 text-white" />
              </div>
              <div className="text-left">
                <span className="block text-xl sm:text-2xl font-black tracking-wide leading-tight">
                  🔴 BUSCO A UN FAMILIAR
                </span>
                <span className="block text-xs sm:text-sm text-red-100 font-semibold mt-0.5">
                  Publicar alerta con foto y datos
                </span>
              </div>
            </div>
            <ArrowRight className="w-6 h-6 text-white transform group-hover:translate-x-1 transition-transform" />
          </Link>

          {/* Botón 2: Encontré a Alguien Desorientado */}
          <Link
            href="/encontrado"
            className="group flex items-center justify-between p-5 sm:p-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl shadow-lg border-2 border-emerald-500 transition-all transform active:scale-[0.98] min-h-[80px] focus:ring-4 focus:ring-yellow-400"
            aria-label="Ir al formulario rápido de reporte de persona encontrada"
          >
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center flex-shrink-0 group-hover:bg-white/30 transition-colors">
                <HelpCircle className="w-8 h-8 text-white" />
              </div>
              <div className="text-left">
                <span className="block text-xl sm:text-2xl font-black tracking-wide leading-tight">
                  🟢 ENCONTRÉ A ALGUIEN
                </span>
                <span className="block text-xs sm:text-sm text-emerald-100 font-semibold mt-0.5">
                  Reportar en menos de 30 segundos
                </span>
              </div>
            </div>
            <ArrowRight className="w-6 h-6 text-white transform group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        {/* Nota complementaria institucional */}
        <div className="mt-6 pt-4 border-t border-slate-700/80 flex items-center gap-2 text-xs sm:text-sm text-slate-300">
          <Shield className="w-4 h-4 text-yellow-400 flex-shrink-0" />
          <span>
            Esta plataforma <strong>complementa</strong> la labor policial de Carabineros y PDI. Si la persona está en peligro inminente, llama al <strong>133</strong>.
          </span>
        </div>
      </section>

      {/* Feed en Vivo de Alertas */}
      <AlertsFeed />
    </div>
  );
}

