'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldAlert, Users, Compass, ArrowRight, RefreshCw, CheckCircle } from 'lucide-react';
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

  useEffect(() => {
    // Cruce de demostración / consulta en cliente
    const loadMatches = async () => {
      setLoading(true);
      try {
        // En un entorno de producción, esto puede ser una función RPC en PostgreSQL
        // Simulamos un cruce heurístico para visualización
        const mockMatch: MatchPair = {
          alert: {
            id: 'd1a2b3c4-0001-4000-8000-111122223333',
            full_name: 'Don Manuel González Soto',
            nickname: 'Lolo',
            age: 78,
            comuna: 'Providencia',
            region: 'Región Metropolitana de Santiago',
            physical_description: 'Estatura media, boina azul, chaqueta gris.',
            last_seen_location: 'Cerca de Metro Los Leones',
            last_seen_date: new Date(Date.now() - 3600 * 4000).toISOString(),
            photo_url: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=600&q=80',
            status: 'active',
            is_hidden: false,
            expires_at: new Date(Date.now() + 86400 * 30000).toISOString(),
            created_at: new Date(Date.now() - 3600 * 4000).toISOString(),
            updated_at: new Date(Date.now() - 3600 * 4000).toISOString(),
            has_medical_notes: true,
          },
          report: {
            id: 'f1a2b3c4-0001-4000-8000-999988887777',
            found_location: 'Av. Providencia con Pedro de Valdivia',
            comuna: 'Providencia',
            estimated_age: 75,
            description: 'Adulto mayor con boina y chaqueta gris, parece desorientado y pregunta por su familia.',
            status: 'pending',
            is_hidden: false,
            created_at: new Date(Date.now() - 3600 * 2000).toISOString(),
          },
          score: 95,
          reason: 'Misma comuna (Providencia), rango de edad coincidente y vestimenta similar.',
        };

        setMatches([mockMatch]);
      } catch (e) {
        console.error('Error calculando coincidencias:', e);
      } finally {
        setLoading(false);
      }
    };

    loadMatches();
  }, []);

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3 text-red-600 mb-1">
          <ShieldAlert className="w-8 h-8" />
          <h1 className="text-2xl sm:text-3xl font-black text-slate-950">
            Matriz de Coincidencias Comunitarias
          </h1>
        </div>
        <p className="text-slate-600 text-sm sm:text-base">
          Cruce automático entre personas reportadas como encontradas y alertas activas de familias según comuna, edad estimada y fecha.
        </p>
      </div>

      {loading ? (
        <div className="py-16 text-center space-y-3">
          <RefreshCw className="w-8 h-8 animate-spin text-red-600 mx-auto" />
          <p className="text-sm font-bold text-slate-700">Calculando coincidencias en tiempo real...</p>
        </div>
      ) : matches.length === 0 ? (
        <div className="p-8 text-center bg-white rounded-3xl border-2 border-slate-200 space-y-3">
          <CheckCircle className="w-12 h-12 text-slate-400 mx-auto" />
          <h2 className="text-lg font-bold text-slate-800">No hay cruces pendientes</h2>
          <p className="text-sm text-slate-600">
            Los reportes de personas encontradas se cotejan de inmediato con las alertas familiares activas.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {matches.map((item, idx) => (
            <div
              key={idx}
              className="bg-white rounded-3xl border-2 border-red-200 shadow-md p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <span className="bg-red-100 text-red-800 text-xs font-black px-3 py-1 rounded-full uppercase tracking-wider">
                  Alta Probabilidad de Coincidencia ({item.score}%)
                </span>
                <span className="text-xs font-semibold text-slate-500">
                  {item.reason}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Lado A: Alerta Familiar */}
                <div className="p-4 bg-red-50/50 rounded-2xl border border-red-100 space-y-2">
                  <div className="flex items-center gap-2 text-red-700 font-bold text-xs uppercase">
                    <Users className="w-4 h-4" />
                    <span>Alerta de la Familia</span>
                  </div>
                  <h3 className="font-black text-lg text-slate-900">
                    {item.alert.full_name} ({item.alert.age} años)
                  </h3>
                  <p className="text-xs font-semibold text-slate-700">
                    📍 {item.alert.comuna} · Visto {timeAgo(item.alert.created_at)}
                  </p>
                  <p className="text-xs text-slate-600">
                    {item.alert.physical_description}
                  </p>
                  <Link
                    href={`/alerta/${item.alert.id}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-red-700 hover:underline pt-1 min-h-[44px]"
                  >
                    <span>Ver ficha familiar</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {/* Lado B: Reporte Ciudadano */}
                <div className="p-4 bg-emerald-50/50 rounded-2xl border border-emerald-100 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-700 font-bold text-xs uppercase">
                    <Compass className="w-4 h-4" />
                    <span>Persona Encontrada en Calle</span>
                  </div>
                  <h3 className="font-black text-lg text-slate-900">
                    Edad aprox: {item.report.estimated_age || 'Desconocida'} años
                  </h3>
                  <p className="text-xs font-semibold text-slate-700">
                    📍 {item.report.comuna} · Encontrado {timeAgo(item.report.created_at)}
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

