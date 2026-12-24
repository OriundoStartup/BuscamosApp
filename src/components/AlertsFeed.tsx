'use client';

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { isPublicSupabaseConfigured } from '@/lib/config/site';
import { MissingAlertPublic } from '@/lib/types/database';
import { ALL_COMUNAS } from '@/lib/utils/chilean-data';
import AlertCard from './AlertCard';
import { Search, Filter, RefreshCw, AlertCircle, Inbox } from 'lucide-react';

export default function AlertsFeed() {
  const [alerts, setAlerts] = useState<MissingAlertPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedComuna, setSelectedComuna] = useState<string>('todas');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/alerts', { cache: 'no-store' });
      const payload = await res.json();

      if (!res.ok) {
        setAlerts([]);
        setError(payload.error || 'No se pudieron cargar las alertas activas.');
        return;
      }

      setAlerts((payload.alerts || []) as MissingAlertPublic[]);
    } catch {
      setAlerts([]);
      setError('No hay conexión con el servidor en este momento. Reintenta en unos segundos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAlerts();

    if (!isPublicSupabaseConfigured()) return;

    // Suscripción a canal Broadcast (sin exponer columnas privadas de postgres_changes)
    try {
      const supabase = createClient();
      const channel = supabase
        .channel('alerts_updates')
        .on('broadcast', { event: 'alert_created' }, () => fetchAlerts())
        .on('broadcast', { event: 'alert_updated' }, () => fetchAlerts())
        .on('broadcast', { event: 'alert_hidden' }, () => fetchAlerts())
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    } catch (e) {
      console.warn('Realtime no disponible:', e instanceof Error ? e.message : 'unknown');
    }
  }, [fetchAlerts]);

  const filteredAlerts = useMemo(() => {
    return alerts.filter((item) => {
      if (item.status !== 'active' || item.is_hidden) return false;

      const matchesComuna =
        selectedComuna === 'todas' ||
        item.comuna.toLowerCase() === selectedComuna.toLowerCase();

      const searchLower = searchTerm.toLowerCase();
      const matchesSearch =
        searchTerm === '' ||
        item.full_name.toLowerCase().includes(searchLower) ||
        (item.nickname && item.nickname.toLowerCase().includes(searchLower)) ||
        item.comuna.toLowerCase().includes(searchLower) ||
        item.last_seen_location.toLowerCase().includes(searchLower);

      return matchesComuna && matchesSearch;
    });
  }, [alerts, selectedComuna, searchTerm]);

  return (
    <section className="space-y-6" aria-labelledby="feed-heading">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 id="feed-heading" className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <span>Alertas Activas de Búsqueda</span>
            <span className="bg-red-100 text-red-700 text-xs px-2.5 py-1 rounded-full font-bold">
              {filteredAlerts.length} vigentes
            </span>
          </h2>
          <p className="text-sm text-slate-600">
            Actualización comunitaria en tiempo real. Ayuda compartiendo o reportando avistamientos.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchAlerts}
          disabled={loading}
          aria-label="Actualizar lista de alertas"
          className="flex items-center gap-1.5 px-3 py-2 text-sm font-bold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 min-h-[48px] shadow-sm"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Actualizar</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-100 p-3 rounded-2xl border border-slate-200">
        <div className="relative">
          <label htmlFor="search-input" className="sr-only">
            Buscar por nombre, apodo o sector
          </label>
          <Search className="absolute left-3.5 top-3.5 w-5 h-5 text-slate-400" aria-hidden="true" />
          <input
            id="search-input"
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por nombre, apodo o sector..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-base focus:ring-2 focus:ring-red-500 min-h-[48px]"
          />
        </div>

        <div className="relative">
          <label htmlFor="comuna-select" className="sr-only">
            Filtrar por comuna
          </label>
          <Filter className="absolute left-3.5 top-3.5 w-5 h-5 text-slate-400" aria-hidden="true" />
          <select
            id="comuna-select"
            value={selectedComuna}
            onChange={(e) => setSelectedComuna(e.target.value)}
            className="w-full pl-10 pr-8 py-2.5 bg-white border border-slate-300 rounded-xl text-base font-semibold focus:ring-2 focus:ring-red-500 min-h-[48px]"
          >
            <option value="todas">Todas las comunas de Chile</option>
            {ALL_COMUNAS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-white rounded-2xl border-2 border-slate-200 overflow-hidden animate-pulse">
              <div className="w-full h-56 bg-slate-300" />
              <div className="p-5 space-y-3">
                <div className="h-6 bg-slate-300 rounded w-3/4" />
                <div className="h-4 bg-slate-200 rounded w-1/2" />
                <div className="h-12 bg-slate-100 rounded" />
                <div className="h-10 bg-slate-200 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-red-50 rounded-2xl border-2 border-red-200 space-y-3">
          <AlertCircle className="w-12 h-12 text-red-600 mx-auto" />
          <h3 className="text-lg font-bold text-red-900">No se pudieron cargar las alertas</h3>
          <p className="text-sm text-red-700">{error}</p>
          <button
            type="button"
            onClick={fetchAlerts}
            className="px-4 py-2 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 min-h-[48px]"
          >
            Reintentar conexión
          </button>
        </div>
      ) : filteredAlerts.length === 0 ? (
        <div className="p-10 text-center bg-white rounded-2xl border-2 border-dashed border-slate-300 space-y-3">
          <Inbox className="w-12 h-12 text-slate-400 mx-auto" />
          <h3 className="text-lg font-bold text-slate-800">
            No hay alertas activas publicadas
          </h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {selectedComuna !== 'todas'
              ? `No hay reportes vigentes en ${selectedComuna}. Puedes cambiar de comuna o publicar una nueva alerta.`
              : 'Actualmente no hay personas registradas con búsqueda activa bajo este criterio.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAlerts.map((alert) => (
            <AlertCard key={alert.id} alert={alert} />
          ))}
        </div>
      )}
    </section>
  );
}
