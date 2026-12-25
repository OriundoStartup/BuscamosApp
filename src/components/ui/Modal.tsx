import React from 'react';
import { AlertCircle, X } from 'lucide-react';

interface ModalProps {
  titleId: string;
  title: React.ReactNode;
  titleClassName: string;
  closeLabel: string;
  onClose: () => void;
  children: React.ReactNode;
}

export default function Modal({ titleId, title, titleClassName, closeLabel, onClose, children }: ModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm"
    >
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div id={titleId} className={`flex items-center gap-2 text-lg ${titleClassName}`}>
            {title}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-800 rounded-lg min-h-[48px] min-w-[48px] flex items-center justify-center"
            aria-label={closeLabel}
          >
            <X className="w-6 h-6" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ModalError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="flex items-center gap-2 p-3 bg-red-50 text-red-700 rounded-xl text-sm border border-red-200">
      <AlertCircle className="w-5 h-5 flex-shrink-0" />
      <span>{message}</span>
    </div>
  );
}

/** Fila de acciones: Cancelar + el botón principal recibido como children. */
export function ModalActions({ onCancel, children }: { onCancel: () => void; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 pt-2">
      <button
        type="button"
        onClick={onCancel}
        className="flex-1 py-3 px-4 border-2 border-slate-300 rounded-xl font-bold text-slate-700 hover:bg-slate-50 min-h-[48px]"
      >
        Cancelar
      </button>
      {children}
    </div>
  );
}
