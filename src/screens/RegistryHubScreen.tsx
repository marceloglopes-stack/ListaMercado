import React from 'react';
import { AppIcon } from '../components/AppIcon';
import { AppShell } from '../components/AppShell';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { useApp } from '../context/AppContext';
import type { ScreenRoute } from '../types';

export const RegistryHubScreen: React.FC = () => {
  const { products, categories, units, payments, purchases, lists, storageKB, navigate } =
    useApp();

  const cards: Array<{
    route: ScreenRoute;
    title: string;
    subtitle: string;
    icon: string;
    badge: string;
  }> = [
    {
      route: 'products',
      title: 'Produtos',
      subtitle: 'Catálogo com categoria e unidade padrão',
      icon: 'inventory_2',
      badge: String(products.length),
    },
    {
      route: 'categories',
      title: 'Categorias',
      subtitle: 'Mercearia, Hortifruti, Açougue e mais',
      icon: 'category',
      badge: String(categories.length),
    },
    {
      route: 'units',
      title: 'Unidades de medida',
      subtitle: 'Quilo, unidade, pacote, litro e dúzia',
      icon: 'straighten',
      badge: String(units.length),
    },
    {
      route: 'payments',
      title: 'Formas de pagamento',
      subtitle: 'Cartões, Vale-Alimentação, Pix e dinheiro',
      icon: 'credit_card',
      badge: String(payments.length),
    },
    {
      route: 'backup',
      title: 'Backup e Restauração',
      subtitle: import.meta.env.DEV
        ? `Exportar, restaurar, limpar base ou baixar off-line · SQLite (${storageKB} KB)`
        : `Exportar, restaurar ou limpar a base · SQLite (${storageKB} KB)`,
      icon: 'backup',
      badge: `${lists.length + purchases.length + products.length} reg.`,
    },
  ];

  return (
    <AppShell showBottomNav>
      {/* Header */}
      <header className="sticky top-12 md:top-16 z-20 bg-light-surface/95 backdrop-blur-sm px-page-margin md:px-6 pt-gutter-md md:pt-gutter-xl pb-gutter-md border-b border-light-outline-variant/40 flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Cadastros
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant text-balance">
          Organize produtos, categorias, unidades, pagamentos e backups
        </p>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-page-margin md:px-6 pt-gutter-xl pb-28 md:pb-12 flex flex-col gap-gutter-lg">
        <PWAInstallButton variant="card" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
          {cards.map((card) => (
            <button
              key={card.route}
              type="button"
              onClick={() => navigate(card.route)}
              className={`w-full bg-light-surface-container-lowest text-light-on-surface rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] hover:bg-light-surface-container-low transition-colors duration-state-change flex items-center justify-between gap-gutter-md text-left cursor-pointer ${
                card.route === 'backup' ? 'md:col-span-2' : ''
              }`}
            >
              <div className="flex items-center gap-gutter-lg min-w-0">
                <span className="w-12 h-12 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0">
                  <AppIcon name={card.icon} size={24} />
                </span>
                <div className="min-w-0">
                  <h2 className="font-headline text-title-lg text-light-on-surface">
                    {card.title}
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant text-balance">
                    {card.subtitle}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-gutter-xs shrink-0">
                <span className="font-mono text-mono-md text-light-primary tabular-nums whitespace-nowrap">
                  {card.badge}
                </span>
                <AppIcon name="chevron_right" size={20} className="text-light-on-surface-variant" />
              </div>
            </button>
          ))}
        </div>
      </main>
    </AppShell>
  );
};
