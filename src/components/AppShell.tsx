import React from 'react';
import { AppIcon } from './AppIcon';
import { AppLogo } from './AppLogo';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';
import { useApp } from '../context/AppContext';
import type { ScreenRoute } from '../types';

interface AppShellProps {
  children: React.ReactNode;
  showBottomNav?: boolean;
}

const NAV_ITEMS: Array<{
  route: ScreenRoute;
  label: string;
  icon: string;
  activeFor: ScreenRoute[];
}> = [
  {
    route: 'lists',
    label: 'Listas',
    icon: 'checklist',
    activeFor: ['lists', 'new-list', 'shopping', 'checkout'],
  },
  {
    route: 'history',
    label: 'Histórico',
    icon: 'history',
    activeFor: ['history'],
  },
  {
    route: 'cadastros',
    label: 'Cadastros',
    icon: 'tune',
    activeFor: [
      'cadastros',
      'products',
      'new-product',
      'categories',
      'new-category',
      'units',
      'new-unit',
      'payments',
      'new-payment',
    ],
  },
  {
    route: 'backup',
    label: 'Segurança',
    icon: 'shield',
    activeFor: ['backup'],
  },
];

export const AppShell: React.FC<AppShellProps> = ({ children, showBottomNav = false }) => {
  const { route, navigate, startNewList } = useApp();

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface flex flex-col">
      {/* Desktop 3-Zone Top Bar (hidden on mobile to preserve Stitch mobile shell) */}
      <header className="hidden md:block sticky top-0 z-30 bg-light-surface/95 backdrop-blur-md border-b border-light-outline-variant/40">
        <div className="max-w-5xl mx-auto px-4 lg:px-6 h-16 flex items-center justify-between gap-3 lg:gap-6">
          <div className="flex items-center gap-2 lg:gap-3 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => navigate('lists')}
              className="inline-flex items-center gap-2.5 font-headline text-title-lg font-bold tracking-tight text-light-primary whitespace-nowrap shrink-0 cursor-pointer"
            >
              <AppLogo size={32} />
              <span>Mercado em Dia</span>
            </button>
            <OfflineIndicator />
          </div>

          <nav aria-label="Navegação principal desktop" className="flex items-center gap-3 lg:gap-6">
            {NAV_ITEMS.map((item) => {
              const isActive = item.activeFor.includes(route);
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => navigate(item.route)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 py-1.5 text-label-lg whitespace-nowrap shrink-0 border-b-2 transition-colors duration-state-change cursor-pointer ${
                    isActive
                      ? 'text-light-primary border-light-primary font-semibold'
                      : 'text-light-on-surface-variant border-transparent hover:text-light-on-surface'
                  }`}
                >
                  <AppIcon name={item.icon} size={18} filled={isActive} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="compact" />
            <button
              type="button"
              onClick={() => (route === 'shopping' ? navigate('checkout') : startNewList())}
              className="inline-flex items-center gap-1.5 bg-light-primary text-light-on-primary px-4 py-2 rounded-full font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
            >
              <AppIcon name={route === 'shopping' ? 'check' : 'add'} size={18} />
              <span>{route === 'shopping' ? 'Finalizar compra' : 'Nova lista'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Centered Container (390px mobile-faithful, expanding cleanly to max-w-5xl on desktop) */}
      <div className="w-full max-w-[430px] md:max-w-5xl mx-auto flex-1 flex flex-col relative bg-light-surface">
        {/* Mobile Brand Bar (matches desktop top bar across all screens) */}
        <div className="md:hidden sticky top-0 z-30 h-12 px-4 bg-light-surface/95 backdrop-blur-md border-b border-light-outline-variant/30 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate('lists')}
            className="inline-flex items-center gap-2 font-headline text-title-md font-bold tracking-tight text-light-primary whitespace-nowrap shrink-0 cursor-pointer"
          >
            <AppLogo size={26} />
            <span>Mercado em Dia</span>
          </button>
          <div className="flex items-center gap-1.5 min-w-0 shrink-0">
            <OfflineIndicator />
            <PWAInstallButton variant="compact" />
          </div>
        </div>
        {children}
      </div>

      {/* Mobile Bottom App Navigation (Matching Stitch Destination Shell) */}
      {showBottomNav && (
        <nav
          aria-label="Navegação principal"
          className="md:hidden fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-30 bg-light-surface-container-lowest border-t border-light-outline-variant/40 px-gutter-md py-gutter-sm shadow-[0_-6px_24px_-6px_rgba(27,28,26,0.08)]"
        >
          <div className="grid grid-cols-4 gap-gutter-xs">
            {NAV_ITEMS.map((item) => {
              const isActive = item.activeFor.includes(route);
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => navigate(item.route)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center gap-gutter-xs py-gutter-xs min-h-[44px] rounded-lg transition-colors duration-state-change cursor-pointer ${
                    isActive
                      ? 'bg-light-surface-variant text-light-primary'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  <AppIcon name={item.icon} size={22} filled={isActive} />
                  <span className="font-label text-label-md whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};
