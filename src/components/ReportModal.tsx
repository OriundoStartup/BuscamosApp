'use client';

import React, { useState } from 'react';
import { Flag, X, CheckCircle, AlertCircle, RefreshCw } from 'lucide-react';
import TurnstileWidget from './TurnstileWidget';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetType: 'missing_alert' | 'found_report';
  targetId: string;
  targetName?: string;
}

export default function ReportModal({
  isOpen,
  onClose,
  targetType,
  targetId,
  targetName,
}: ReportModalProps) {
  const [reason, setReason] = useState('Información falsa o engañosa');
  const [details, setDetails] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!turnstileToken) {
      setError('Por favor completa la verificación de seguridad.');
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetType,
          targetId,
          reason,
          details,
          turnstileToken,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al enviar la denuncia');
      }

      setSuccess(true);
      setTimeout(() => {
        onClose();
        setSuccess(false);
        setDetails('');
      }, 2000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error de conexión');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm"
    >
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 border border-slate-200 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2 text-red-600 font-bold text-lg" id="report-modal-title">
            <Flag className="w-5 h-5" />
            <span>Reportar contenido</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-800 rounded-lg min-h-[48px] min-w-[48px] flex items-center justify-center"
            aria-label="Cerrar modal"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {success ? (
          <div className="py-8 text-center space-y-3">
            <CheckCircle className="w-12 h-12 text-emerald-600 mx-auto" />
            <h3 className="text-lg font-bold text-slate-900">Denuncia recibida</h3>
            <p className="text-sm text-slate-600">
              Gracias por colaborar. Nuestro equipo revisará esta publicación a la brevedad.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {targetName && (
              <p className="text-sm text-slate-600">
                Estás reportando la alerta de: <strong>{targetName}</strong>
              </p>
            )}

            <div>
              <label htmlFor="report-reason" className="block text-sm font-bold text-slate-800 mb-1">
                Motivo del reporte
              </label>
              <select
                id="report-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full p-3 border-2 border-slate-300 rounded-xl text-base bg-white focus:ring-2 focus:ring-red-500 min-h-[48px]"
              >
                <option value="Información falsa o engañosa">Información falsa o engañosa</option>
                <option value="Foto o datos inapropiados">Foto o datos inapropiados</option>
                <option value="Acoso o invasión a la privacidad">Acoso o invasión a la privacidad</option>
                <option value="La persona ya fue encontrada">La persona ya fue encontrada</option>
                <option value="Spam o publicidad">Spam o publicidad</option>
              </select>
            </div>

            <div>
              <label htmlFor="report-details" className="block text-sm font-bold text-slate-800 mb-1">
                Detalles adicionales (opcional)
              </label>
              <textarea
                id="report-details"
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                rows={3}
                placeholder="Indica información útil para moderación..."
                className="w-full p-3 border-2 border-slate-300 rounded-xl text-base focus:ring-2 focus:ring-red-500"
              />
            </div>

            <TurnstileWidget
              onVerify={(token) => setTurnstileToken(token)}
              onError={() => setError('No se pudo validar la verificación de seguridad.')}
            />

            {error && (
              <div className="flex items-center gap-2 p-3 bg-red-50 text-red-700 rounded-xl text-sm border border-red-200">
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 px-4 border-2 border-slate-300 rounded-xl font-bold text-slate-700 hover:bg-slate-50 min-h-[48px]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 py-3 px-4 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold flex items-center justify-center gap-2 min-h-[48px] shadow-sm disabled:opacity-50"
              >
                {isSubmitting ? <RefreshCw className="w-5 h-5 animate-spin" /> : 'Enviar Reporte'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
