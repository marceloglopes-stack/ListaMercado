import React from 'react';
import { AppIcon } from '../../components/AppIcon';
import type { BackupSectionKey } from '../../types';
import { SECTION_META, toggleWithDependencies } from './constants';

interface ExportBackupViewProps {
  exportSections: BackupSectionKey[];
  effectiveExportSections: BackupSectionKey[];
  liveCounts: Record<BackupSectionKey, number>;
  exportBusy: boolean;
  onChangeSections: React.Dispatch<React.SetStateAction<BackupSectionKey[]>>;
  onExportJSON: () => void;
  onExportSQLite: () => void;
}

export const ExportBackupView: React.FC<ExportBackupViewProps> = ({
  exportSections,
  effectiveExportSections,
  liveCounts,
  exportBusy,
  onChangeSections,
  onExportJSON,
  onExportSQLite,
}) => (
  <>
    <section className="flex flex-col gap-gutter-md">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div>
          <h2 className="font-headline text-title-lg text-light-on-surface">
            Selecione os dados para exportar
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Escolha apenas os conjuntos desejados; vínculos obrigatórios são incluídos automaticamente.
          </p>
        </div>
        <div className="flex items-center gap-gutter-xs">
          <button
            type="button"
            onClick={() => onChangeSections(SECTION_META.map((m) => m.key))}
            className="px-gutter-md py-gutter-xs min-h-[36px] rounded-full bg-light-surface-container-low text-light-primary font-label text-label-md hover:bg-light-surface-variant transition-colors cursor-pointer"
          >
            Selecionar tudo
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
          const checked = effectiveExportSections.includes(meta.key);
          const count = liveCounts[meta.key];
          return (
            <label
              key={meta.key}
              className={`bg-light-surface-container-lowest rounded-xl p-gutter-lg flex items-center justify-between gap-gutter-md cursor-pointer transition-colors ${
                checked
                  ? 'border-2 border-light-primary shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)]'
                  : 'border border-light-outline-variant hover:bg-light-surface-container-low'
              }`}
            >
              <div className="flex items-center gap-gutter-md min-w-0">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    onChangeSections((prev) => toggleWithDependencies(prev, meta.key))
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
                    {meta.description}
                  </div>
                </div>
              </div>
              <span className="font-mono text-mono-md text-light-primary tabular-nums shrink-0">
                {count}
              </span>
            </label>
          );
        })}
      </div>
    </section>

    <section className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-gutter-md">
      <div className="min-w-0">
        <h3 className="font-headline text-title-md text-light-on-surface">
          Formato do arquivo de backup
        </h3>
        <p className="font-body text-body-md text-light-on-surface-variant">
          <span className="tabular-nums font-semibold">{effectiveExportSections.length}</span>{' '}
          {effectiveExportSections.length === 1 ? 'grupo selecionado' : 'grupos selecionados'}
        </p>
      </div>
      <div className="flex flex-col sm:flex-row gap-gutter-sm">
        <button
          type="button"
          onClick={onExportJSON}
          disabled={exportSections.length === 0}
          className="min-h-[48px] inline-flex items-center justify-center gap-gutter-xs px-gutter-xl py-gutter-sm rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
        >
          <AppIcon name="data_object" size={18} />
          <span>Baixar JSON</span>
        </button>
        <button
          type="button"
          onClick={onExportSQLite}
          disabled={exportSections.length === 0 || exportBusy}
          className="min-h-[48px] inline-flex items-center justify-center gap-gutter-xs px-gutter-xl py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-lg shadow-sm hover:bg-light-primary-container disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
        >
          <AppIcon name="download" size={18} />
          <span>{exportBusy ? 'Gerando...' : 'Baixar SQLite (.sqlite)'}</span>
        </button>
      </div>
    </section>
  </>
);
