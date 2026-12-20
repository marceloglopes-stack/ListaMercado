import React, { useMemo, useRef, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { AppShell } from '../components/AppShell';
import { ConfirmConsistencyModal } from '../components/ConfirmConsistencyModal';
import { SuccessModal } from '../components/SuccessModal';
import { useApp } from '../context/AppContext';
import { FeiraFacilDB } from '../db/sqlite';
import type { BackupPayload, BackupSectionKey } from '../types';
import { getTodayISO } from '../utils/format';

interface SectionMeta {
  key: BackupSectionKey;
  label: string;
  description: string;
  icon: string;
  requires?: BackupSectionKey[];
}

const SECTION_META: SectionMeta[] = [
  {
    key: 'categories',
    label: 'Categorias',
    description: 'Setores do catálogo (Mercearia, Hortifruti...)',
    icon: 'category',
  },
  {
    key: 'units',
    label: 'Unidades de medida',
    description: 'Siglas e modos de contagem (un, kg, L...)',
    icon: 'straighten',
  },
  {
    key: 'payments',
    label: 'Formas de pagamento',
    description: 'Cartões, Vale-Alimentação, Pix e dinheiro',
    icon: 'credit_card',
  },
  {
    key: 'products',
    label: 'Produtos',
    description: 'Catálogo de itens (inclui Categorias e Unidades)',
    icon: 'inventory_2',
    requires: ['categories', 'units'],
  },
  {
    key: 'lists',
    label: 'Listas de compras',
    description: 'Listas e seus itens (inclui Produtos, Categorias e Unidades)',
    icon: 'checklist',
    requires: ['products', 'categories', 'units'],
  },
  {
    key: 'purchases',
    label: 'Histórico de compras',
    description: 'Registros de compras finalizadas e recibos',
    icon: 'history',
  },
];

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function toggleWithDependencies(
  current: BackupSectionKey[],
  key: BackupSectionKey,
  allowedKeys?: BackupSectionKey[]
): BackupSectionKey[] {
  const isSelected = current.includes(key);
  if (isSelected) {
    // Also uncheck anything that depends on `key`
    return current.filter((k) => {
      if (k === key) return false;
      const meta = SECTION_META.find((m) => m.key === k);
      return !(meta?.requires?.includes(key));
    });
  }

  const next = new Set<BackupSectionKey>(current);
  next.add(key);
  const meta = SECTION_META.find((m) => m.key === key);
  if (meta?.requires) {
    for (const dep of meta.requires) {
      if (!allowedKeys || allowedKeys.includes(dep)) {
        next.add(dep);
      }
    }
  }
  return Array.from(next);
}

function toggleClearWithDependencies(
  current: BackupSectionKey[],
  key: BackupSectionKey
): BackupSectionKey[] {
  const isSelectedForClear = current.includes(key);
  if (isSelectedForClear) {
    // Unchecking to KEEP `key`: also keep anything `key` requires so FKs remain intact
    const next = new Set<BackupSectionKey>(current);
    next.delete(key);
    const meta = SECTION_META.find((m) => m.key === key);
    if (meta?.requires) {
      for (const dep of meta.requires) {
        next.delete(dep);
      }
    }
    return Array.from(next);
  }

  // Checking to CLEAR `key`: also clear anything that depends on `key`
  const next = new Set<BackupSectionKey>(current);
  next.add(key);
  return FeiraFacilDB.resolveClearDependencies(Array.from(next));
}

export const BackupRestoreScreen: React.FC = () => {
  const {
    categories,
    units,
    payments,
    products,
    lists,
    purchases,
    storageKB,
    exportBackupJSON,
    exportBackupSQLite,
    parseBackupFile,
    restoreBackup,
    clearDatabase,
    navigate,
  } = useApp();

  const [tab, setTab] = useState<'export' | 'restore' | 'clear'>('export');

  // Export state
  const [exportSections, setExportSections] = useState<BackupSectionKey[]>([
    'categories',
    'units',
    'payments',
    'products',
    'lists',
    'purchases',
  ]);
  const [exportBusy, setExportBusy] = useState(false);

  // Restore state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [loadedFileInfo, setLoadedFileInfo] = useState<{
    filename: string;
    format: 'json' | 'sqlite';
    payload: BackupPayload;
  } | null>(null);
  const [restoreSections, setRestoreSections] = useState<BackupSectionKey[]>([]);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [clearSections, setClearSections] = useState<BackupSectionKey[]>([
    'categories',
    'units',
    'payments',
    'products',
    'lists',
    'purchases',
  ]);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Feedback modal
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalSummary, setModalSummary] = useState('');

  const liveCounts: Record<BackupSectionKey, number> = useMemo(
    () => ({
      categories: categories.length,
      units: units.length,
      payments: payments.length,
      products: products.length,
      lists: lists.length,
      purchases: purchases.length,
    }),
    [categories.length, units.length, payments.length, products.length, lists.length, purchases.length]
  );

  const effectiveExportSections = useMemo(
    () => FeiraFacilDB.resolveExportDependencies(exportSections),
    [exportSections]
  );

  const effectiveClearSections = useMemo(
    () => FeiraFacilDB.resolveClearDependencies(clearSections),
    [clearSections]
  );

  const keptSections = useMemo(
    () => SECTION_META.filter((m) => !effectiveClearSections.includes(m.key)),
    [effectiveClearSections]
  );

  const handleExportJSON = () => {
    if (exportSections.length === 0) {
      setErrorMsg('Selecione ao menos um conjunto de dados para exportar.');
      return;
    }
    setErrorMsg(null);
    const json = exportBackupJSON(exportSections);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const filename = `mercado-em-dia-backup-${getTodayISO()}.json`;
    triggerDownload(blob, filename);
    setModalTitle('Backup JSON exportado');
    setModalSummary(
      `Arquivo ${filename} gerado com ${effectiveExportSections.length} grupos de dados selecionados.`
    );
    setModalOpen(true);
  };

  const handleExportSQLite = async () => {
    if (exportSections.length === 0) {
      setErrorMsg('Selecione ao menos um conjunto de dados para exportar.');
      return;
    }
    setErrorMsg(null);
    setExportBusy(true);
    try {
      const bytes = await exportBackupSQLite(exportSections);
      const copy = new Uint8Array(bytes);
      const blob = new Blob([copy], { type: 'application/x-sqlite3' });
      const filename = `mercado-em-dia-backup-${getTodayISO()}.sqlite`;
      triggerDownload(blob, filename);
      setModalTitle('Banco SQLite exportado');
      setModalSummary(
        `Arquivo ${filename} gerado em formato SQLite com ${effectiveExportSections.length} grupos selecionados.`
      );
      setModalOpen(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao exportar banco SQLite.');
    } finally {
      setExportBusy(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const parsed = await parseBackupFile(file);
      setLoadedFileInfo({
        filename: file.name,
        format: parsed.format,
        payload: parsed.payload,
      });
      setRestoreSections(parsed.payload.sections);
    } catch (err) {
      setLoadedFileInfo(null);
      setRestoreSections([]);
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível ler o arquivo de backup.');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRestore = () => {
    if (!loadedFileInfo) {
      setErrorMsg('Selecione um arquivo de backup (.json ou .sqlite) primeiro.');
      return;
    }
    if (restoreSections.length === 0) {
      setErrorMsg('Selecione ao menos um conjunto de dados do arquivo para restaurar.');
      return;
    }
    setErrorMsg(null);
    try {
      restoreBackup(loadedFileInfo.payload, restoreSections, restoreMode);
      const labels = restoreSections
        .map((k) => SECTION_META.find((m) => m.key === k)?.label ?? k)
        .join(', ');
      setModalTitle('Dados restaurados');
      setModalSummary(
        `Restauração (${
          restoreMode === 'merge' ? 'mesclagem' : 'substituição'
        }) concluída para: ${labels}.`
      );
      setModalOpen(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao restaurar dados.');
    }
  };

  const handleRequestClear = () => {
    if (effectiveClearSections.length === 0) {
      setErrorMsg('Marque ao menos um cadastro para limpar ou mantenha todos desmarcados.');
      return;
    }
    setErrorMsg(null);
    setConfirmClearOpen(true);
  };

  const handleConfirmClear = () => {
    try {
      const cleared = clearDatabase(effectiveClearSections);
      setConfirmClearOpen(false);
      const clearedLabels = cleared
        .map((k) => SECTION_META.find((m) => m.key === k)?.label ?? k)
        .join(', ');
      const keptText =
        keptSections.length > 0
          ? ` Mantidos: ${keptSections.map((m) => m.label).join(', ')}.`
          : ' Toda a base foi limpa.';
      setModalTitle('Base de dados limpa');
      setModalSummary(`Removidos: ${clearedLabels}.${keptText}`);
      setModalOpen(true);
    } catch (err) {
      setConfirmClearOpen(false);
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao limpar base de dados.');
    }
  };

  return (
    <AppShell>
      {/* Contextual Header */}
      <header className="sticky top-12 md:top-16 z-20 bg-light-surface/95 backdrop-blur-sm px-page-margin md:px-6 pt-gutter-md md:pt-gutter-xl pb-gutter-md border-b border-light-outline-variant/40 flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md min-w-0">
            <button
              type="button"
              onClick={() => navigate('cadastros')}
              aria-label="Voltar para cadastros"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors shrink-0 cursor-pointer"
            >
              <AppIcon name="arrow_back" size={20} />
            </button>
            <div className="min-w-0">
              <h1 className="font-headline text-headline-md text-light-on-surface">
                Backup e Restauração
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Base SQLite local (<span className="font-mono text-mono-sm">{storageKB} KB</span>)
              </p>
            </div>
          </div>
        </div>

        {/* Segmented Tabs */}
        <div className="grid grid-cols-3 gap-gutter-xs p-1 bg-light-surface-container-low rounded-full">
          <button
            type="button"
            onClick={() => {
              setTab('export');
              setErrorMsg(null);
            }}
            className={`min-h-[40px] rounded-full font-label text-label-md sm:text-label-lg transition-colors cursor-pointer ${
              tab === 'export'
                ? 'bg-light-primary text-light-on-primary shadow-sm'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Exportar
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('restore');
              setErrorMsg(null);
            }}
            className={`min-h-[40px] rounded-full font-label text-label-md sm:text-label-lg transition-colors cursor-pointer ${
              tab === 'restore'
                ? 'bg-light-primary text-light-on-primary shadow-sm'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Restaurar
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('clear');
              setErrorMsg(null);
            }}
            className={`min-h-[40px] rounded-full font-label text-label-md sm:text-label-lg transition-colors cursor-pointer ${
              tab === 'clear'
                ? 'bg-light-error text-light-on-error shadow-sm'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Limpar base
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-page-margin md:px-6 pt-gutter-xl pb-24 flex flex-col gap-gutter-xl">
        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl bg-light-error-container text-light-on-error-container px-gutter-lg py-gutter-md font-body text-body-md"
          >
            {errorMsg}
          </div>
        )}

        {tab === 'export' ? (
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
                    onClick={() =>
                      setExportSections(SECTION_META.map((m) => m.key))
                    }
                    className="px-gutter-md py-gutter-xs min-h-[36px] rounded-full bg-light-surface-container-low text-light-primary font-label text-label-md hover:bg-light-surface-variant transition-colors cursor-pointer"
                  >
                    Selecionar tudo
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportSections([])}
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
                            setExportSections((prev) =>
                              toggleWithDependencies(prev, meta.key)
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

            {/* Export Actions */}
            <section className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-gutter-md">
              <div className="min-w-0">
                <h3 className="font-headline text-title-md text-light-on-surface">
                  Formato do arquivo de backup
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  <span className="tabular-nums font-semibold">
                    {effectiveExportSections.length}
                  </span>{' '}
                  {effectiveExportSections.length === 1 ? 'grupo selecionado' : 'grupos selecionados'}
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-gutter-sm">
                <button
                  type="button"
                  onClick={handleExportJSON}
                  disabled={exportSections.length === 0}
                  className="min-h-[48px] inline-flex items-center justify-center gap-gutter-xs px-gutter-xl py-gutter-sm rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <AppIcon name="data_object" size={18} />
                  <span>Baixar JSON</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportSQLite}
                  disabled={exportSections.length === 0 || exportBusy}
                  className="min-h-[48px] inline-flex items-center justify-center gap-gutter-xs px-gutter-xl py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-lg shadow-sm hover:bg-light-primary-container disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <AppIcon name="download" size={18} />
                  <span>{exportBusy ? 'Gerando...' : 'Baixar SQLite (.sqlite)'}</span>
                </button>
              </div>
            </section>
          </>
        ) : tab === 'restore' ? (
          <>
            {/* File Picker */}
            <section className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  1. Escolha o arquivo de backup
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Aceita backups exportados pelo Mercado em Dia nos formatos <span className="font-mono">.json</span> ou <span className="font-mono">.sqlite</span>.
                </p>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.sqlite,.db"
                onChange={handleFileChange}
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

            {/* Selective Section Picker + Restore Mode */}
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
                        onClick={() => setRestoreSections(loadedFileInfo.payload.sections)}
                        className="px-gutter-md py-gutter-xs min-h-[36px] rounded-full bg-light-surface-container-low text-light-primary font-label text-label-md hover:bg-light-surface-variant transition-colors cursor-pointer"
                      >
                        Selecionar disponíveis
                      </button>
                      <button
                        type="button"
                        onClick={() => setRestoreSections([])}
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
                        (loadedFileInfo.payload.data[meta.key] as unknown[] | undefined)
                          ?.length ?? 0;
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
                                setRestoreSections((prev) =>
                                  toggleWithDependencies(
                                    prev,
                                    meta.key,
                                    loadedFileInfo.payload.sections
                                  )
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
                                {available
                                  ? meta.description
                                  : 'Não incluído neste backup'}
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

                {/* Restore Strategy */}
                <section className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col gap-gutter-md">
                  <h2 className="font-headline text-title-lg text-light-on-surface">
                    3. Modo de restauração
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                    <button
                      type="button"
                      onClick={() => setRestoreMode('merge')}
                      className={`p-gutter-lg rounded-xl text-left flex items-start gap-gutter-md transition-colors cursor-pointer ${
                        restoreMode === 'merge'
                          ? 'border-2 border-light-primary bg-light-surface-variant/30'
                          : 'border border-light-outline-variant hover:bg-light-surface-container-low'
                      }`}
                    >
                      <AppIcon
                        name={
                          restoreMode === 'merge'
                            ? 'radio_button_checked'
                            : 'radio_button_unchecked'
                        }
                        size={22}
                        filled={restoreMode === 'merge'}
                        className={`mt-0.5 ${
                          restoreMode === 'merge'
                            ? 'text-light-primary'
                            : 'text-light-outline-variant'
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
                      onClick={() => setRestoreMode('replace')}
                      className={`p-gutter-lg rounded-xl text-left flex items-start gap-gutter-md transition-colors cursor-pointer ${
                        restoreMode === 'replace'
                          ? 'border-2 border-light-secondary bg-light-secondary-container/15'
                          : 'border border-light-outline-variant hover:bg-light-surface-container-low'
                      }`}
                    >
                      <AppIcon
                        name={
                          restoreMode === 'replace'
                            ? 'radio_button_checked'
                            : 'radio_button_unchecked'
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
                      onClick={handleRestore}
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
        ) : (
          <>
            <section className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div>
                  <h2 className="font-headline text-title-lg text-light-on-surface">
                    Selecione o que deseja apagar
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Desmarque os cadastros que você deseja manter salvos na base local.
                  </p>
                </div>
                <div className="flex items-center gap-gutter-xs">
                  <button
                    type="button"
                    onClick={() => setClearSections(SECTION_META.map((m) => m.key))}
                    className="px-gutter-md py-gutter-xs min-h-[36px] rounded-full bg-light-error-container/60 text-light-error font-label text-label-md hover:bg-light-error-container transition-colors cursor-pointer"
                  >
                    Marcar tudo
                  </button>
                  <button
                    type="button"
                    onClick={() => setClearSections([])}
                    className="px-gutter-md py-gutter-xs min-h-[36px] rounded-full bg-light-surface-container-low text-light-on-surface-variant font-label text-label-md hover:bg-light-surface-container transition-colors cursor-pointer"
                  >
                    Manter tudo
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                {SECTION_META.map((meta) => {
                  const markedToClear = effectiveClearSections.includes(meta.key);
                  const count = liveCounts[meta.key];
                  return (
                    <label
                      key={meta.key}
                      className={`rounded-xl p-gutter-lg flex items-center justify-between gap-gutter-md cursor-pointer transition-colors ${
                        markedToClear
                          ? 'bg-light-surface-container-lowest border-2 border-light-error shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)]'
                          : 'bg-light-surface-container-lowest border border-light-primary/40 hover:bg-light-surface-container-low'
                      }`}
                    >
                      <div className="flex items-center gap-gutter-md min-w-0">
                        <input
                          type="checkbox"
                          checked={markedToClear}
                          onChange={() =>
                            setClearSections((prev) =>
                              toggleClearWithDependencies(prev, meta.key)
                            )
                          }
                          className="w-5 h-5 accent-light-error rounded cursor-pointer shrink-0"
                        />
                        <span
                          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                            markedToClear
                              ? 'bg-light-error-container/70 text-light-error'
                              : 'bg-light-surface-variant text-light-primary'
                          }`}
                        >
                          <AppIcon name={meta.icon} size={20} />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-gutter-xs flex-wrap">
                            <span className="font-body text-title-md text-light-on-surface truncate">
                              {meta.label}
                            </span>
                            <span
                              className={`font-label text-label-sm px-2 py-0.5 rounded-full ${
                                markedToClear
                                  ? 'bg-light-error-container/70 text-light-error'
                                  : 'bg-light-surface-variant text-light-primary'
                              }`}
                            >
                              {markedToClear ? 'Será apagado' : 'Será mantido'}
                            </span>
                          </div>
                          <div className="font-body text-body-md text-light-on-surface-variant text-balance">
                            {meta.description}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`font-mono text-mono-md tabular-nums shrink-0 ${
                          markedToClear ? 'text-light-error' : 'text-light-primary'
                        }`}
                      >
                        {count}
                      </span>
                    </label>
                  );
                })}
              </div>
            </section>

            {/* Clear Action Card */}
            <section className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-gutter-md border border-light-error/20">
              <div className="min-w-0 flex flex-col gap-1">
                <h3 className="font-headline text-title-md text-light-on-surface">
                  Resumo da limpeza
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  <span className="tabular-nums font-semibold text-light-error">
                    {effectiveClearSections.length}
                  </span>{' '}
                  {effectiveClearSections.length === 1 ? 'grupo será apagado' : 'grupos serão apagados'}
                  {' · '}
                  <span className="tabular-nums font-semibold text-light-primary">
                    {keptSections.length}
                  </span>{' '}
                  {keptSections.length === 1 ? 'será mantido' : 'serão mantidos'}
                </p>
                {keptSections.length > 0 && (
                  <p className="font-body text-body-md text-light-primary">
                    Mantidos: {keptSections.map((m) => m.label).join(', ')}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={handleRequestClear}
                disabled={effectiveClearSections.length === 0}
                className="min-h-[48px] inline-flex items-center justify-center gap-gutter-xs px-gutter-xl py-gutter-sm rounded-full bg-light-error text-light-on-error font-label text-label-lg shadow-sm hover:opacity-90 disabled:opacity-40 transition-opacity cursor-pointer shrink-0 whitespace-nowrap"
              >
                <AppIcon name="delete" size={18} />
                <span>Limpar selecionados</span>
              </button>
            </section>
          </>
        )}
      </main>

      <ConfirmConsistencyModal
        open={confirmClearOpen}
        title="Limpar dados selecionados?"
        message={
          keptSections.length > 0
            ? `Esta ação apagará permanentemente os grupos listados abaixo. Os cadastros desmarcados (${keptSections
                .map((m) => m.label)
                .join(', ')}) serão mantidos.`
            : 'Esta ação apagará permanentemente todos os dados da base local.'
        }
        affectedItems={effectiveClearSections.map((key) => {
          const meta = SECTION_META.find((m) => m.key === key);
          return `${meta?.label ?? key} (${liveCounts[key]} ${
            liveCounts[key] === 1 ? 'registro' : 'registros'
          })`;
        })}
        mode="confirm"
        confirmLabel="Confirmar limpeza"
        onConfirm={handleConfirmClear}
        onCancel={() => setConfirmClearOpen(false)}
      />

      <SuccessModal
        open={modalOpen}
        title={modalTitle}
        summary={modalSummary}
        onClose={() => setModalOpen(false)}
      />
    </AppShell>
  );
};
