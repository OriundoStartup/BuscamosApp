'use client';

import React, { useEffect, useState } from 'react';
import { Flag, CheckCircle, RefreshCw } from 'lucide-react';
import type { ReportTargetType } from '@/lib/types/database';
import { errorMessage } from '@/lib/utils/errors';
import TurnstileWidget from './TurnstileWidget';
import Modal, { ModalActions, ModalError } from './ui/Modal';

const REPORT_REASONS = [
  'Información falsa o engañosa',
  'Foto o datos inapropiados',
  'Acoso o invasión a la privacidad',
  'La persona ya fue encontrada',
  'Spam o publicidad',
];

interface ReportModalProps {
  onClose: () => void;
  targetType: ReportTargetType;
  targetId: string;
  targetName?: string;
}

export default function ReportModal({
  onClose,
  targetType,
  targetId,
  targetName,
}: ReportModalProps) {
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Cierre automático tras el éxito; si el modal se cierra antes, se cancela.
  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(onClose, 2000);
    return () => clearTimeout(timer);
  }, [success, onClose]);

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
    } catch (err: unknown) {
      setError(errorMessage(err, 'Error de conexión'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      titleId="report-modal-title"
      titleClassName="text-red-600 font-bold"
      title={
        <>
          <Flag className="w-5 h-5" />
          <span>Reportar contenido</span>
        </>
      }
      closeLabel="Cerrar modal"
      onClose={onClose}
    >

        {success ? (
          <div className="py-8 text-center space-y-3">
            <CheckCircle className="w-12 h-12 text-emerald-600 mx-auto" />
            <h3 className="text-lg font-bold text-slate-900">Denuncia recibida</h3>
            <p className="text-sm text-slate-600">
              Gracias por colaborar. Nuestro equipo revisará esta publicación a la brevedad.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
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
                {REPORT_REASONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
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

            <ModalError message={error} />

            <ModalActions onCancel={onClose}>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 py-3 px-4 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold flex items-center justify-center gap-2 min-h-[48px] shadow-sm disabled:opacity-50"
              >
                {isSubmitting ? <RefreshCw className="w-5 h-5 animate-spin" /> : 'Enviar Reporte'}
              </button>
            </ModalActions>
          </form>
        )}
    </Modal>
  );
}
