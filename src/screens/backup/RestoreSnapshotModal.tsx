import React from 'react';
import { AppIcon } from '../../components/AppIcon';
import { ModalBase } from '../../components/ModalBase';
import type { AutoBackupSnapshot } from '../../types';
import { formatSnapshotDateTime } from '../../utils/autoBackup';

interface RestoreSnapshotModalProps {
  snapshot: AutoBackupSnapshot | null;
  mode: 'replace' | 'merge';
  onChangeMode: (mode: 'replace' | 'merge') => void;
  onClose: () => void;
  onConfirm: () => void;
}

export const RestoreSnapshotModal: React.FC<RestoreSnapshotModalProps> = ({
  snapshot,
  mode,
  onChangeMode,
  onClose,
  onConfirm,
}) => (
  <ModalBase
    open={Boolean(snapshot)}
    onClose={onClose}
    variant="sheet"
    ariaLabelledBy="restore-snap-title"
    panelClassName="w-full max-w-[430px] md:max-w-md bg-light-surface-container-lowest rounded-t-xl md:rounded-xl p-gutter-xl shadow-[0_-8px_32px_rgba(27,28,26,0.14)] flex flex-col gap-gutter-lg"
  >
    {snapshot && (
      <>
        <div className="flex items-start justify-between gap-gutter-md">
          <div className="min-w-0">
            <h3
              id="restore-snap-title"
              className="font-headline text-headline-md text-light-on-surface"
            >
              Restaurar cópia automática
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {formatSnapshotDateTime(snapshot.createdAt)} · v{snapshot.appVersion} ·{' '}
              {snapshot.totalRecords} registros
            </p>
          </div>
          <button
            type="button"
            aria-label="Fechar"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface cursor-pointer shrink-0"
          >
            <AppIcon name="close" size={18} />
          </button>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <button
            type="button"
            onClick={() => onChangeMode('replace')}
            className={`p-gutter-md rounded-xl text-left flex items-start gap-gutter-sm cursor-pointer ${
              mode === 'replace'
                ? 'border-2 border-light-primary bg-light-surface-variant/30'
                : 'border border-light-outline-variant hover:bg-light-surface-container-low'
            }`}
          >
            <AppIcon
              name={mode === 'replace' ? 'radio_button_checked' : 'radio_button_unchecked'}
              size={20}
              filled={mode === 'replace'}
              className={`mt-0.5 ${
                mode === 'replace' ? 'text-light-primary' : 'text-light-outline-variant'
              }`}
            />
            <div>
              <div className="font-body text-title-md text-light-on-surface">
                Substituir base atual
              </div>
              <p className="font-body text-label-md font-normal text-light-on-surface-variant">
                Volta exatamente ao estado dessa cópia (uma cópia de segurança do estado atual será salva antes).
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onChangeMode('merge')}
            className={`p-gutter-md rounded-xl text-left flex items-start gap-gutter-sm cursor-pointer ${
              mode === 'merge'
                ? 'border-2 border-light-primary bg-light-surface-variant/30'
                : 'border border-light-outline-variant hover:bg-light-surface-container-low'
            }`}
          >
            <AppIcon
              name={mode === 'merge' ? 'radio_button_checked' : 'radio_button_unchecked'}
              size={20}
              filled={mode === 'merge'}
              className={`mt-0.5 ${
                mode === 'merge' ? 'text-light-primary' : 'text-light-outline-variant'
              }`}
            />
            <div>
              <div className="font-body text-title-md text-light-on-surface">
                Mesclar com dados atuais
              </div>
              <p className="font-body text-label-md font-normal text-light-on-surface-variant">
                Mantém seus registros atuais e adiciona os itens que estavam nessa cópia.
              </p>
            </div>
          </button>
        </div>

        <div className="flex gap-gutter-sm">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[46px] rounded-full bg-light-surface-container-low text-light-on-surface font-label text-label-md cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md shadow-sm hover:bg-light-primary-container cursor-pointer"
          >
            <AppIcon name="restore" size={16} />
            <span>Confirmar</span>
          </button>
        </div>
      </>
    )}
  </ModalBase>
);
