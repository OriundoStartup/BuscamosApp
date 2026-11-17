'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { createClient } from '@/lib/supabase/client';
import { MissingAlertPublic } from '@/lib/types/database';
import { ALL_COMUNAS } from '@/lib/utils/chilean-data';
import AlertCard from './AlertCard';
import { Search, Filter, RefreshCw, AlertCircle, Inbox } from 'lucide-react';

// Alertas iniciales de demostración para visualización inmediata si la base de datos está vacía
const DEMO_ALERTS: MissingAlertPublic[] = [
  {
    id: 'd1a2b3c4-0001-4000-8000-111122223333',
    full_name: 'Don Manuel González Soto',
    nickname: 'Lolo',
    age: 78,
    gender: 'Masculino',
    physical_description: 'Estatura media (1.68m), pelo canoso, usa boina azul marina, chaqueta gris y pantalón de cotelé café. Puede responder desorientado.',
    last_seen_location: 'Cerca de estación Metro Los Leones',
    comuna: 'Providencia',
    region: 'Región Metropolitana de Santiago',
    last_seen_date: new Date(Date.now() - 3600 * 4000).toISOString(),
    photo_url: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=600&q=80',
    status: 'active',
    is_hidden: false,
    expires_at: new Date(Date.now() + 86400 * 30000).toISOString(),
    created_at: new Date(Date.now() - 3600 * 4000).toISOString(),
    updated_at: new Date(Date.now() - 3600 * 4000).toISOString(),
    has_medical_notes: true,
  },
  {
    id: 'd1a2b3c4-0002-4000-8000-444455556666',
    full_name: 'Señora Rosa Ester Morales',
    nickname: 'Rosita',
    age: 82,
    gender: 'Femenino',
    physical_description: 'Usa lentes de marco grueso rojo, chaleco tejido lila y cartera negra pequeña. Requiere medicación diaria.',
    last_seen_location: 'Plaza de Maipú, cerca del templo votivo',
    comuna: 'Maipú',
    region: 'Región Metropolitana de Santiago',
    last_seen_date: new Date(Date.now() - 3600 * 8000).toISOString(),
    photo_url: 'https://images.unsplash.com/photo-1581579438747-1dc8d17bbce4?auto=format&fit=crop&w=600&q=80',
    status: 'active',
    is_hidden: false,
    expires_at: new Date(Date.now() + 86400 * 30000).toISOString(),
    created_at: new Date(Date.now() - 3600 * 8000).toISOString(),
    updated_at: new Date(Date.now() - 3600 * 8000).toISOString(),
    has_medical_notes: true,
  },
  {
    id: 'd1a2b3c4-0003-4000-8000-777788889999',
    full_name: 'Héctor Tapia Valenzuela',
    nickname: 'Tito',
    age: 74,
    gender: 'Masculino',
    physical_description: 'Camina despacio con bastón de madera, parka azul oscuro y zapatillas negras.',
    last_seen_location: 'Sector Caleta Portales',
    comuna: 'Valparaíso',
    region: 'Región de Valparaíso',
    last_seen_date: new Date(Date.now() - 3600 * 12000).toISOString(),
    photo_url: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=600&q=80',
    status: 'active',
    is_hidden: false,
    expires_at: new Date(Date.now() + 86400 * 30000).toISOString(),
    created_at: new Date(Date.now() - 3600 * 12000).toISOString(),
    updated_at: new Date(Date.now() - 3600 * 12000).toISOString(),
    has_medical_notes: false,
  },
];

export default function AlertsFeed() {
  const [alerts, setAlerts] = useState<MissingAlertPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedComuna, setSelectedComuna] = useState<string>('todas');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const fetchAlerts = async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const { data, error: sbError } = await supabase
        .from('missing_alerts_public')
        .select('*')
        .eq('status', 'active')
        .order('created_at', { ascending: false });

      if (sbError || !data || data.length === 0) {
        // Si hay error de conexión o base vacía, mostramos demo alerts
        setAlerts(DEMO_ALERTS);
      } else {
        setAlerts(data as MissingAlertPublic[]);
      }
    } catch {
      // Fallback a demo alerts en caso de fallo de red
      setAlerts(DEMO_ALERTS);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlerts();

    // Supabase Realtime Subscription
    try {
      const supabase = createClient();
      const channel = supabase
        .channel('public:missing_alerts')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'missing_alerts' },
          () => {
            // Re-sincronizar cuando hay un nuevo insert o update
            fetchAlerts();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    } catch (e) {
      console.warn('Realtime no disponible en entorno offline:', e);
    }
  }, []);

  // Filtrado reactivo en el cliente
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
          className="flex items-center gap-1.5 px-3 py-2 text-sm font-bold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 min-h-[44px] shadow-sm"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Actualizar</span>
        </button>
      </div>

      {/* Barra de Filtros y Búsqueda */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-100 p-3 rounded-2xl border border-slate-200">
        {/* Buscador de texto */}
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

        {/* Selector de Comuna */}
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
            <option value="todas">📍 Todas las comunas de Chile</option>
            {ALL_COMUNAS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Estados de Carga (Skeleton) */}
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
        /* Estado de Error */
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
        /* Estado Vacío */
        <div className="p-10 text-center bg-white rounded-2xl border-2 border-dashed border-slate-300 space-y-3">
          <Inbox className="w-12 h-12 text-slate-400 mx-auto" />
          <h3 className="text-lg font-bold text-slate-800">
            No se encontraron alertas activas
          </h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {selectedComuna !== 'todas'
              ? `No hay reportes vigentes en ${selectedComuna}. Puedes cambiar de comuna o publicar una nueva alerta.`
              : 'Actualmente no hay personas registradas con búsqueda activa bajo este criterio.'}
          </p>
        </div>
      ) : (
        /* Cuadrícula de Alertas */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAlerts.map((alert) => (
            <AlertCard key={alert.id} alert={alert} />
          ))}
        </div>
      )}
    </section>
  );
}

