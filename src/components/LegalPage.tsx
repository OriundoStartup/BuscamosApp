import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { SITE_CONFIG } from '@/lib/config/site';
import BackLink from './ui/BackLink';

interface LegalPageProps {
  draftNotice: React.ReactNode;
  kicker: React.ReactNode;
  kickerClassName: string;
  title: string;
  children: React.ReactNode;
}

/** Marco común de los documentos legales: aviso de borrador, encabezado y estado. */
export default function LegalPage({ draftNotice, kicker, kickerClassName, title, children }: LegalPageProps) {
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <BackLink />

      <div className="bg-white rounded-3xl shadow-xl border-2 border-slate-200 p-6 sm:p-10 space-y-6 text-slate-800 leading-relaxed">
        <div className="p-4 bg-amber-50 border-2 border-amber-300 rounded-2xl flex items-start gap-3">
          <AlertTriangle className="w-6 h-6 text-amber-700 flex-shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-amber-900 font-semibold">
            <strong>DOCUMENTO EN BORRADOR:</strong> {draftNotice}
          </div>
        </div>

        <div className="border-b border-slate-200 pb-4">
          <div className={`flex items-center gap-2 mb-1 ${kickerClassName}`}>{kicker}</div>
          <h1 className="text-2xl sm:text-4xl font-black text-slate-950">{title}</h1>
          <p className="text-xs text-slate-500 mt-1">Estado: {SITE_CONFIG.legalUpdatedAt}</p>
        </div>

        {children}
      </div>
    </div>
  );
}
