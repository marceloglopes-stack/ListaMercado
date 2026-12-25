import React from 'react';
import { AppIcon } from '../../components/AppIcon';
import { ModalBase } from '../../components/ModalBase';
import type { ShoppingListItem } from '../../types';
import { formatBRL, formatPriceOnly, formatQty } from '../../utils/format';

interface EntryKeypadModalProps {
  item: ShoppingListItem | null;
  qty: number;
  cents: number;
  getStepForUnit: (abbr: string) => number;
  onClose: () => void;
  onChangeQty: React.Dispatch<React.SetStateAction<number>>;
  onKey: (key: string) => void;
  onConfirm: () => void;
}

export const EntryKeypadModal: React.FC<EntryKeypadModalProps> = ({
  item,
  qty,
  cents,
  getStepForUnit,
  onClose,
  onChangeQty,
  onKey,
  onConfirm,
}) => (
  <ModalBase
    open={Boolean(item)}
    onClose={onClose}
    variant="sheet"
    ariaLabelledBy="sheet-item-title"
    panelClassName="w-full max-w-[430px] md:max-w-md bg-light-surface-container-lowest rounded-t-xl md:rounded-xl p-gutter-xl shadow-[0_-8px_32px_rgba(27,28,26,0.14)] flex flex-col gap-gutter-lg"
  >
    {item && (
      <>
        <div className="flex items-start justify-between gap-gutter-md">
          <div className="min-w-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              {item.category} · {item.unit}
            </span>
            <h3
              id="sheet-item-title"
              className="font-headline text-headline-md text-light-on-surface truncate"
            >
              {item.name}
            </h3>
          </div>
          <button
            type="button"
            aria-label="Fechar teclado"
            onClick={onClose}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors shrink-0 cursor-pointer"
          >
            <AppIcon name="close" size={20} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-gutter-md">
          <div className="bg-light-surface-container-low rounded-lg p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Quantidade
            </span>
            <div className="flex items-center justify-between gap-gutter-sm">
              <button
                type="button"
                aria-label="Diminuir quantidade"
                onClick={() => {
                  const step = getStepForUnit(item.unit);
                  onChangeQty((q) => Math.max(step, Number((q - step).toFixed(2))));
                }}
                className="w-9 h-9 rounded-full bg-light-surface-container-lowest text-light-on-surface flex items-center justify-center shadow-sm hover:bg-light-surface-container cursor-pointer"
              >
                <AppIcon name="remove" size={18} />
              </button>
              <span className="font-mono text-mono-lg text-light-on-surface tabular-nums">
                {formatQty(qty)}
              </span>
              <button
                type="button"
                aria-label="Aumentar quantidade"
                onClick={() => {
                  const step = getStepForUnit(item.unit);
                  onChangeQty((q) => Number((q + step).toFixed(2)));
                }}
                className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shadow-sm hover:bg-light-primary-container cursor-pointer"
              >
                <AppIcon name="add" size={18} />
              </button>
            </div>
          </div>

          <div className="bg-light-surface-container-low rounded-lg p-gutter-md flex flex-col justify-between gap-gutter-xs border-2 border-light-primary">
            <span className="font-label text-label-md text-light-primary">
              Valor unitário (R$)
            </span>
            <span className="font-mono text-mono-lg text-light-on-surface tabular-nums text-right">
              {formatPriceOnly(cents)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-gutter-sm">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => onKey(digit)}
              className="h-12 rounded-md bg-light-surface-container-low hover:bg-light-surface-container active:bg-light-surface-container-high font-mono text-mono-md text-light-on-surface transition-colors cursor-pointer"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onKey('clear')}
            className="h-12 rounded-md bg-light-surface-container hover:bg-light-surface-container-high font-label text-label-md text-light-on-surface-variant transition-colors cursor-pointer"
          >
            Limpar
          </button>
          <button
            type="button"
            onClick={() => onKey('0')}
            className="h-12 rounded-md bg-light-surface-container-low hover:bg-light-surface-container active:bg-light-surface-container-high font-mono text-mono-md text-light-on-surface transition-colors cursor-pointer"
          >
            0
          </button>
          <button
            type="button"
            aria-label="Apagar dígito"
            onClick={() => onKey('back')}
            className="h-12 rounded-md bg-light-surface-container hover:bg-light-surface-container-high text-light-on-surface flex items-center justify-center transition-colors cursor-pointer"
          >
            <AppIcon name="backspace" size={20} />
          </button>
        </div>

        <button
          type="button"
          onClick={onConfirm}
          className="w-full min-h-[52px] inline-flex items-center justify-between gap-gutter-sm bg-light-primary text-light-on-primary px-gutter-2xl py-gutter-lg rounded-full shadow-sm hover:bg-light-primary-container active:scale-[0.98] transition-all duration-state-change cursor-pointer"
        >
          <span className="font-label text-label-lg">Confirmar no carrinho</span>
          <span className="font-mono text-mono-md tabular-nums">
            {formatBRL(qty * (cents / 100))}
          </span>
        </button>
      </>
    )}
  </ModalBase>
);
