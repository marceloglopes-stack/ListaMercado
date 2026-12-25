import React, { useEffect, useRef, useState } from 'react';
import { AppIcon } from './AppIcon';
import { AppLogo } from './AppLogo';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';
import { APP_VERSION } from '../config/appInfo';
import { useApp } from '../context/AppContext';
import { useTheme, type ThemePreference } from '../context/ThemeContext';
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

const THEME_OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  icon: string;
}> = [
  { value: 'light', label: 'Claro', icon: 'sun' },
  { value: 'dark', label: 'Escuro', icon: 'moon' },
  { value: 'system', label: 'Sistema', icon: 'monitor' },
];

export const AppShell: React.FC<AppShellProps> = ({ children, showBottomNav = false }) => {
  const { route, navigate, startNewList, persistError, dismissPersistError } = useApp();
  const { themePreference, setThemePreference } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const desktopMenuRef = useRef<HTMLDivElement | null>(null);
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      const inDesktop = desktopMenuRef.current?.contains(target);
      const inMobile = mobileMenuRef.current?.contains(target);
      if (!inDesktop && !inMobile) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  const renderHeaderMenuPanel = () => (
    <div
      role="dialog"
      aria-label="Aparência e sobre o aplicativo"
      className="absolute right-0 top-full mt-2 w-64 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.22)] p-gutter-md flex flex-col gap-gutter-md z-50"
    >
      {/* Theme Selector */}
      <div className="flex flex-col gap-gutter-xs">
        <span className="font-label text-label-sm text-light-on-surface-variant px-0.5">
          Tema do aplicativo
        </span>
        <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-light-surface-container-low">
          {THEME_OPTIONS.map((opt) => {
            const active = themePreference === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => setThemePreference(opt.value)}
                className={`min-h-[36px] px-1.5 py-1 rounded-md flex flex-col items-center justify-center gap-0.5 font-label text-label-sm transition-colors cursor-pointer ${
                  active
                    ? 'bg-light-primary text-light-on-primary shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container'
                }`}
              >
                <AppIcon name={opt.icon} size={15} />
                <span className="leading-none">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="h-px bg-light-outline-variant/40" />

      {/* About Button */}
      <button
        type="button"
        onClick={() => {
          setMenuOpen(false);
          navigate('about');
        }}
        className={`w-full rounded-lg px-gutter-sm py-gutter-sm flex items-center justify-between gap-gutter-sm text-left transition-colors cursor-pointer ${
          route === 'about'
            ? 'bg-light-surface-variant text-light-primary'
            : 'hover:bg-light-surface-container-low text-light-on-surface'
        }`}
      >
        <div className="flex items-center gap-gutter-sm min-w-0">
          <span className="w-8 h-8 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0">
            <AppIcon name="info" size={16} />
          </span>
          <div className="min-w-0">
            <div className="font-label text-label-lg text-light-on-surface leading-tight">
              Sobre o app
            </div>
            <div className="font-mono text-label-sm text-light-on-surface-variant tabular-nums">
              v{APP_VERSION}
            </div>
          </div>
        </div>
        <AppIcon name="chevron_right" size={16} className="text-light-on-surface-variant shrink-0" />
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface flex flex-col">
      {/* Desktop 3-Zone Top Bar */}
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
            <div ref={desktopMenuRef} className="relative">
              <button
                type="button"
                aria-label="Tema e sobre o app"
                aria-expanded={menuOpen}
                aria-haspopup="dialog"
                onClick={() => setMenuOpen((prev) => !prev)}
                className={`inline-flex items-center justify-center w-9 h-9 rounded-full border transition-colors cursor-pointer ${
                  menuOpen || route === 'about'
                    ? 'bg-light-surface-variant border-light-primary/30 text-light-primary'
                    : 'bg-light-surface-container-low border-light-outline-variant/50 text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-container'
                }`}
              >
                <AppIcon name="settings" size={18} />
              </button>
              {menuOpen && renderHeaderMenuPanel()}
            </div>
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

      {/* Main Centered Container */}
      <div className="w-full max-w-[430px] md:max-w-5xl mx-auto flex-1 flex flex-col relative bg-light-surface">
        {/* Mobile Brand Bar */}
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
            <div ref={mobileMenuRef} className="relative">
              <button
                type="button"
                aria-label="Tema e sobre o app"
                aria-expanded={menuOpen}
                aria-haspopup="dialog"
                onClick={() => setMenuOpen((prev) => !prev)}
                className={`inline-flex items-center justify-center w-8 h-8 rounded-full border transition-colors cursor-pointer ${
                  menuOpen || route === 'about'
                    ? 'bg-light-surface-variant border-light-primary/30 text-light-primary'
                    : 'bg-light-surface-container-low border-light-outline-variant/50 text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-container'
                }`}
              >
                <AppIcon name="settings" size={16} />
              </button>
              {menuOpen && renderHeaderMenuPanel()}
            </div>
          </div>
        </div>
        {persistError && (
          <div
            role="alert"
            className="mx-page-margin md:mx-6 mt-gutter-md rounded-xl bg-light-error-container text-light-on-error-container px-gutter-lg py-gutter-md flex items-start gap-gutter-sm border border-light-error/30"
          >
            <AppIcon name="warning" size={18} className="mt-0.5 shrink-0" />
            <div className="min-w-0 flex-1 font-body text-label-md font-normal">
              <p>{persistError}</p>
              <button
                type="button"
                onClick={() => navigate('backup')}
                className="mt-1 underline font-label text-label-md cursor-pointer"
              >
                Abrir Segurança para baixar backup
              </button>
            </div>
            <button
              type="button"
              aria-label="Fechar aviso de armazenamento"
              onClick={dismissPersistError}
              className="w-7 h-7 rounded-full hover:bg-light-on-error-container/10 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <AppIcon name="close" size={16} />
            </button>
          </div>
        )}
        {children}
      </div>

      {/* Mobile Bottom App Navigation */}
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
