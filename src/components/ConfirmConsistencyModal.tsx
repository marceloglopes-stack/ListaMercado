import React, { useEffect, useState } from 'react';
import { AppIcon } from './AppIcon';

export interface ReassignOption {
  id: number;
  label: string;
}

interface ConfirmConsistencyModalProps {
  open: boolean;
  title: string;
  message: string;
  affectedItems?: string[];
  mode: 'confirm' | 'blocked' | 'reassign';
  confirmLabel?: string;
  reassignLabel?: string;
  reassignOptions?: ReassignOption[];
  onConfirm?: (reassignTargetId?: number) => void;
  onCancel: () => void;
}

export const ConfirmConsistencyModal: React.FC<ConfirmConsistencyModalProps> = ({
  open,
  title,
  message,
  affectedItems = [],
  mode,
  confirmLabel = 'Confirmar exclusão',
  reassignLabel = 'Mover vínculos para',
  reassignOptions = [],
  onConfirm,
  onCancel,
}) => {
  const [selectedTarget, setSelectedTarget] = useState<number | undefined>(
    reassignOptions[0]?.id
  );

  useEffect(() => {
    setSelectedTarget(reassignOptions[0]?.id);
  }, [open, reassignOptions]);

  if (!open) return null;

  const isBlocked = mode === 'blocked';
  const isReassign = mode === 'reassign' && reassignOptions.length > 0;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
      className="fixed inset-0 z-50 bg-light-on-surface/40 backdrop-blur-[2px] flex items-center justify-center p-page-margin"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="consistency-modal-title"
        className="w-full max-w-[380px] bg-light-surface-container-lowest rounded-xl p-gutter-2xl shadow-[0_12px_32px_rgba(27,28,26,0.18)] flex flex-col gap-gutter-lg"
      >
        <div className="flex items-start gap-gutter-md">
          <span
            className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${
              isBlocked
                ? 'bg-light-error-container text-light-on-error-container'
                : 'bg-light-secondary-container/25 text-light-secondary'
            }`}
          >
            <AppIcon name={isBlocked ? 'gpp_maybe' : 'warning'} size={24} />
          </span>
          <div className="min-w-0">
            <h3
              id="consistency-modal-title"
              className="font-headline text-headline-md text-light-on-surface"
            >
              {title}
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-xs text-balance">
              {message}
            </p>
          </div>
        </div>

        {affectedItems.length > 0 && (
          <div className="bg-light-surface-container-low rounded-lg p-gutter-md flex flex-col gap-gutter-xs max-h-32 overflow-y-auto">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Registros vinculados:
            </span>
            <ul className="flex flex-col gap-1">
              {affectedItems.map((label, idx) => (
                <li
                  key={`${label}-${idx}`}
                  className="font-body text-body-md text-light-on-surface truncate"
                >
                  • {label}
                </li>
              ))}
            </ul>
          </div>
        )}

        {isReassign && (
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">
              {reassignLabel}
            </span>
            <select
              value={selectedTarget ?? ''}
              onChange={(e) => setSelectedTarget(Number(e.target.value))}
              className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-md font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            >
              {reassignOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="flex flex-col sm:flex-row-reverse gap-gutter-sm pt-gutter-xs">
          {!isBlocked && onConfirm && (
            <button
              type="button"
              onClick={() => onConfirm(selectedTarget)}
              className="w-full min-h-[44px] inline-flex items-center justify-center bg-light-error text-light-on-error px-gutter-lg py-gutter-sm rounded-full font-label text-label-lg hover:opacity-90 transition-opacity cursor-pointer"
            >
              {confirmLabel}
            </button>
          )}
          <button
            type="button"
            onClick={onCancel}
            className={`w-full min-h-[44px] inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-full font-label text-label-lg transition-colors cursor-pointer ${
              isBlocked
                ? 'bg-light-primary text-light-on-primary hover:bg-light-primary-container'
                : 'bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container'
            }`}
          >
            {isBlocked ? 'Entendi' : 'Cancelar'}
          </button>
        </div>
      </div>
    </div>
  );
};
