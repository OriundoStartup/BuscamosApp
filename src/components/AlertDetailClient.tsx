'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  MapPin,
  Clock,
  Share2,
  MessageCircle,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  Key,
  Copy,
  Check,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { MissingAlertPublic } from '@/lib/types/database';
import { timeAgo, formatDateTimeChile } from '@/lib/utils/date';
import ReportModal from '@/components/ReportModal';
import ContactModal from '@/components/ContactModal';

interface AlertDetailClientProps {
  alertId: string;
}

export default function AlertDetailClient({ alertId }: AlertDetailClientProps) {
  const [alert, setAlert] = useState<MissingAlertPublic | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [manageToken, setManageToken] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isContactOpen, setIsContactOpen] = useState(false);

  // Lee token secreto desde el fragmento URL (#token=...) o localStorage para no filtrarlo al servidor/logs/Referer
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const tokenFromHash = hashParams.get('token');

    if (tokenFromHash) {
      setManageToken(tokenFromHash);
      try {
        localStorage.setItem(`manage_token_${alertId}`, tokenFromHash);
      } catch {
        // Ignorar si localStorage no está disponible
      }
      return;
    }

    try {
      const stored = localStorage.getItem(`manage_token_${alertId}`);
      if (stored) {
        setManageToken(stored);
      }
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, [alertId]);

  const fetchAlert = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/alerts/${alertId}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Alerta no encontrada o no disponible públicamente.');
        setAlert(null);
      } else {
        setAlert(data.alert as MissingAlertPublic);
      }
    } catch {
      setError('Error de conexión al cargar la información.');
      setAlert(null);
    } finally {
      setLoading(false);
    }
  }, [alertId]);

  useEffect(() => {
    if (alertId) fetchAlert();
  }, [alertId, fetchAlert]);

  const handleShare = async () => {
    if (!alert) return;
    const publicUrl = `${window.location.origin}/alerta/${alert.id}`;
    const text = `🚨 URGENTE: Se busca a ${alert.full_name} (${alert.age} años) en ${alert.comuna}. Por favor comparte o avisa si lo has visto:`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `Alerta: ${alert.full_name}`,
          text,
          url: publicUrl,
        });
      } catch {
        // Usuario canceló
      }
    } else {
      const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(
        `${text} ${publicUrl}`
      )}`;
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleContact = () => {
    if (!alert) return;
    setIsContactOpen(true);
  };

  const handleUpdateStatus = async (newStatus: 'found' | 'closed') => {
    if (!manageToken) return;
    const confirmText =
      newStatus === 'found'
        ? '¿Confirmas que la persona fue encontrada con éxito?'
        : '¿Deseas cerrar esta alerta?';

    if (!window.confirm(confirmText)) return;

    setIsUpdatingStatus(true);
    setStatusMessage(null);

    try {
      const res = await fetch(`/api/alerts/${alertId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: manageToken,
          status: newStatus,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al actualizar');
      }

      setStatusMessage(data.message);
      if (alert) {
        setAlert({ ...alert, status: newStatus });
      }
      if (newStatus === 'closed') {
        try {
          localStorage.removeItem(`manage_token_${alertId}`);
        } catch {
          // Ignorar errores de almacenamiento
        }
        setManageToken(null);
      }
    } catch (err: unknown) {
      setStatusMessage(`Error: ${err instanceof Error ? err.message : 'No se pudo actualizar'}`);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const copySecretLink = async () => {
    if (!manageToken) return;
    const url = `${window.location.origin}/alerta/${alertId}#token=${encodeURIComponent(manageToken)}`;
    await navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 3000);
  };

  if (loading) {
    return (
      <div className="py-20 text-center space-y-4">
        <RefreshCw className="w-10 h-10 animate-spin text-red-600 mx-auto" />
        <p className="text-base font-bold text-slate-700">Cargando alerta de búsqueda...</p>
      </div>
    );
  }

  if (error || !alert) {
    return (
      <div className="max-w-xl mx-auto py-12 text-center space-y-4">
        <AlertTriangle className="w-16 h-16 text-yellow-600 mx-auto" />
        <h1 className="text-2xl font-black text-slate-900">Alerta no disponible</h1>
        <p className="text-slate-600">
          {error || 'Esta alerta no existe, expiró o ha sido ocultada por moderación.'}
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center px-6 py-3 bg-slate-900 text-white font-bold rounded-2xl min-h-[48px]"
        >
          Volver al inicio
        </Link>
      </div>
    );
  }

  const isFound = alert.status === 'found';
  const isClosed = alert.status === 'closed';
  const photoSrc = alert.photo_url || '/placeholder-avatar.svg';

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-slate-700 font-bold hover:text-slate-950 min-h-[48px]"
      >
        <ArrowLeft className="w-5 h-5" />
        <span>Volver a todas las alertas</span>
      </Link>

      <div className="bg-white rounded-3xl shadow-xl border-2 border-slate-200 overflow-hidden">
        <div
          className={`p-4 text-center text-white font-black text-lg sm:text-xl tracking-wider uppercase flex items-center justify-center gap-2 ${
            isFound
              ? 'bg-emerald-600'
              : isClosed
              ? 'bg-slate-700'
              : 'bg-red-600'
          }`}
        >
          {isFound ? (
            <>
              <CheckCircle2 className="w-6 h-6" />
              <span>¡PERSONA ENCONTRADA! ALERTA RESUELTA</span>
            </>
          ) : isClosed ? (
            <span>ALERTA CERRADA</span>
          ) : (
            <>
              <span className="w-3 h-3 rounded-full bg-white animate-ping" />
              <span>BÚSQUEDA ACTIVA URGENTE</span>
            </>
          )}
        </div>

        <div className="relative w-full h-80 sm:h-96 bg-slate-900">
          <Image
            src={photoSrc}
            alt={`Fotografía de ${alert.full_name}`}
            fill
            sizes="(max-width: 768px) 100vw, 768px"
            className="object-contain"
            priority
            unoptimized={photoSrc.startsWith('/')}
          />
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-4">
            <div>
              <h1 className="text-3xl sm:text-4xl font-black text-slate-950">
                {alert.full_name}
              </h1>
              {alert.nickname && (
                <p className="text-lg font-bold text-slate-700">
                  Responde al apodo de: &quot;{alert.nickname}&quot;
                </p>
              )}
            </div>
            <div className="sm:text-right">
              <span className="inline-block bg-slate-100 text-slate-900 font-black text-xl px-4 py-1.5 rounded-xl border border-slate-300">
                {alert.age} años
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-red-600">
                <MapPin className="w-4 h-4" />
                <span>Sector y Comuna</span>
              </div>
              <p className="text-base font-extrabold text-slate-900">
                {alert.comuna}, {alert.region}
              </p>
              <p className="text-xs text-slate-600">
                Referencia: {alert.last_seen_location}
              </p>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
                <Clock className="w-4 h-4" />
                <span>Visto por última vez</span>
              </div>
              <p className="text-base font-extrabold text-slate-900">
                {timeAgo(alert.last_seen_date)}
              </p>
              <p className="text-xs text-slate-600">
                Fecha exacta: {formatDateTimeChile(alert.last_seen_date)}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-bold text-slate-900">
              Descripción física y vestimenta
            </h2>
            <p className="text-base text-slate-800 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-200 whitespace-pre-line">
              {alert.physical_description}
            </p>
          </div>

          {!isClosed && !isFound && (
            <div className="space-y-3 pt-4">
              <button
                type="button"
                onClick={handleContact}
                className="w-full py-4 px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xl rounded-2xl shadow-lg flex items-center justify-center gap-3 transition-all min-h-[64px] focus:ring-4 focus:ring-emerald-300"
              >
                <MessageCircle className="w-6 h-6" />
                <span>LO HE VISTO / DAR INFORMACIÓN</span>
              </button>

              <button
                type="button"
                onClick={handleShare}
                className="w-full py-4 px-6 bg-slate-900 hover:bg-slate-800 text-white font-black text-lg rounded-2xl shadow-md flex items-center justify-center gap-3 transition-all min-h-[56px] focus:ring-4 focus:ring-slate-400"
              >
                <Share2 className="w-5 h-5 text-yellow-400" />
                <span>COMPARTIR POR WHATSAPP</span>
              </button>
            </div>
          )}

          {manageToken && (
            <div className="p-5 bg-yellow-50 rounded-2xl border-2 border-yellow-300 space-y-4">
              <div className="flex items-center gap-2 text-yellow-900 font-black text-base">
                <Key className="w-5 h-5 text-yellow-700" />
                <span>Panel de Gestión (Solo Creador/a)</span>
              </div>
              <p className="text-xs text-yellow-900 leading-relaxed">
                Guarda el enlace secreto en un lugar privado. <strong>No lo compartas</strong> al difundir la alerta (para difundir usa el botón &quot;Compartir por WhatsApp&quot;).
              </p>

              {statusMessage && (
                <div className="p-3 bg-white rounded-xl border border-yellow-400 text-sm font-bold text-slate-900">
                  {statusMessage}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3">
                {!isFound && !isClosed && (
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus('found')}
                    disabled={isUpdatingStatus}
                    className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl min-h-[48px] shadow-sm flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Marcar como ENCONTRADO</span>
                  </button>
                )}

                {!isClosed && (
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus('closed')}
                    disabled={isUpdatingStatus}
                    className="py-3 px-4 bg-slate-700 hover:bg-slate-800 text-white font-bold rounded-xl min-h-[48px] shadow-sm"
                  >
                    Cerrar Alerta
                  </button>
                )}

                <button
                  type="button"
                  onClick={copySecretLink}
                  className="py-3 px-4 bg-white border-2 border-yellow-400 text-yellow-900 font-bold rounded-xl min-h-[48px] flex items-center justify-center gap-2"
                >
                  {copiedLink ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedLink ? '¡Enlace copiado!' : 'Copiar enlace secreto'}</span>
                </button>
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end">
            <button
              type="button"
              onClick={() => setIsReportOpen(true)}
              className="text-xs text-slate-600 hover:text-red-600 flex items-center gap-1.5 p-2 min-h-[48px]"
            >
              <ShieldAlert className="w-4 h-4" />
              <span>Reportar contenido engañoso o inapropiado</span>
            </button>
          </div>
        </div>
      </div>

      <ContactModal
        isOpen={isContactOpen}
        onClose={() => setIsContactOpen(false)}
        alertId={alert.id}
        targetName={alert.full_name}
      />

      <ReportModal
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        targetType="missing_alert"
        targetId={alert.id}
        targetName={alert.full_name}
      />
    </div>
  );
}
