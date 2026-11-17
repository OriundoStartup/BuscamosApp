'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, EyeOff, AlertTriangle, ArrowLeft, RefreshCw } from 'lucide-react';

interface ReportItem {
  id: string;
  target_type: string;
  target_id: string;
  reason: string;
  details?: string;
  status: string;
  created_at: string;
}

const DEMO_REPORTS: ReportItem[] = [
  {
    id: 'rep-001',
    target_type: 'missing_alert',
    target_id: 'd1a2b3c4-0001-4000-8000-111122223333',
    reason: 'Información duplicada',
    details: 'Ya existe otra alerta creada para Don Manuel en Providencia.',
    status: 'pending',
    created_at: new Date(Date.now() - 3600 * 2000).toISOString(),
  },
];

export default function ModeracionPage() {
  const [reports, setReports] = useState<ReportItem[]>(DEMO_REPORTS);
  const [passcode, setPasscode] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    // En producción se vincula a Supabase Auth (role = 'moderator')
    // Para prototipo funcional sin costo se usa validación de clave de moderador
    if (passcode === 'mod-chile-2026' || passcode === 'admin') {
      setIsAuthenticated(true);
    } else {
      alert('Clave de moderador no válida');
    }
  };

  const handleHideContent = (reportId: string, targetId: string) => {
    if (window.confirm(`¿Confirmas ocultar la publicación (${targetId}) de la vista pública?`)) {
      setReports(reports.map((r) => (r.id === reportId ? { ...r, status: 'reviewed' } : r)));
      setActionMessage(`Publicación ${targetId} ocultada exitosamente por moderación.`);
      setTimeout(() => setActionMessage(null), 4000);
    }
  };

  const handleDismiss = (reportId: string) => {
    setReports(reports.map((r) => (r.id === reportId ? { ...r, status: 'dismissed' } : r)));
    setActionMessage('Denuncia desestimada.');
    setTimeout(() => setActionMessage(null), 3000);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-slate-700 font-bold hover:text-slate-950 min-h-[44px]"
      >
        <ArrowLeft className="w-5 h-5" />
        <span>Volver al inicio</span>
      </Link>

      <div className="border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3 text-slate-900 mb-1">
          <ShieldCheck className="w-8 h-8 text-red-600" />
          <h1 className="text-2xl sm:text-3xl font-black">Panel Interno de Moderación</h1>
        </div>
        <p className="text-slate-600 text-sm">
          Revisión de denuncias ciudadanas y retiro de publicaciones falsas o que vulneren la privacidad.
        </p>
      </div>

      {!isAuthenticated ? (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border-2 border-slate-200 shadow-md max-w-md mx-auto space-y-4">
          <div className="text-center space-y-2">
            <ShieldCheck className="w-12 h-12 text-slate-800 mx-auto" />
            <h2 className="text-xl font-black text-slate-900">Acceso Restringido</h2>
            <p className="text-xs text-slate-500">
              Ingresa tus credenciales de moderador/a ciudadano/a.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-slate-800 mb-1">
                Clave de acceso de moderación
              </label>
              <input
                type="password"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Ingresa la clave (ej. admin o mod-chile-2026)"
                className="w-full p-3 bg-white border-2 border-slate-300 rounded-xl text-base min-h-[48px]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl min-h-[48px] shadow-sm"
            >
              Ingresar al panel
            </button>
          </form>
        </div>
      ) : (
        <div className="space-y-4">
          {actionMessage && (
            <div className="p-4 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-2xl text-sm font-bold">
              {actionMessage}
            </div>
          )}

          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black text-slate-900">
              Denuncias Pendientes ({reports.filter((r) => r.status === 'pending').length})
            </h2>
          </div>

          {reports.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-2xl border border-slate-200">
              <p className="text-sm text-slate-600">No hay denuncias pendientes de revisión.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  className="p-5 bg-white rounded-2xl border-2 border-slate-200 shadow-sm space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="bg-red-100 text-red-800 text-xs font-black px-2.5 py-1 rounded-full uppercase">
                      {rep.target_type === 'missing_alert' ? 'Alerta Extravío' : 'Reporte Hallazgo'}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      Estado: {rep.status}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-extrabold text-slate-900 text-base">
                      Motivo: {rep.reason}
                    </h3>
                    {rep.details && (
                      <p className="text-sm text-slate-700 mt-1 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                        {rep.details}
                      </p>
                    )}
                    <p className="text-xs text-slate-500 mt-1 font-mono">
                      ID Objetivo: {rep.target_id}
                    </p>
                  </div>

                  {rep.status === 'pending' && (
                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => handleHideContent(rep.id, rep.target_id)}
                        className="px-3 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 min-h-[44px]"
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Ocultar publicación</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDismiss(rep.id)}
                        className="px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold rounded-xl min-h-[44px]"
                      >
                        Desestimar
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

