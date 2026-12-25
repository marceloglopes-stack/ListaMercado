import React from 'react';
import type { AutoBackupSnapshot } from '../types';
import { formatSnapshotDateTime } from '../utils/autoBackup';
import { AppIcon } from './AppIcon';

export const DatabaseLoadingScreen: React.FC = () => (
  <div className="min-h-screen bg-light-surface text-light-on-surface flex items-center justify-center p-6">
    <div className="flex flex-col items-center gap-3 text-center">
      <span className="w-12 h-12 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center animate-pulse">
        <AppIcon name="shopping_basket" size={24} />
      </span>
      <p className="font-label text-label-lg text-light-on-surface-variant">
        Carregando base SQLite...
      </p>
    </div>
  </div>
);

interface DatabaseRecoveryScreenProps {
  errorMessage: string;
  hasLoadError: boolean;
  latestSnapshot?: AutoBackupSnapshot;
  recoveryBusy: boolean;
  confirmCleanReset: boolean;
  onDownloadRaw: () => void;
  onRecoverFromSnapshot: (snapshot: AutoBackupSnapshot) => void;
  onRequestCleanReset: () => void;
  onCancelCleanReset: () => void;
  onConfirmCleanReset: () => void;
}

export const DatabaseRecoveryScreen: React.FC<DatabaseRecoveryScreenProps> = ({
  errorMessage,
  hasLoadError,
  latestSnapshot,
  recoveryBusy,
  confirmCleanReset,
  onDownloadRaw,
  onRecoverFromSnapshot,
  onRequestCleanReset,
  onCancelCleanReset,
  onConfirmCleanReset,
}) => (
  <div className="min-h-screen bg-light-surface text-light-on-surface flex items-center justify-center p-6">
    <div className="max-w-md w-full bg-light-surface-container-lowest rounded-xl p-6 shadow-sm border border-light-outline-variant/50 flex flex-col gap-4">
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="w-12 h-12 rounded-full bg-light-error-container text-light-error flex items-center justify-center">
          <AppIcon name="warning" size={26} />
        </span>
        <h1 className="font-headline text-headline-md">Erro ao abrir banco local</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">{errorMessage}</p>
      </div>

      {hasLoadError && (
        <div className="flex flex-col gap-2.5 pt-2 border-t border-light-outline-variant/40">
          <button
            type="button"
            onClick={onDownloadRaw}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container cursor-pointer"
          >
            <AppIcon name="download" size={18} />
            <span>Baixar arquivo salvo (.sqlite)</span>
          </button>

          {latestSnapshot && (
            <button
              type="button"
              disabled={recoveryBusy}
              onClick={() => onRecoverFromSnapshot(latestSnapshot)}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container disabled:opacity-50 cursor-pointer px-4"
            >
              <AppIcon name="restore" size={18} />
              <span>
                Restaurar backup de {formatSnapshotDateTime(latestSnapshot.createdAt)}
              </span>
            </button>
          )}

          {!confirmCleanReset ? (
            <button
              type="button"
              onClick={onRequestCleanReset}
              className="w-full min-h-[40px] rounded-full text-light-error font-label text-label-md hover:bg-light-error-container/30 cursor-pointer"
            >
              Iniciar com base limpa
            </button>
          ) : (
            <div className="rounded-lg bg-light-error-container/40 p-3 flex flex-col gap-2 text-center">
              <p className="font-body text-label-md text-light-on-surface">
                Tem certeza? Baixe o arquivo salvo antes de substituir a base local.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onCancelCleanReset}
                  className="flex-1 min-h-[38px] rounded-full bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-md cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={recoveryBusy}
                  onClick={onConfirmCleanReset}
                  className="flex-1 min-h-[38px] rounded-full bg-light-error text-light-on-error font-label text-label-md cursor-pointer"
                >
                  Confirmar
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  </div>
);
