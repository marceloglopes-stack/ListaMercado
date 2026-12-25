import React from 'react';
import { AppIcon } from '../../components/AppIcon';
import { ModalBase } from '../../components/ModalBase';
import type { PurchaseRecord } from '../../types';
import { formatBRL } from '../../utils/format';
import { formatVariancePct } from './metrics';

interface PurchaseDetailModalProps {
  purchase: PurchaseRecord | null;
  onClose: () => void;
  onRequestDelete: (purchase: PurchaseRecord) => void;
}

export const PurchaseDetailModal: React.FC<PurchaseDetailModalProps> = ({
  purchase,
  onClose,
  onRequestDelete,
}) => (
  <ModalBase
    open={Boolean(purchase)}
    onClose={onClose}
    variant="sheet"
    ariaLabelledBy="detail-store-title"
    panelClassName="w-full max-w-[430px] md:max-w-md bg-light-surface-container-lowest rounded-t-xl md:rounded-xl p-gutter-xl shadow-[0_-8px_32px_rgba(27,28,26,0.14)] flex flex-col gap-gutter-lg max-h-[85vh] overflow-hidden"
  >
    {purchase && (
      <>
        <div className="flex items-start justify-between gap-gutter-md shrink-0">
          <div className="min-w-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              {purchase.date} · {purchase.payment}
            </span>
            <h3
              id="detail-store-title"
              className="font-headline text-headline-md text-light-on-surface truncate"
            >
              {purchase.store}
            </h3>
            {purchase.listName && (
              <p className="font-label text-label-sm text-light-on-surface-variant truncate">
                Lista: {purchase.listName}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label="Fechar detalhes"
            onClick={onClose}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container cursor-pointer shrink-0"
          >
            <AppIcon name="close" size={20} />
          </button>
        </div>

        {purchase.budget && purchase.budget > 0 && (() => {
          const budget = purchase.budget;
          const diff = budget - purchase.total;
          const isOver = diff < 0;
          const barPct = Math.min(100, Math.round((purchase.total / budget) * 100));
          return (
            <div className="rounded-xl bg-light-surface-container-low p-gutter-md flex flex-col gap-gutter-xs shrink-0">
              <div className="flex items-center justify-between gap-gutter-sm text-label-md">
                <span className="text-light-on-surface-variant">
                  Previsto:{' '}
                  <strong className="font-mono text-light-on-surface tabular-nums">
                    {formatBRL(budget)}
                  </strong>
                </span>
                <span
                  className={`font-mono text-label-sm font-semibold tabular-nums ${
                    isOver ? 'text-light-error' : 'text-light-primary'
                  }`}
                >
                  {formatVariancePct(budget, purchase.total)}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-light-surface-container-high overflow-hidden">
                <div
                  className={`h-full rounded-full ${isOver ? 'bg-light-error' : 'bg-light-primary'}`}
                  style={{ width: `${barPct}%` }}
                />
              </div>
              <span
                className={`font-label text-label-sm font-semibold ${
                  isOver ? 'text-light-error' : 'text-light-primary'
                }`}
              >
                {isOver
                  ? `Acima da meta em ${formatBRL(Math.abs(diff))}`
                  : diff === 0
                    ? 'Exatamente no limite previsto'
                    : `Economia de ${formatBRL(diff)}`}
              </span>
            </div>
          );
        })()}

        <div className="flex flex-col gap-gutter-sm border-y border-light-outline-variant/50 py-gutter-md overflow-y-auto">
          {purchase.items.map((item, idx) => (
            <div
              key={`${item.name}-${idx}`}
              className="flex items-center justify-between gap-gutter-md"
            >
              <span className="font-body text-body-md text-light-on-surface">{item.name}</span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums shrink-0">
                {formatBRL(item.subtotal)}
              </span>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between shrink-0">
          <span className="font-label text-label-lg text-light-on-surface-variant">
            Total pago
          </span>
          <span className="font-mono text-mono-lg text-light-primary tabular-nums">
            {formatBRL(purchase.total)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onRequestDelete(purchase)}
          className="w-full min-h-[44px] inline-flex items-center justify-center gap-gutter-xs rounded-full bg-light-error-container/50 text-light-error hover:bg-light-error-container transition-colors font-label text-label-lg cursor-pointer shrink-0"
        >
          <AppIcon name="delete" size={18} />
          <span>Excluir registro de compra</span>
        </button>
      </>
    )}
  </ModalBase>
);
