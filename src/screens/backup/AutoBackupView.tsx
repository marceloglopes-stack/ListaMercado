import React from 'react';
import { AppIcon } from '../../components/AppIcon';
import { APP_VERSION } from '../../config/appInfo';
import type { AutoBackupSnapshot } from '../../types';
import { formatSnapshotDateTime } from '../../utils/autoBackup';
import { REASON_META } from './constants';

interface AutoBackupViewProps {
  autoBackupEnabled: boolean;
  autoBackups: AutoBackupSnapshot[];
  autoBackupSizeKB: number;
  onToggleEnabled: (enabled: boolean) => void;
  onCreateSnapshotNow: () => void;
  onRequestRestore: (snapshot: AutoBackupSnapshot) => void;
  onDownloadSnapshot: (snapshot: AutoBackupSnapshot) => void;
  onDeleteSnapshot: (id: string) => void;
}

export const AutoBackupView: React.FC<AutoBackupViewProps> = ({
  autoBackupEnabled,
  autoBackups,
  autoBackupSizeKB,
  onToggleEnabled,
  onCreateSnapshotNow,
  onRequestRestore,
  onDownloadSnapshot,
  onDeleteSnapshot,
}) => (
  <>
    {/* Status & Toggle Card */}
    <section className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col gap-gutter-lg">
      <div className="flex items-start justify-between gap-gutter-md">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-gutter-xs">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Proteção automática
            </h2>
            <span
              className={`inline-flex items-center px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${
                autoBackupEnabled
                  ? 'bg-light-surface-variant text-light-primary'
                  : 'bg-light-surface-container-high text-light-on-surface-variant'
              }`}
            >
              {autoBackupEnabled ? 'Ativo' : 'Pausado'}
            </span>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Salva automaticamente uma cópia interna antes de atualizações de versão, antes de restaurações e após alterações nos dados (mantendo até 5 cópias recentes).
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={autoBackupEnabled}
          aria-label="Ativar ou pausar backup automático"
          onClick={() => onToggleEnabled(!autoBackupEnabled)}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
            autoBackupEnabled ? 'bg-light-primary' : 'bg-light-outline-variant'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 transform rounded-full bg-light-surface-container-lowest shadow-sm transition-transform ${
              autoBackupEnabled ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      <div className="pt-gutter-md border-t border-light-outline-variant/40 flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div className="font-body text-body-md text-light-on-surface-variant">
          {autoBackups.length > 0 ? (
            <>
              Última cópia:{' '}
              <strong className="text-light-on-surface">
                {formatSnapshotDateTime(autoBackups[0].createdAt)}
              </strong>
              {' · '}
              <span className="font-mono text-mono-sm">v{autoBackups[0].appVersion}</span>
              {autoBackupSizeKB > 0 ? (
                <>
                  {' · '}
                  <span className="font-mono text-mono-sm">{autoBackupSizeKB} KB</span>
                </>
              ) : null}
            </>
          ) : (
            <>
              Nenhuma cópia automática ainda · versão atual{' '}
              <span className="font-mono text-mono-sm">v{APP_VERSION}</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onCreateSnapshotNow}
          className="min-h-[42px] inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-label text-label-md shadow-sm hover:bg-light-primary-container transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <AppIcon name="backup" size={16} />
          <span>Salvar cópia agora</span>
        </button>
      </div>
    </section>

    {/* Snapshot History */}
    <section className="flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between gap-gutter-sm">
        <h2 className="font-headline text-title-lg text-light-on-surface">
          Cópias salvas ({autoBackups.length}/5)
        </h2>
      </div>

      {autoBackups.length === 0 ? (
        <div className="bg-light-surface-container-lowest rounded-xl p-gutter-2xl text-center shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col items-center gap-gutter-sm">
          <span className="w-12 h-12 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center">
            <AppIcon name="backup" size={24} />
          </span>
          <p className="font-headline text-title-md text-light-on-surface">
            Nenhuma cópia disponível ainda
          </p>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
            Assim que você cadastrar dados ou atualizar o aplicativo, pontos de restauração serão criados automaticamente aqui.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-sm">
          {autoBackups.map((snap) => {
            const reason = REASON_META[snap.reason];
            return (
              <article
                key={snap.id}
                className="bg-light-surface-container-lowest rounded-xl p-gutter-lg shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
              >
                <div className="min-w-0 flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-gutter-xs">
                    <span
                      className={`inline-flex items-center px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${reason.className}`}
                    >
                      {reason.label}
                    </span>
                    <span className="font-mono text-label-sm text-light-on-surface-variant tabular-nums">
                      v{snap.appVersion}
                      {snap.previousVersion ? ` (de v${snap.previousVersion})` : ''}
                    </span>
                  </div>
                  <div className="font-body text-title-md text-light-on-surface">
                    {formatSnapshotDateTime(snap.createdAt)}
                  </div>
                  <p className="font-body text-label-md font-normal text-light-on-surface-variant tabular-nums">
                    {snap.counts.lists} {snap.counts.lists === 1 ? 'lista' : 'listas'} ·{' '}
                    {snap.counts.products}{' '}
                    {snap.counts.products === 1 ? 'produto' : 'produtos'} ·{' '}
                    {snap.counts.purchases}{' '}
                    {snap.counts.purchases === 1 ? 'compra' : 'compras'} ·{' '}
                    {snap.totalRecords} reg. no total
                  </p>
                </div>

                <div className="flex items-center gap-gutter-xs shrink-0">
                  <button
                    type="button"
                    onClick={() => onRequestRestore(snap)}
                    className="min-h-[38px] inline-flex items-center gap-1 px-gutter-md py-1.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <AppIcon name="restore" size={15} />
                    <span>Restaurar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownloadSnapshot(snap)}
                    aria-label={`Baixar cópia de ${formatSnapshotDateTime(snap.createdAt)}`}
                    title="Baixar arquivo JSON"
                    className="w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-variant flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <AppIcon name="download" size={17} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSnapshot(snap.id)}
                    aria-label={`Excluir cópia de ${formatSnapshotDateTime(snap.createdAt)}`}
                    title="Excluir cópia"
                    className="w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container/40 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <AppIcon name="delete" size={17} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>

    {/* Honest Local Storage Note */}
    <section className="rounded-xl bg-light-surface-container-low border border-light-outline-variant/40 p-gutter-lg flex items-start gap-gutter-sm">
      <AppIcon name="info" size={18} className="text-light-primary mt-0.5 shrink-0" />
      <p className="font-body text-body-md text-light-on-surface-variant">
        As cópias automáticas ficam protegidas localmente neste dispositivo para facilitar a recuperação em atualizações de versão ou restaurações acidentais. Caso queira desinstalar o app ou trocar de celular, baixe uma cópia externa (.json) para guardar em local seguro.
      </p>
    </section>
  </>
);
