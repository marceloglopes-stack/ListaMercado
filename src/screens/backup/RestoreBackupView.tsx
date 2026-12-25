import React, { useRef } from 'react';
import { AppIcon } from '../../components/AppIcon';
import type { BackupPayload, BackupSectionKey } from '../../types';
import { SECTION_META, toggleWithDependencies } from './constants';

export interface LoadedBackupFileInfo {
  filename: string;
  format: 'json' | 'sqlite';
  payload: BackupPayload;
}

interface RestoreBackupViewProps {
  loadedFileInfo: LoadedBackupFileInfo | null;
  restoreSections: BackupSectionKey[];
  restoreMode: 'merge' | 'replace';
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onChangeSections: React.Dispatch<React.SetStateAction<BackupSectionKey[]>>;
  onChangeMode: (mode: 'merge' | 'replace') => void;
  onRestore: () => void;
}

export const RestoreBackupView: React.FC<RestoreBackupViewProps> = ({
  loadedFileInfo,
  restoreSections,
  restoreMode,
  onFileChange,
  onChangeSections,
  onChangeMode,
  onRestore,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <>
      <section className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h2 className="font-headline text-title-lg text-light-on-surface">
            1. Escolha o arquivo de backup
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Aceita backups exportados pelo Mercado em Dia nos formatos{' '}
            <span className="font-mono">.json</span> ou <span className="font-mono">.sqlite</span>.
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.sqlite,.db"
          onChange={onFileChange}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full min-h-[104px] rounded-xl border-2 border-dashed border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container transition-colors p-gutter-lg flex flex-col items-center justify-center gap-gutter-xs cursor-pointer text-center"
        >
          <AppIcon name="upload_file" size={28} className="text-light-primary" />
          <span className="font-label text-label-lg text-light-on-surface">
            {loadedFileInfo
              ? `Arquivo carregado: ${loadedFileInfo.filename}`
              : 'Selecionar arquivo (.json ou .sqlite)'}
          </span>
          <span className="font-body text-body-md text-light-on-surface-variant">
            {loadedFileInfo
              ? `Formato ${loadedFileInfo.format.toUpperCase()} · ${loadedFileInfo.payload.sections.length} grupos disponíveis`
              : 'Toque para escolher o arquivo do seu dispositivo'}
          </span>
        </button>
      </section>

      {loadedFileInfo && (
        <>
          <section className="flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div>
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  2. Selecione os dados para restaurar
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Marque apenas o que deseja importar deste arquivo.
                </p>
              </div>
              <div className="flex items-center gap-gutter-xs">
                <button
                  type="button"
                  onClick={() => onChangeSections(loadedFileInfo.payload.sections)}
                  className="px-gutter-md py-gutter-xs min-h-[36px] rounded-full bg-light-surface-container-low text-light-primary font-label text-label-md hover:bg-light-surface-variant transition-colors cursor-pointer"
                >
                  Selecionar disponíveis
                </button>
                <button
                  type="button"
                  onClick={() => onChangeSections([])}
                  className="px-gutter-md py-gutter-xs min-h-[36px] rounded-full bg-light-surface-container-low text-light-on-surface-variant font-label text-label-md hover:bg-light-surface-container transition-colors cursor-pointer"
                >
                  Limpar
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              {SECTION_META.map((meta) => {
                const available = loadedFileInfo.payload.sections.includes(meta.key);
                const count =
                  (loadedFileInfo.payload.data[meta.key] as unknown[] | undefined)?.length ?? 0;
                const checked = available && restoreSections.includes(meta.key);

                return (
                  <label
                    key={meta.key}
                    className={`rounded-xl p-gutter-lg flex items-center justify-between gap-gutter-md transition-colors ${
                      !available
                        ? 'bg-light-surface-container-low/60 border border-light-outline-variant/40 opacity-50 cursor-not-allowed'
                        : checked
                          ? 'bg-light-surface-container-lowest border-2 border-light-primary shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] cursor-pointer'
                          : 'bg-light-surface-container-lowest border border-light-outline-variant hover:bg-light-surface-container-low cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-gutter-md min-w-0">
                      <input
                        type="checkbox"
                        disabled={!available}
                        checked={checked}
                        onChange={() =>
                          onChangeSections((prev) =>
                            toggleWithDependencies(prev, meta.key, loadedFileInfo.payload.sections)
                          )
                        }
                        className="w-5 h-5 accent-light-primary rounded cursor-pointer shrink-0"
                      />
                      <span className="w-10 h-10 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0">
                        <AppIcon name={meta.icon} size={20} />
                      </span>
                      <div className="min-w-0">
                        <div className="font-body text-title-md text-light-on-surface truncate">
                          {meta.label}
                        </div>
                        <div className="font-body text-body-md text-light-on-surface-variant text-balance">
                          {available ? meta.description : 'Não incluído neste backup'}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-mono-md text-light-primary tabular-nums shrink-0">
                      {available ? count : '—'}
                    </span>
                  </label>
                );
              })}
            </div>
          </section>

          <section className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              3. Modo de restauração
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              <button
                type="button"
                onClick={() => onChangeMode('merge')}
                className={`p-gutter-lg rounded-xl text-left flex items-start gap-gutter-md transition-colors cursor-pointer ${
                  restoreMode === 'merge'
                    ? 'border-2 border-light-primary bg-light-surface-variant/30'
                    : 'border border-light-outline-variant hover:bg-light-surface-container-low'
                }`}
              >
                <AppIcon
                  name={
                    restoreMode === 'merge' ? 'radio_button_checked' : 'radio_button_unchecked'
                  }
                  size={22}
                  filled={restoreMode === 'merge'}
                  className={`mt-0.5 ${
                    restoreMode === 'merge' ? 'text-light-primary' : 'text-light-outline-variant'
                  }`}
                />
                <div>
                  <div className="font-body text-title-md text-light-on-surface">
                    Mesclar com dados atuais
                  </div>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Preserva seus registros existentes e adiciona ou atualiza os itens do backup.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onChangeMode('replace')}
                className={`p-gutter-lg rounded-xl text-left flex items-start gap-gutter-md transition-colors cursor-pointer ${
                  restoreMode === 'replace'
                    ? 'border-2 border-light-secondary bg-light-secondary-container/15'
                    : 'border border-light-outline-variant hover:bg-light-surface-container-low'
                }`}
              >
                <AppIcon
                  name={
                    restoreMode === 'replace' ? 'radio_button_checked' : 'radio_button_unchecked'
                  }
                  size={22}
                  filled={restoreMode === 'replace'}
                  className={`mt-0.5 ${
                    restoreMode === 'replace'
                      ? 'text-light-secondary'
                      : 'text-light-outline-variant'
                  }`}
                />
                <div>
                  <div className="font-body text-title-md text-light-on-surface">
                    Substituir grupos selecionados
                  </div>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Substitui apenas os conjuntos marcados acima; os demais grupos permanecem intactos.
                  </p>
                </div>
              </button>
            </div>

            <div className="flex justify-end pt-gutter-sm">
              <button
                type="button"
                onClick={onRestore}
                disabled={restoreSections.length === 0}
                className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-gutter-xs bg-light-primary text-light-on-primary px-gutter-2xl py-gutter-md rounded-full font-label text-label-lg shadow-sm hover:bg-light-primary-container disabled:opacity-40 transition-colors cursor-pointer"
              >
                <AppIcon name="restore" size={20} />
                <span>Restaurar selecionados</span>
              </button>
            </div>
          </section>
        </>
      )}
    </>
  );
};
