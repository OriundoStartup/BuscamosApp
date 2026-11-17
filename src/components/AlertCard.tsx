'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { MapPin, Clock, Share2, MessageCircle, AlertCircle, ShieldAlert } from 'lucide-react';
import { MissingAlertPublic } from '@/lib/types/database';
import { timeAgo } from '@/lib/utils/date';
import ReportModal from './ReportModal';

interface AlertCardProps {
  alert: MissingAlertPublic;
}

export default function AlertCard({ alert }: AlertCardProps) {
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isContacting, setIsContacting] = useState(false);

  // Compartir mediante Web Share API o WhatsApp
  const handleShare = async () => {
    const siteUrl = window.location.origin;
    const alertUrl = `${siteUrl}/alerta/${alert.id}`;
    const shareText = `🚨 URGENTE: Se busca a ${alert.full_name} (${alert.age} años) extraviado/a en ${alert.comuna}. Si tienes información ingresa aquí:`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `Alerta: Se busca a ${alert.full_name}`,
          text: shareText,
          url: alertUrl,
        });
      } catch (err) {
        // Usuario canceló compartir
      }
    } else {
      // Fallback a enlace de WhatsApp
      const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(
        `${shareText} ${alertUrl}`
      )}`;
      window.open(whatsappUrl, '_blank');
    }
  };

  // Contactar de forma intermediada (sin exponer el teléfono a scraping)
  const handleContact = async () => {
    setIsContacting(true);
    try {
      const res = await fetch(`/api/alerts/${alert.id}/contact`);
      const data = await res.json();
      if (res.ok && data.whatsappUrl) {
        window.open(data.whatsappUrl, '_blank');
      } else {
        window.alert(data.error || 'No se pudo generar el enlace de contacto');
      }
    } catch {
      window.alert('Error de conexión al obtener el contacto');
    } finally {
      setIsContacting(false);
    }
  };

  return (
    <article
      aria-labelledby={`alert-title-${alert.id}`}
      className="bg-white rounded-2xl shadow-md border-2 border-slate-200 overflow-hidden flex flex-col hover:border-slate-400 transition-all"
    >
      {/* Cabecera con Foto y Badge */}
      <div className="relative w-full h-56 sm:h-64 bg-slate-200 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={alert.photo_url || '/placeholder-avatar.png'}
          alt={`Fotografía de ${alert.full_name}`}
          className="w-full h-full object-cover"
          loading="lazy"
        />

        <div className="absolute top-3 left-3 bg-red-600 text-white font-black text-xs sm:text-sm px-3 py-1.5 rounded-full shadow-md tracking-wider uppercase flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-white animate-ping" />
          <span>Extraviado/a</span>
        </div>

        <div className="absolute bottom-3 left-3 bg-slate-900/80 backdrop-blur-sm text-white text-xs px-2.5 py-1 rounded-md flex items-center gap-1">
          <Clock className="w-3.5 h-3.5 text-yellow-300" />
          <span>{timeAgo(alert.created_at)}</span>
        </div>
      </div>

      {/* Contenido Principal */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-3">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2
                id={`alert-title-${alert.id}`}
                className="text-xl sm:text-2xl font-black text-slate-950 leading-tight"
              >
                {alert.full_name}
              </h2>
              {alert.nickname && (
                <p className="text-sm font-semibold text-slate-700">
                  Responde a: &quot;{alert.nickname}&quot;
                </p>
              )}
            </div>
            <div className="text-right">
              <span className="inline-block bg-slate-100 text-slate-800 font-bold px-2.5 py-1 rounded-lg text-sm border border-slate-300">
                {alert.age} años
              </span>
            </div>
          </div>

          {/* Ubicación (Comuna + Referencia) */}
          <div className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-slate-800">
            <MapPin className="w-4 h-4 text-red-600 flex-shrink-0" />
            <span>
              {alert.comuna}, {alert.region}
            </span>
          </div>
          <p className="text-xs text-slate-600 ml-5">
            Último lugar visto: {alert.last_seen_location}
          </p>

          {/* Descripción física */}
          <p className="mt-2 text-sm text-slate-700 line-clamp-2 leading-relaxed">
            {alert.physical_description}
          </p>

          {alert.has_medical_notes && (
            <div className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-md border border-amber-200">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>Condición de salud prioritaria</span>
            </div>
          )}
        </div>

        {/* Acciones Rápidas */}
        <div className="pt-3 border-t border-slate-100 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleContact}
              disabled={isContacting}
              className="flex items-center justify-center gap-1.5 py-3 px-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl shadow-sm text-sm min-h-[48px] transition-colors focus:ring-4 focus:ring-emerald-300"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{isContacting ? 'Abriendo...' : 'Lo he visto'}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="flex items-center justify-center gap-1.5 py-3 px-2 bg-slate-900 hover:bg-slate-800 text-white font-extrabold rounded-xl shadow-sm text-sm min-h-[48px] transition-colors focus:ring-4 focus:ring-slate-400"
            >
              <Share2 className="w-4 h-4 text-yellow-400" />
              <span>Compartir</span>
            </button>
          </div>

          <div className="flex items-center justify-between pt-1 text-xs">
            <Link
              href={`/alerta/${alert.id}`}
              className="font-bold text-blue-700 hover:underline p-1 min-h-[44px] flex items-center"
            >
              Ver ficha completa →
            </Link>

            <button
              type="button"
              onClick={() => setIsReportOpen(true)}
              className="text-slate-500 hover:text-red-600 p-1 min-h-[44px] flex items-center gap-1"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Reportar</span>
            </button>
          </div>
        </div>
      </div>

      <ReportModal
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        targetType="missing_alert"
        targetId={alert.id}
        targetName={alert.full_name}
      />
    </article>
  );
}
