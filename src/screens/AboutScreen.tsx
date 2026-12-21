import React, { useMemo } from 'react';
import { AppIcon } from '../components/AppIcon';
import { AppLogo } from '../components/AppLogo';
import { AppShell } from '../components/AppShell';
import {
  APP_BUILD_DATE,
  APP_DESCRIPTION,
  APP_NAME,
  APP_VERSION,
} from '../config/appInfo';
import { useApp } from '../context/AppContext';
import { useTheme, type ThemePreference } from '../context/ThemeContext';
import { formatISOToBR } from '../utils/format';

const THEME_OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  icon: string;
}> = [
  { value: 'light', label: 'Claro', icon: 'sun' },
  { value: 'dark', label: 'Escuro', icon: 'moon' },
  { value: 'system', label: 'Sistema', icon: 'monitor' },
];

export const AboutScreen: React.FC = () => {
  const { navigate } = useApp();
  const { themePreference, setThemePreference } = useTheme();

  const formattedBuildDate = useMemo(() => formatISOToBR(APP_BUILD_DATE), []);

  return (
    <AppShell>
      {/* Contextual Header */}
      <header className="sticky top-12 md:top-16 z-20 bg-light-surface/95 backdrop-blur-sm px-page-margin md:px-6 pt-gutter-md md:pt-gutter-xl pb-gutter-md border-b border-light-outline-variant/40">
        <div className="flex items-center gap-gutter-md min-w-0">
          <button
            type="button"
            onClick={() => navigate('lists')}
            aria-label="Voltar para listas"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors shrink-0 cursor-pointer"
          >
            <AppIcon name="arrow_back" size={20} />
          </button>
          <div className="min-w-0">
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Sobre o app
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {APP_NAME} · <span className="font-mono text-mono-sm">v{APP_VERSION}</span>
            </p>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-page-margin md:px-6 pt-gutter-xl pb-gutter-2xl flex flex-col gap-gutter-xl">
        {/* App Identity & Version Card */}
        <section className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-lg">
          <div className="flex items-center gap-gutter-lg min-w-0">
            <AppLogo size={56} className="shrink-0" />
            <div className="min-w-0">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                {APP_NAME}
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant text-balance mt-0.5">
                {APP_DESCRIPTION}
              </p>
            </div>
          </div>
          <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1 shrink-0 pt-gutter-sm sm:pt-0 border-t sm:border-t-0 border-light-outline-variant/40">
            <span className="inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-light-surface-variant text-light-primary font-mono text-mono-md font-semibold tabular-nums">
              v{APP_VERSION}
            </span>
            <span className="font-body text-label-md font-normal text-light-on-surface-variant">
              Compilação {formattedBuildDate}
            </span>
          </div>
        </section>

        {/* Theme Selector */}
        <section className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col gap-gutter-md">
          <div>
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Aparência
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Escolha entre tema claro, escuro ou seguir a configuração do sistema.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-gutter-xs">
            {THEME_OPTIONS.map((opt) => {
              const active = themePreference === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setThemePreference(opt.value)}
                  className={`min-h-[44px] px-gutter-sm py-gutter-xs rounded-xl inline-flex items-center justify-center gap-1.5 font-label text-label-md transition-colors cursor-pointer ${
                    active
                      ? 'bg-light-primary text-light-on-primary shadow-sm'
                      : 'bg-light-surface-container-low text-light-on-surface-variant border border-light-outline-variant/60 hover:bg-light-surface-container'
                  }`}
                >
                  <AppIcon name={opt.icon} size={16} />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </AppShell>
  );
};
