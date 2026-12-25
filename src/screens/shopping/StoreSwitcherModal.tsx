import React from 'react';
import { AppIcon } from '../../components/AppIcon';
import { ModalBase } from '../../components/ModalBase';

interface StoreSwitcherModalProps {
  open: boolean;
  value: string;
  onChangeValue: (value: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}

export const StoreSwitcherModal: React.FC<StoreSwitcherModalProps> = ({
  open,
  value,
  onChangeValue,
  onClose,
  onConfirm,
}) => (
  <ModalBase
    open={open}
    onClose={onClose}
    variant="sheet"
    ariaLabelledBy="store-modal-title"
    panelClassName="w-full max-w-[430px] md:max-w-md bg-light-surface-container-lowest rounded-t-xl md:rounded-xl p-gutter-xl shadow-[0_-8px_32px_rgba(27,28,26,0.14)] flex flex-col gap-gutter-lg"
  >
    <div className="flex items-center justify-between">
      <h3
        id="store-modal-title"
        className="font-headline text-headline-md text-light-on-surface"
      >
        Estabelecimento atual
      </h3>
      <button
        type="button"
        aria-label="Fechar"
        onClick={onClose}
        className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface cursor-pointer"
      >
        <AppIcon name="close" size={20} />
      </button>
    </div>
    <input
      type="text"
      value={value}
      onChange={(e) => onChangeValue(e.target.value)}
      placeholder="Nome do mercado"
      className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-lg py-gutter-md font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
    />
    <button
      type="button"
      onClick={onConfirm}
      className="w-full min-h-[48px] bg-light-primary text-light-on-primary rounded-full font-label text-label-lg cursor-pointer"
    >
      Confirmar mercado
    </button>
  </ModalBase>
);
