import React from 'react';
import { AppIcon } from '../../components/AppIcon';
import { ModalBase } from '../../components/ModalBase';
import { formatBRL, parseBRLInput } from '../../utils/format';

interface BudgetModalProps {
  open: boolean;
  listName: string;
  currentBudget?: number;
  budgetInput: string;
  cartTotal: number;
  onChangeInput: (value: string) => void;
  onClose: () => void;
  onSave: (budget?: number) => void;
}

export const BudgetModal: React.FC<BudgetModalProps> = ({
  open,
  listName,
  currentBudget,
  budgetInput,
  cartTotal,
  onChangeInput,
  onClose,
  onSave,
}) => {
  const previewBudget = parseBRLInput(budgetInput);
  const diff = previewBudget ? previewBudget - cartTotal : 0;
  const isOver = diff < 0;

  return (
    <ModalBase
      open={open}
      onClose={onClose}
      variant="sheet"
      ariaLabelledBy="budget-modal-title"
      panelClassName="w-full max-w-[430px] md:max-w-md bg-light-surface-container-lowest rounded-t-xl md:rounded-xl p-gutter-xl shadow-[0_-8px_32px_rgba(27,28,26,0.14)] flex flex-col gap-gutter-lg"
    >
      <div className="flex items-center justify-between">
        <div>
          <h3
            id="budget-modal-title"
            className="font-headline text-headline-md text-light-on-surface"
          >
            Orçamento previsto
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Meta de gasto para {listName}
          </p>
        </div>
        <button
          type="button"
          aria-label="Fechar"
          onClick={onClose}
          className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface cursor-pointer shrink-0"
        >
          <AppIcon name="close" size={20} />
        </button>
      </div>

      <label className="flex flex-col gap-1">
        <span className="font-label text-label-md text-light-on-surface">
          Valor da meta (R$)
        </span>
        <div className="relative flex items-center">
          <span className="font-mono text-mono-md text-light-on-surface-variant absolute left-gutter-lg pointer-events-none">
            R$
          </span>
          <input
            type="text"
            inputMode="decimal"
            autoFocus
            value={budgetInput}
            onChange={(e) => onChangeInput(e.target.value)}
            placeholder="0,00"
            className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant pl-11 pr-gutter-lg py-gutter-md font-mono text-mono-lg text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
          />
        </div>
      </label>

      {previewBudget && (
        <div className="rounded-lg bg-light-surface-container-low px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm">
          <span className="font-body text-body-md text-light-on-surface-variant">
            No carrinho agora:{' '}
            <strong className="font-mono text-light-on-surface">{formatBRL(cartTotal)}</strong>
          </span>
          <span
            className={`font-mono text-mono-sm font-semibold tabular-nums ${
              isOver ? 'text-light-error' : 'text-light-primary'
            }`}
          >
            {isOver ? `Excede ${formatBRL(Math.abs(diff))}` : `Restam ${formatBRL(diff)}`}
          </span>
        </div>
      )}

      <div className="flex flex-col gap-gutter-sm">
        <button
          type="button"
          onClick={() => onSave(parseBRLInput(budgetInput))}
          className="w-full min-h-[48px] bg-light-primary text-light-on-primary rounded-full font-label text-label-lg cursor-pointer"
        >
          Salvar orçamento
        </button>
        {currentBudget && currentBudget > 0 && (
          <button
            type="button"
            onClick={() => onSave(undefined)}
            className="w-full min-h-[42px] bg-light-surface-container-low text-light-on-surface-variant hover:text-light-error rounded-full font-label text-label-md cursor-pointer transition-colors"
          >
            Remover orçamento
          </button>
        )}
      </div>
    </ModalBase>
  );
};
