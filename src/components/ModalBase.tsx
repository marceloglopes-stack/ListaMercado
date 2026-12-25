import React, { useEffect } from 'react';

interface ModalBaseProps {
  open: boolean;
  onClose: () => void;
  ariaLabelledBy?: string;
  ariaLabel?: string;
  variant?: 'center' | 'sheet';
  zIndexClass?: string;
  backdropClassName?: string;
  panelClassName?: string;
  children: React.ReactNode;
}

export const ModalBase: React.FC<ModalBaseProps> = ({
  open,
  onClose,
  ariaLabelledBy,
  ariaLabel,
  variant = 'center',
  zIndexClass = 'z-40',
  backdropClassName = 'bg-light-on-surface/40 backdrop-blur-[2px]',
  panelClassName = '',
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const containerLayout =
    variant === 'sheet'
      ? 'flex items-end md:items-center justify-center md:p-6'
      : 'flex items-center justify-center p-page-margin';

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`fixed inset-0 ${zIndexClass} ${backdropClassName} ${containerLayout}`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={ariaLabelledBy}
        aria-label={ariaLabel}
        className={panelClassName}
      >
        {children}
      </div>
    </div>
  );
};
