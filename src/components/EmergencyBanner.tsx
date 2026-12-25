'use client';

import React from 'react';
import { PhoneCall, AlertTriangle } from 'lucide-react';
import { EMERGENCY_CONTACTS } from '@/lib/config/rules';

export default function EmergencyBanner() {
  return (
    <aside
      aria-label="Aviso de Emergencia Policial"
      className="sticky top-0 z-50 w-full bg-emergency-alert text-white shadow-md border-b-2 border-red-800"
    >
      <div className="max-w-5xl mx-auto px-4 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-6 h-6 flex-shrink-0 text-yellow-300 animate-pulse" aria-hidden="true" />
          <p className="text-sm sm:text-base font-bold tracking-wide">
            Si es una emergencia, llama primero al {EMERGENCY_CONTACTS.carabineros.phone} o {EMERGENCY_CONTACTS.pdi.phone}.{' '}
            <span className="font-normal block sm:inline underline decoration-yellow-300 decoration-2">
              No es necesario esperar 24 horas.
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-center">
          <a
            href={`tel:${EMERGENCY_CONTACTS.carabineros.phone}`}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-white text-red-700 font-extrabold rounded-lg shadow-sm hover:bg-red-50 focus:ring-4 focus:ring-yellow-300 transition-colors text-sm min-h-[44px]"
            aria-label={`Llamar a Carabineros al ${EMERGENCY_CONTACTS.carabineros.phone}`}
          >
            <PhoneCall className="w-4 h-4 text-red-700" />
            <span>{EMERGENCY_CONTACTS.carabineros.label}</span>
          </a>
          <a
            href={`tel:${EMERGENCY_CONTACTS.pdi.phone}`}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-yellow-400 text-slate-900 font-extrabold rounded-lg shadow-sm hover:bg-yellow-300 focus:ring-4 focus:ring-white transition-colors text-sm min-h-[44px]"
            aria-label={`Llamar a la PDI al ${EMERGENCY_CONTACTS.pdi.phone}`}
          >
            <PhoneCall className="w-4 h-4 text-slate-900" />
            <span>{EMERGENCY_CONTACTS.pdi.label}</span>
          </a>
        </div>
      </div>
    </aside>
  );
}

