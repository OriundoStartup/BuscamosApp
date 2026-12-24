'use client';

import React, { useState } from 'react';
import { MessageCircle, X, AlertCircle, RefreshCw, ShieldCheck } from 'lucide-react';
import TurnstileWidget from './TurnstileWidget';

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  alertId: string;
  targetName: string;
}

export default function ContactModal({
  isOpen,
  onClose,
  alertId,
  targetName,
}: ContactModalProps) {
  const [turnstileToken, setTurnstileToken] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleContinue = async () => {
    setError(null);
    if (!turnstileToken) {
      setError('Por favor completa la verificación de seguridad.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`/api/alerts/${alertId}/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ turnstileToken }),
      });

      const data = await res.json();
      if (!res.ok || !data.whatsappUrl) {
        throw new Error(data.error || 'No se pudo generar el enlace de contacto');
      }

      window.open(data.whatsappUrl, '_blank', 'noopener,noreferrer');
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error de conexión');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm"
    >
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 border border-slate-200 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2 text-emerald-700 font-black text-lg" id="contact-modal-title">
            <MessageCircle className="w-5 h-5" />
            <span>Contactar a la familia</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-800 rounded-lg min-h-[48px] min-w-[48px] flex items-center justify-center"
            aria-label="Cerrar modal de contacto"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <p className="text-sm text-slate-700 leading-relaxed">
          Para proteger el teléfono de la familia de <strong>{targetName}</strong> contra bots y scraping, completa esta verificación rápida antes de abrir WhatsApp.
        </p>

        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 flex-shrink-0 mt-0.5 text-emerald-700" />
          <span>Si estás con la persona en este momento, recuerda también llamar primero al <strong>133</strong> o <strong>134</strong>.</span>
        </div>

        <TurnstileWidget
          onVerify={(token) => setTurnstileToken(token)}
          onError={() => setError('No se pudo cargar la verificación de seguridad.')}
        />

        {error && (
          <div className="flex items-center gap-2 p-3 bg-red-50 text-red-700 rounded-xl text-sm border border-red-200">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 px-4 border-2 border-slate-300 rounded-xl font-bold text-slate-700 hover:bg-slate-50 min-h-[48px]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleContinue}
            disabled={isLoading || !turnstileToken}
            className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black flex items-center justify-center gap-2 min-h-[48px] shadow-sm disabled:opacity-50"
          >
            {isLoading ? (
              <RefreshCw className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <MessageCircle className="w-4 h-4" />
                <span>Abrir WhatsApp</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
