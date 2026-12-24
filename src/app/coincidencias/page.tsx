'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldAlert, Users, Compass, ArrowRight, RefreshCw, CheckCircle, AlertCircle } from 'lucide-react';
import { MissingAlertPublic, FoundReport } from '@/lib/types/database';
import { timeAgo } from '@/lib/utils/date';

interface MatchPair {
  alert: MissingAlertPublic;
  report: FoundReport;
  score: number;
  reason: string;
}

export default function CoincidenciasPage() {
  const [matches, setMatches] = useState<MatchPair[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMatches = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/matches', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        setMatches([]);
        setError(data.error || 'No se pudieron calcular las coincidencias.');
        return;
      }
      setMatches((data.matches || []) as MatchPair[]);
    } catch {
      setMatches([]);
      setError('No hay conexión con el servidor. Reintenta en unos segundos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-3 text-red-600 mb-1">
            <ShieldAlert className="w-8 h-8" />
            <h1 className="text-2xl sm:text-3xl font-black text-slate-950">
              Matriz de Coincidencias Comunitarias
            </h1>
          </div>
          <p className="text-slate-600 text-sm sm:text-base">
            Cruce real entre reportes de personas encontradas y alertas activas según comuna, edad estimada y fecha.
          </p>
        </div>

        <button
          type="button"
          onClick={loadMatches}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 rounded-xl font-bold text-sm text-slate-700 hover:bg-slate-50 min-h-[48px] self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Actualizar</span>
        </button>
      </div>

      {loading ? (
        <div className="py-16 text-center space-y-3">
          <RefreshCw className="w-8 h-8 animate-spin text-red-600 mx-auto" />
          <p className="text-sm font-bold text-slate-700">Calculando coincidencias en la base de datos...</p>
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-red-50 rounded-3xl border-2 border-red-200 space-y-3">
          <AlertCircle className="w-12 h-12 text-red-600 mx-auto" />
          <h2 className="text-lg font-bold text-red-900">No se pudieron cargar las coincidencias</h2>
          <p className="text-sm text-red-700">{error}</p>
        </div>
      ) : matches.length === 0 ? (
        <div className="p-8 text-center bg-white rounded-3xl border-2 border-slate-200 space-y-3">
          <CheckCircle className="w-12 h-12 text-slate-400 mx-auto" />
          <h2 className="text-lg font-bold text-slate-800">No hay cruces pendientes</h2>
          <p className="text-sm text-slate-600">
            Los reportes de personas encontradas se cotejan automáticamente con las alertas familiares activas.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {matches.map((item) => (
            <div
              key={`${item.alert.id}-${item.report.id}`}
              className="bg-white rounded-3xl border-2 border-red-200 shadow-md p-6 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <span className="bg-red-100 text-red-800 text-xs font-black px-3 py-1 rounded-full uppercase tracking-wider self-start">
                  Coincidencia sugerida ({item.score}%)
                </span>
                <span className="text-xs font-semibold text-slate-600">
                  {item.reason}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-red-50/50 rounded-2xl border border-red-100 space-y-2">
                  <div className="flex items-center gap-2 text-red-700 font-bold text-xs uppercase">
                    <Users className="w-4 h-4" />
                    <span>Alerta de la Familia</span>
                  </div>
                  <h3 className="font-black text-lg text-slate-900">
                    {item.alert.full_name} ({item.alert.age} años)
                  </h3>
                  <p className="text-xs font-semibold text-slate-700">
                    {item.alert.comuna} · Visto {timeAgo(item.alert.last_seen_date)}
                  </p>
                  <p className="text-xs text-slate-600">
                    {item.alert.physical_description}
                  </p>
                  <Link
                    href={`/alerta/${item.alert.id}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-red-700 hover:underline pt-1 min-h-[48px]"
                  >
                    <span>Ver ficha familiar</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="p-4 bg-emerald-50/50 rounded-2xl border border-emerald-100 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-700 font-bold text-xs uppercase">
                    <Compass className="w-4 h-4" />
                    <span>Persona Encontrada en Calle</span>
                  </div>
                  <h3 className="font-black text-lg text-slate-900">
                    Edad aprox: {item.report.estimated_age ?? 'No indicada'} años
                  </h3>
                  <p className="text-xs font-semibold text-slate-700">
                    {item.report.comuna} · Reportado {timeAgo(item.report.created_at)}
                  </p>
                  <p className="text-xs text-slate-600">
                    {item.report.description}
                  </p>
                  <p className="text-xs text-emerald-800 font-semibold pt-1">
                    Ubicación: {item.report.found_location}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
