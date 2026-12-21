import React, { useMemo, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatBRL } from '../utils/format';

export const ListsScreen: React.FC = () => {
  const {
    lists,
    navigate,
    setActiveListId,
    startNewList,
    startEditList,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');

  const filteredLists = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return lists;
    return lists.filter((l) => {
      const matchList =
        l.name.toLowerCase().includes(q) || l.store.toLowerCase().includes(q);
      const matchItem = l.items.some((i) => i.name.toLowerCase().includes(q));
      return matchList || matchItem;
    });
  }, [lists, searchQuery]);

  const handleStartShopping = (listId: string) => {
    setActiveListId(listId);
    navigate('shopping');
  };

  return (
    <AppShell showBottomNav>
      {/* Header */}
      <header className="sticky top-12 md:top-16 z-20 bg-light-surface/95 backdrop-blur-sm px-page-margin md:px-6 pt-gutter-md md:pt-gutter-xl pb-gutter-md border-b border-light-outline-variant/40 flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-md">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Listas
          </h1>
          <button
            type="button"
            onClick={startNewList}
            className="md:hidden inline-flex items-center justify-center gap-gutter-xs bg-light-primary text-light-on-primary px-gutter-lg py-gutter-sm min-h-[44px] rounded-full shadow-sm hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
          >
            <AppIcon name="add" size={18} />
            <span className="font-label text-label-lg">Nova lista</span>
          </button>
        </div>

        {/* Search Input */}
        <label className="flex flex-col">
          <div className="relative flex items-center">
            <span className="absolute left-gutter-lg pointer-events-none text-light-on-surface-variant flex items-center">
              <AppIcon name="search" size={20} />
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar lista ou produto..."
              className="w-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant pl-11 pr-gutter-lg py-gutter-md font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </div>
        </label>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-page-margin md:px-6 pt-gutter-xl pb-28 md:pb-12 flex flex-col gap-gutter-2xl">
        <section aria-labelledby="lists-heading" className="flex flex-col gap-gutter-lg">
          <div className="flex items-center justify-between gap-gutter-md">
            <h2
              id="lists-heading"
              className="font-headline text-headline-md text-light-on-surface text-balance"
            >
              Minhas listas (<span className="tabular-nums">{filteredLists.length}</span>)
            </h2>
            <span className="font-label text-label-md text-light-on-surface-variant">
              Toque para editar itens
            </span>
          </div>

          {filteredLists.length === 0 ? (
            <div className="bg-light-surface-container-lowest rounded-xl p-gutter-2xl text-center shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col items-center gap-gutter-md">
              <span className="w-12 h-12 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center">
                <AppIcon name="checklist" size={24} />
              </span>
              <div className="flex flex-col gap-gutter-xs">
                <p className="font-headline text-title-md text-light-on-surface">
                  Nenhuma lista encontrada
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {searchQuery
                    ? 'Tente outro termo de busca ou crie uma nova lista.'
                    : 'Crie sua primeira lista de compras para começar.'}
                </p>
              </div>
              <button
                type="button"
                onClick={startNewList}
                className="inline-flex items-center gap-gutter-xs bg-light-primary text-light-on-primary px-gutter-xl py-gutter-sm min-h-[44px] rounded-full font-label text-label-lg hover:bg-light-primary-container transition-colors cursor-pointer"
              >
                <AppIcon name="add" size={18} />
                <span>Criar lista</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg">
              {filteredLists.map((list) => (
                <article
                  key={list.id}
                  className="bg-light-surface-container-lowest text-light-on-surface rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col justify-between gap-gutter-md"
                >
                  <header className="flex items-start justify-between gap-gutter-md">
                    <div className="min-w-0">
                      <h3 className="font-headline text-title-lg text-light-on-surface truncate">
                        {list.name}
                      </h3>
                      <p className="font-body text-body-md text-light-on-surface-variant truncate">
                        {list.store} · {list.updated}
                      </p>
                    </div>
                    <span className="inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-light-surface-variant text-light-primary shrink-0">
                      <span className="font-mono text-mono-sm tabular-nums whitespace-nowrap">
                        {list.items.length} {list.items.length === 1 ? 'item' : 'itens'}
                      </span>
                    </span>
                  </header>

                  {list.budget && list.budget > 0 && (() => {
                    const spent = list.items
                      .filter((i) => i.checked)
                      .reduce((acc, i) => acc + i.qty * i.price, 0);
                    const remaining = list.budget - spent;
                    const ratio = Math.min(100, Math.round((spent / list.budget) * 100));
                    const isOver = remaining < 0;
                    const isNear = !isOver && ratio >= 85;
                    return (
                      <div className="rounded-lg bg-light-surface-container-low px-gutter-md py-gutter-sm flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-gutter-sm text-label-sm">
                          <span className="font-label text-light-on-surface-variant">
                            Meta: <span className="font-mono text-light-on-surface tabular-nums">{formatBRL(list.budget)}</span>
                          </span>
                          <span
                            className={`font-mono tabular-nums font-semibold ${
                              isOver
                                ? 'text-light-error'
                                : isNear
                                  ? 'text-warning'
                                  : 'text-light-primary'
                            }`}
                          >
                            {isOver
                              ? `Excedido ${formatBRL(Math.abs(remaining))}`
                              : `Disp. ${formatBRL(remaining)}`}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-light-surface-container-high overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-surface-enter ${
                              isOver
                                ? 'bg-light-error'
                                : isNear
                                  ? 'bg-warning'
                                  : 'bg-light-primary'
                            }`}
                            style={{ width: `${ratio}%` }}
                          />
                        </div>
                      </div>
                    );
                  })()}

                  <footer className="flex items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant/40">
                    <button
                      type="button"
                      onClick={() => startEditList(list)}
                      className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm min-h-[40px] rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <AppIcon name="edit" size={16} />
                      <span className="font-label text-label-md">Editar lista</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStartShopping(list.id)}
                      className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm min-h-[40px] rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <AppIcon name="shopping_cart" size={16} />
                      <span className="font-label text-label-md">Ir às compras</span>
                    </button>
                  </footer>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </AppShell>
  );
};
