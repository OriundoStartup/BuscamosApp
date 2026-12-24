'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, EyeOff, ArrowLeft, LogOut, RefreshCw, AlertCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { isPublicSupabaseConfigured } from '@/lib/config/site';

interface ReportItem {
  id: string;
  target_type: 'missing_alert' | 'found_report';
  target_id: string;
  reason: string;
  details?: string | null;
  status: 'pending' | 'reviewed' | 'dismissed';
  created_at: string;
}

export default function ModeracionPage() {
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [moderatorName, setModeratorName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/moderation', { cache: 'no-store' });
      const data = await res.json();

      if (res.status === 401) {
        setIsAuthenticated(false);
        return;
      }

      if (!res.ok) {
        setAuthError(data.error || 'No se pudo acceder al panel de moderación.');
        setIsAuthenticated(false);
        return;
      }

      setReports((data.reports || []) as ReportItem[]);
      setModeratorName(data.moderator?.name || null);
      setIsAuthenticated(true);
    } catch {
      setAuthError('Error de conexión al verificar la sesión.');
      setIsAuthenticated(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isPublicSupabaseConfigured()) {
      setAuthError('Supabase Auth no está configurado en este entorno.');
      setLoading(false);
      return;
    }
    loadReports();
  }, [loadReports]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (!isPublicSupabaseConfigured()) {
      setAuthError('Supabase Auth no está configurado en este entorno.');
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setAuthError('Credenciales inválidas. Verifica tu correo y contraseña.');
        setLoading(false);
        return;
      }

      await loadReports();
    } catch {
      setAuthError('No se pudo iniciar sesión.');
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      setIsAuthenticated(false);
      setReports([]);
      setPassword('');
    }
  };

  const handleAction = async (reportId: string, action: 'hide' | 'dismiss', targetId: string) => {
    const promptText =
      action === 'hide'
        ? `¿Confirmas ocultar la publicación (${targetId}) de la vista pública?`
        : '¿Confirmas desestimar esta denuncia?';

    if (!window.confirm(promptText)) return;

    setActionMessage(null);
    const res = await fetch('/api/moderation', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reportId, action }),
    });
    const data = await res.json();

    if (!res.ok) {
      setActionMessage(`Error: ${data.error || 'No se pudo aplicar la acción.'}`);
      return;
    }

    setReports((prev) =>
      prev.map((r) => (r.id === reportId ? { ...r, status: data.status } : r))
    );
    setActionMessage(data.message);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-slate-700 font-bold hover:text-slate-950 min-h-[48px]"
      >
        <ArrowLeft className="w-5 h-5" />
        <span>Volver al inicio</span>
      </Link>

      <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-3 text-slate-900 mb-1">
            <ShieldCheck className="w-8 h-8 text-red-600" />
            <h1 className="text-2xl sm:text-3xl font-black">Panel Interno de Moderación</h1>
          </div>
          <p className="text-slate-600 text-sm">
            Protegido con Supabase Auth y rol <code className="font-mono">moderator</code> en servidor.
          </p>
        </div>

        {isAuthenticated && (
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold text-sm rounded-xl min-h-[48px]"
          >
            <LogOut className="w-4 h-4" />
            <span>Cerrar sesión</span>
          </button>
        )}
      </div>

      {loading && !isAuthenticated ? (
        <div className="py-12 text-center">
          <RefreshCw className="w-8 h-8 animate-spin text-slate-700 mx-auto" />
        </div>
      ) : !isAuthenticated ? (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border-2 border-slate-200 shadow-md max-w-md mx-auto space-y-4">
          <div className="text-center space-y-2">
            <ShieldCheck className="w-12 h-12 text-slate-800 mx-auto" />
            <h2 className="text-xl font-black text-slate-900">Acceso Restringido</h2>
            <p className="text-xs text-slate-600">
              Inicia sesión con tu cuenta autorizada de moderación.
            </p>
          </div>

          {authError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-xl text-sm flex items-start gap-2">
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="mod-email" className="block text-sm font-bold text-slate-800 mb-1">
                Correo electrónico
              </label>
              <input
                id="mod-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                className="w-full p-3 bg-white border-2 border-slate-300 rounded-xl text-base min-h-[48px]"
              />
            </div>

            <div>
              <label htmlFor="mod-password" className="block text-sm font-bold text-slate-800 mb-1">
                Contraseña
              </label>
              <input
                id="mod-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                className="w-full p-3 bg-white border-2 border-slate-300 rounded-xl text-base min-h-[48px]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl min-h-[48px] shadow-sm disabled:opacity-50"
            >
              Ingresar al panel
            </button>
          </form>
        </div>
      ) : (
        <div className="space-y-4">
          {moderatorName && (
            <p className="text-sm text-slate-600">
              Sesión iniciada como <strong>{moderatorName}</strong>.
            </p>
          )}

          {actionMessage && (
            <div className="p-4 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-2xl text-sm font-bold">
              {actionMessage}
            </div>
          )}

          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black text-slate-900">
              Denuncias Pendientes ({reports.filter((r) => r.status === 'pending').length})
            </h2>
            <button
              type="button"
              onClick={loadReports}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-bold text-slate-700 bg-white border border-slate-300 rounded-xl min-h-[48px]"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Recargar</span>
            </button>
          </div>

          {reports.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-2xl border border-slate-200">
              <p className="text-sm text-slate-600">No hay denuncias registradas.</p>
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
                        onClick={() => handleAction(rep.id, 'hide', rep.target_id)}
                        className="px-3 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 min-h-[48px]"
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Ocultar publicación</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleAction(rep.id, 'dismiss', rep.target_id)}
                        className="px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold rounded-xl min-h-[48px]"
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
