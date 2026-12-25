import React from 'react';
import type { MissingAlertPublic } from '@/lib/types/database';
import ContactModal from './ContactModal';
import ReportModal from './ReportModal';

export type AlertModal = 'contact' | 'report' | null;

interface AlertModalsProps {
  alert: MissingAlertPublic;
  open: AlertModal;
  onClose: () => void;
}

/**
 * Modales de contacto y denuncia de una alerta (tarjeta y ficha).
 * Cada uno se monta solo mientras está abierto: al cerrarlo se descarta su
 * estado (incluido el token de Turnstile, de un solo uso) y lo que tenga pendiente.
 */
export default function AlertModals({ alert, open, onClose }: AlertModalsProps) {
  if (open === 'contact') {
    return <ContactModal onClose={onClose} alertId={alert.id} targetName={alert.full_name} />;
  }

  if (open === 'report') {
    return (
      <ReportModal
        onClose={onClose}
        targetType="missing_alert"
        targetId={alert.id}
        targetName={alert.full_name}
      />
    );
  }

  return null;
}
