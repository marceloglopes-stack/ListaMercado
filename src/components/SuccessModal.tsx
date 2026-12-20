import React from 'react';
import { AppIcon } from './AppIcon';

interface SuccessModalProps {
  open: boolean;
  title: string;
  summary: string;
  icon?: string;
  buttonLabel?: string;
  onClose: () => void;
}

export const SuccessModal: React.FC<SuccessModalProps> = ({
  open,
  title,
  summary,
  icon = 'check_circle',
  buttonLabel = 'Concluir',
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-light-on-surface/40 backdrop-blur-[2px] flex items-center justify-center p-page-margin"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-success-title"
        className="w-full max-w-[340px] bg-light-surface-container-lowest rounded-xl p-gutter-2xl shadow-[0_12px_32px_rgba(27,28,26,0.16)] flex flex-col items-center text-center gap-gutter-lg"
      >
        <span className="w-14 h-14 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center">
          <AppIcon name={icon} size={28} filled />
        </span>
        <div className="flex flex-col gap-gutter-xs">
          <h3
            id="modal-success-title"
            className="font-headline text-headline-md text-light-on-surface"
          >
            {title}
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant text-balance">
            {summary}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] inline-flex items-center justify-center bg-light-primary text-light-on-primary px-gutter-xl py-gutter-md rounded-full hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer"
        >
          <span className="font-label text-label-lg">{buttonLabel}</span>
        </button>
      </div>
    </div>
  );
};
