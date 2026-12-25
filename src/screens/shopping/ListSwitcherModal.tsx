import React from 'react';
import { AppIcon } from '../../components/AppIcon';
import { ModalBase } from '../../components/ModalBase';
import type { ShoppingList } from '../../types';

interface ListSwitcherModalProps {
  open: boolean;
  lists: ShoppingList[];
  activeListId: string;
  onClose: () => void;
  onSelectList: (listId: string) => void;
}

export const ListSwitcherModal: React.FC<ListSwitcherModalProps> = ({
  open,
  lists,
  activeListId,
  onClose,
  onSelectList,
}) => (
  <ModalBase
    open={open}
    onClose={onClose}
    variant="sheet"
    ariaLabelledBy="list-modal-title"
    panelClassName="w-full max-w-[430px] md:max-w-md bg-light-surface-container-lowest rounded-t-xl md:rounded-xl p-gutter-xl shadow-[0_-8px_32px_rgba(27,28,26,0.14)] flex flex-col gap-gutter-lg"
  >
    <div className="flex items-center justify-between">
      <h3
        id="list-modal-title"
        className="font-headline text-headline-md text-light-on-surface"
      >
        Escolher lista
      </h3>
      <button
        type="button"
        aria-label="Fechar listas"
        onClick={onClose}
        className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface cursor-pointer"
      >
        <AppIcon name="close" size={20} />
      </button>
    </div>
    <div className="flex flex-col gap-gutter-md max-h-[60vh] overflow-y-auto py-0.5 pr-gutter-md">
      {lists.map((l) => {
        const isCurrent = l.id === activeListId;
        return (
          <button
            key={l.id}
            type="button"
            onClick={() => onSelectList(l.id)}
            className={`w-full flex items-center justify-between p-gutter-lg rounded-lg transition-colors cursor-pointer ${
              isCurrent
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container'
            }`}
          >
            <div className="text-left">
              <div className="font-headline text-title-md">{l.name}</div>
              <div
                className={`font-body text-body-md ${
                  isCurrent ? 'text-light-on-primary/80' : 'text-light-on-surface-variant'
                }`}
              >
                {l.store} · {l.items.length} itens
              </div>
            </div>
            {isCurrent && <AppIcon name="check_circle" size={20} filled />}
          </button>
        );
      })}
    </div>
  </ModalBase>
);
