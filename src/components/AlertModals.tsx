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

/** Modales de contacto y denuncia de una alerta (tarjeta y ficha). */
export default function AlertModals({ alert, open, onClose }: AlertModalsProps) {
  return (
    <>
      <ContactModal
        isOpen={open === 'contact'}
        onClose={onClose}
        alertId={alert.id}
        targetName={alert.full_name}
      />
      <ReportModal
        isOpen={open === 'report'}
        onClose={onClose}
        targetType="missing_alert"
        targetId={alert.id}
        targetName={alert.full_name}
      />
    </>
  );
}
