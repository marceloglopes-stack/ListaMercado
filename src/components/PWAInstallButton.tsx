import React, { useState } from 'react';
import { AppIcon } from './AppIcon';
import { AppLogo } from './AppLogo';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, isFileProtocol, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Never show when already running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  // Render when native prompt is ready, on iOS Safari, or inside the standalone HTML file
  if (!isInstallable && !isIOS && !isFileProtocol) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else {
      setShowGuide(true);
    }
  };

  const descriptionText = isInstallable
    ? 'Adicione o aplicativo à tela inicial para abrir mais rápido e usar mesmo sem internet.'
    : isIOS
      ? 'No iPhone ou iPad, adicione à Tela de Início pelo Safari para usar como aplicativo.'
      : 'Você pode fixar este arquivo na tela inicial do celular ou abrir pelo endereço web HTTPS para instalação em um toque.';

  const iconName = isInstallable ? 'download' : isIOS ? 'share' : 'smartphone';

  return (
    <>
      {variant === 'card' ? (
        <section className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-gutter-md border border-light-primary/20">
          <div className="flex items-start gap-gutter-md min-w-0">
            <AppLogo size={44} className="shrink-0" />
            <div className="min-w-0">
              <h2 className="font-headline text-title-md text-light-on-surface">
                Instalar o Mercado em Dia
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant text-balance">
                {descriptionText}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClick}
            className="min-h-[44px] inline-flex items-center justify-center gap-gutter-xs px-gutter-xl py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-lg shadow-sm hover:bg-light-primary-container transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <AppIcon name={iconName} size={18} />
            <span>{isInstallable ? 'Instalar app' : 'Como instalar'}</span>
          </button>
        </section>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          aria-label={isInstallable ? 'Instalar aplicativo' : 'Como instalar o aplicativo'}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[32px] rounded-full bg-light-surface-variant text-light-primary hover:bg-light-primary hover:text-light-on-primary font-label text-label-md transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
        >
          <AppIcon name={iconName} size={15} />
          <span>Instalar</span>
        </button>
      )}

      {showGuide && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
          className="fixed inset-0 z-50 bg-light-on-surface/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-guide-title"
            className="w-full max-w-sm bg-light-surface-container-lowest rounded-2xl p-gutter-xl shadow-[0_12px_40px_rgba(27,28,26,0.2)] flex flex-col gap-gutter-lg"
          >
            <div className="flex items-start justify-between gap-gutter-md">
              <div className="flex items-center gap-gutter-sm min-w-0">
                <AppLogo size={40} />
                <div className="min-w-0">
                  <h3
                    id="install-guide-title"
                    className="font-headline text-title-lg text-light-on-surface leading-tight"
                  >
                    {isIOS ? 'Instalar no iPhone / iPad' : 'Instalar no celular ou tablet'}
                  </h3>
                  <p className="font-label text-label-md text-light-on-surface-variant">
                    Mercado em Dia
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Fechar instruções"
                onClick={() => setShowGuide(false)}
                className="w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface flex items-center justify-center shrink-0 cursor-pointer"
              >
                <AppIcon name="close" size={18} />
              </button>
            </div>

            {isIOS ? (
              <ol className="flex flex-col gap-gutter-md font-body text-body-md text-light-on-surface">
                <li className="flex items-start gap-gutter-sm">
                  <span className="w-6 h-6 rounded-full bg-light-surface-variant text-light-primary font-mono text-label-md flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Toque no botão <strong>Compartilhar</strong>{' '}
                    <AppIcon name="share" size={15} className="inline -mt-0.5 text-light-primary" />{' '}
                    na barra do Safari.
                  </span>
                </li>
                <li className="flex items-start gap-gutter-sm">
                  <span className="w-6 h-6 rounded-full bg-light-surface-variant text-light-primary font-mono text-label-md flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Role as opções e toque em <strong>Adicionar à Tela de Início</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-gutter-sm">
                  <span className="w-6 h-6 rounded-full bg-light-surface-variant text-light-primary font-mono text-label-md flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    Confirme em <strong>Adicionar</strong> no canto superior direito.
                  </span>
                </li>
              </ol>
            ) : (
              <div className="flex flex-col gap-gutter-md font-body text-body-md text-light-on-surface">
                <ol className="flex flex-col gap-gutter-md">
                  <li className="flex items-start gap-gutter-sm">
                    <span className="w-6 h-6 rounded-full bg-light-surface-variant text-light-primary font-mono text-label-md flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <span>
                      No navegador do celular ou tablet, abra o menu <strong>⋮</strong> (ou opções).
                    </span>
                  </li>
                  <li className="flex items-start gap-gutter-sm">
                    <span className="w-6 h-6 rounded-full bg-light-surface-variant text-light-primary font-mono text-label-md flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <span>
                      Toque em <strong>Adicionar à tela inicial</strong> ou{' '}
                      <strong>Instalar aplicativo</strong>.
                    </span>
                  </li>
                </ol>
                <p className="rounded-xl bg-light-surface-container-low px-gutter-md py-gutter-sm font-body text-label-md font-normal text-light-on-surface-variant">
                  Dica: para instalação automática de aplicativo (PWA) em um toque, abra o{' '}
                  <strong>Mercado em Dia</strong> pelo link publicado (HTTPS) no Chrome ou Safari.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors cursor-pointer"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
};
