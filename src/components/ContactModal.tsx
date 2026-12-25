'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, RefreshCw, ShieldCheck } from 'lucide-react';
import { EMERGENCY_CONTACTS } from '@/lib/config/rules';
import { errorMessage } from '@/lib/utils/errors';
import TurnstileWidget from './TurnstileWidget';
import Modal, { ModalActions, ModalError } from './ui/Modal';

interface ContactModalProps {
  onClose: () => void;
  alertId: string;
  targetName: string;
}

export default function ContactModal({
  onClose,
  alertId,
  targetName,
}: ContactModalProps) {
  const [turnstileToken, setTurnstileToken] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isMounted = useRef(false);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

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
      // Si se cerró durante la petición, no abrir WhatsApp ni cerrar otro modal.
      if (!isMounted.current) return;

      if (!res.ok || !data.whatsappUrl) {
        throw new Error(data.error || 'No se pudo generar el enlace de contacto');
      }

      window.open(data.whatsappUrl, '_blank', 'noopener,noreferrer');
      onClose();
    } catch (err: unknown) {
      setError(errorMessage(err, 'Error de conexión'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      titleId="contact-modal-title"
      titleClassName="text-emerald-700 font-black"
      title={
        <>
          <MessageCircle className="w-5 h-5" />
          <span>Contactar a la familia</span>
        </>
      }
      closeLabel="Cerrar modal de contacto"
      onClose={onClose}
    >

        <p className="text-sm text-slate-700 leading-relaxed">
          Para proteger el teléfono de la familia de <strong>{targetName}</strong> contra bots y scraping, completa esta verificación rápida antes de abrir WhatsApp.
        </p>

        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 flex-shrink-0 mt-0.5 text-emerald-700" />
          <span>Si estás con la persona en este momento, recuerda también llamar primero al <strong>{EMERGENCY_CONTACTS.carabineros.phone}</strong> o <strong>{EMERGENCY_CONTACTS.pdi.phone}</strong>.</span>
        </div>

        <TurnstileWidget
          onVerify={(token) => setTurnstileToken(token)}
          onError={() => setError('No se pudo cargar la verificación de seguridad.')}
        />

        <ModalError message={error} />

        <ModalActions onCancel={onClose}>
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
        </ModalActions>
    </Modal>
  );
}
