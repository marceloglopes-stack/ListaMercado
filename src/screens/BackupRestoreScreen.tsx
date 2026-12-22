import React, { useMemo, useRef, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { AppShell } from '../components/AppShell';
import { SuccessModal } from '../components/SuccessModal';
import { APP_VERSION } from '../config/appInfo';
import { useApp } from '../context/AppContext';
import { FeiraFacilDB } from '../db/sqlite';
import type { AutoBackupReason, AutoBackupSnapshot, BackupPayload, BackupSectionKey } from '../types';
import { formatSnapshotDateTime } from '../utils/autoBackup';
import { getTodayISO } from '../utils/format';

const REASON_META: Record<AutoBackupReason, { label: string; className: string }> = {
  update: {
    label: 'Pré-atualização',
    className: 'bg-light-primary text-light-on-primary',
  },
  'pre-restore': {
    label: 'Pré-restauração',
    className: 'bg-light-secondary-container/40 text-light-secondary',
  },
  manual: {
    label: 'Manual',
    className: 'bg-light-surface-variant text-light-primary',
  },
  auto: {
    label: 'Automático',
    className: 'bg-light-surface-container-high text-light-on-surface-variant',
  },
};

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

type SecurityView = 'hub' | 'auto' | 'export' | 'restore';

export const BackupRestoreScreen: React.FC = () => {
  const {
    categories,
    units,
    payments,
    products,
    lists,
    purchases,
    storageKB,
    autoBackupEnabled,
    autoBackups,
    autoBackupSizeKB,
    toggleAutoBackup,
    createManualSnapshot,
    restoreFromSnapshot,
    deleteAutoBackup,
    exportBackupJSON,
    exportBackupSQLite,
    parseBackupFile,
    restoreBackup,
  } = useApp();

  const [view, setView] = useState<SecurityView>('hub');
  const [snapshotToRestore, setSnapshotToRestore] = useState<AutoBackupSnapshot | null>(null);
  const [snapshotRestoreMode, setSnapshotRestoreMode] = useState<'replace' | 'merge'>('replace');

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

  const handleCreateSnapshotNow = () => {
    setErrorMsg(null);
    try {
      const saved = createManualSnapshot();
      if (saved) {
        setModalTitle('Cópia salva');
        setModalSummary(
          `Ponto de restauração criado com ${saved.totalRecords} registros na versão v${saved.appVersion}.`
        );
        setModalOpen(true);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao criar cópia de segurança.');
    }
  };

  const handleDownloadSnapshot = (snap: AutoBackupSnapshot) => {
    const json = JSON.stringify(snap.payload, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const dateSlug = snap.createdAt.slice(0, 10);
    const filename = `mercado-em-dia-auto-v${snap.appVersion}-${dateSlug}.json`;
    triggerDownload(blob, filename);
    setModalTitle('Cópia baixada');
    setModalSummary(`Arquivo ${filename} salvo no seu dispositivo.`);
    setModalOpen(true);
  };

  const handleConfirmSnapshotRestore = () => {
    if (!snapshotToRestore) return;
    setErrorMsg(null);
    try {
      restoreFromSnapshot(snapshotToRestore, snapshotRestoreMode);
      const when = formatSnapshotDateTime(snapshotToRestore.createdAt);
      setSnapshotToRestore(null);
      setModalTitle('Backup restaurado');
      setModalSummary(
        `Os dados de ${when} (v${snapshotToRestore.appVersion}) foram restaurados no modo ${
          snapshotRestoreMode === 'replace' ? 'substituição' : 'mesclagem'
        }.`
      );
      setModalOpen(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao restaurar cópia automática.');
    }
  };

  const openView = (nextView: SecurityView) => {
    setErrorMsg(null);
    setView(nextView);
  };

  const securityCards: Array<{
    key: SecurityView;
    title: string;
    subtitle: string;
    icon: string;
    badge?: string;
  }> = [
    {
      key: 'auto',
      title: 'Backup automático',
      subtitle: 'Cópias automáticas ao atualizar a versão e ao alterar seus dados',
      icon: 'backup',
      badge: autoBackupEnabled ? 'Ativo' : 'Pausado',
    },
    {
      key: 'export',
      title: 'Exportar backup',
      subtitle: 'Salve listas, produtos, histórico e cadastros em JSON ou SQLite',
      icon: 'download',
    },
    {
      key: 'restore',
      title: 'Restaurar backup',
      subtitle: 'Importe um arquivo JSON ou SQLite para mesclar ou substituir dados',
      icon: 'upload_file',
    },
  ];

  const subViewTitle =
    view === 'auto'
      ? 'Backup automático'
      : view === 'export'
        ? 'Exportar backup'
        : 'Restaurar backup';

  return (
    <AppShell showBottomNav={view === 'hub'}>
      {/* Header */}
      <header className="sticky top-12 md:top-16 z-20 bg-light-surface/95 backdrop-blur-sm px-page-margin md:px-6 pt-gutter-md md:pt-gutter-xl pb-gutter-md border-b border-light-outline-variant/40 flex flex-col gap-gutter-xs">
        {view === 'hub' ? (
          <>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Segurança
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant text-balance">
              Exporte e restaure backups da base SQLite local (
              <span className="font-mono text-mono-sm">{storageKB} KB</span>)
            </p>
          </>
        ) : (
          <div className="flex items-center gap-gutter-md min-w-0">
            <button
              type="button"
              onClick={() => openView('hub')}
              aria-label="Voltar para segurança"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors shrink-0 cursor-pointer"
            >
              <AppIcon name="arrow_back" size={20} />
            </button>
            <div className="min-w-0">
              <h1 className="font-headline text-headline-md text-light-on-surface">
                {subViewTitle}
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Base SQLite local (<span className="font-mono text-mono-sm">{storageKB} KB</span>)
              </p>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 px-page-margin md:px-6 pt-gutter-xl pb-28 md:pb-12 flex flex-col gap-gutter-xl">
        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl bg-light-error-container text-light-on-error-container px-gutter-lg py-gutter-md font-body text-body-md"
          >
            {errorMsg}
          </div>
        )}

        {view === 'hub' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
            {securityCards.map((card) => (
              <button
                key={card.key}
                type="button"
                onClick={() => openView(card.key)}
                className="w-full bg-light-surface-container-lowest text-light-on-surface rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] hover:bg-light-surface-container-low transition-colors duration-state-change flex items-center justify-between gap-gutter-md text-left cursor-pointer"
              >
                <div className="flex items-center gap-gutter-lg min-w-0">
                  <span className="w-12 h-12 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0">
                    <AppIcon name={card.icon} size={24} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-headline text-title-lg text-light-on-surface">
                      {card.title}
                    </h2>
                    <p className="font-body text-body-md text-light-on-surface-variant text-balance">
                      {card.subtitle}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-gutter-xs shrink-0">
                  {card.badge && (
                    <span className="font-mono text-mono-md text-light-primary tabular-nums whitespace-nowrap">
                      {card.badge}
                    </span>
                  )}
                  <AppIcon name="chevron_right" size={20} className="text-light-on-surface-variant" />
                </div>
              </button>
            ))}
          </div>
        ) : view === 'auto' ? (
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
                  onClick={() => toggleAutoBackup(!autoBackupEnabled)}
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
                  onClick={handleCreateSnapshotNow}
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
                            onClick={() => {
                              setSnapshotRestoreMode('replace');
                              setSnapshotToRestore(snap);
                            }}
                            className="min-h-[38px] inline-flex items-center gap-1 px-gutter-md py-1.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <AppIcon name="restore" size={15} />
                            <span>Restaurar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadSnapshot(snap)}
                            aria-label={`Baixar cópia de ${formatSnapshotDateTime(snap.createdAt)}`}
                            title="Baixar arquivo JSON"
                            className="w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-variant flex items-center justify-center transition-colors cursor-pointer shrink-0"
                          >
                            <AppIcon name="download" size={17} />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteAutoBackup(snap.id)}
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
        ) : view === 'export' ? (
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
        ) : (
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
        )}
      </main>

      {/* Restore Snapshot Confirmation Modal */}
      {snapshotToRestore && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setSnapshotToRestore(null);
          }}
          className="fixed inset-0 z-40 bg-light-on-surface/40 backdrop-blur-[2px] flex items-end md:items-center justify-center md:p-6"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="restore-snap-title"
            className="w-full max-w-[430px] md:max-w-md bg-light-surface-container-lowest rounded-t-xl md:rounded-xl p-gutter-xl shadow-[0_-8px_32px_rgba(27,28,26,0.14)] flex flex-col gap-gutter-lg"
          >
            <div className="flex items-start justify-between gap-gutter-md">
              <div className="min-w-0">
                <h3
                  id="restore-snap-title"
                  className="font-headline text-headline-md text-light-on-surface"
                >
                  Restaurar cópia automática
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {formatSnapshotDateTime(snapshotToRestore.createdAt)} · v{snapshotToRestore.appVersion} ·{' '}
                  {snapshotToRestore.totalRecords} registros
                </p>
              </div>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => setSnapshotToRestore(null)}
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface cursor-pointer shrink-0"
              >
                <AppIcon name="close" size={18} />
              </button>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              <button
                type="button"
                onClick={() => setSnapshotRestoreMode('replace')}
                className={`p-gutter-md rounded-xl text-left flex items-start gap-gutter-sm cursor-pointer ${
                  snapshotRestoreMode === 'replace'
                    ? 'border-2 border-light-primary bg-light-surface-variant/30'
                    : 'border border-light-outline-variant hover:bg-light-surface-container-low'
                }`}
              >
                <AppIcon
                  name={
                    snapshotRestoreMode === 'replace'
                      ? 'radio_button_checked'
                      : 'radio_button_unchecked'
                  }
                  size={20}
                  filled={snapshotRestoreMode === 'replace'}
                  className={`mt-0.5 ${
                    snapshotRestoreMode === 'replace'
                      ? 'text-light-primary'
                      : 'text-light-outline-variant'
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
                onClick={() => setSnapshotRestoreMode('merge')}
                className={`p-gutter-md rounded-xl text-left flex items-start gap-gutter-sm cursor-pointer ${
                  snapshotRestoreMode === 'merge'
                    ? 'border-2 border-light-primary bg-light-surface-variant/30'
                    : 'border border-light-outline-variant hover:bg-light-surface-container-low'
                }`}
              >
                <AppIcon
                  name={
                    snapshotRestoreMode === 'merge'
                      ? 'radio_button_checked'
                      : 'radio_button_unchecked'
                  }
                  size={20}
                  filled={snapshotRestoreMode === 'merge'}
                  className={`mt-0.5 ${
                    snapshotRestoreMode === 'merge'
                      ? 'text-light-primary'
                      : 'text-light-outline-variant'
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
                onClick={() => setSnapshotToRestore(null)}
                className="flex-1 min-h-[46px] rounded-full bg-light-surface-container-low text-light-on-surface font-label text-label-md cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmSnapshotRestore}
                className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md shadow-sm hover:bg-light-primary-container cursor-pointer"
              >
                <AppIcon name="restore" size={16} />
                <span>Confirmar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <SuccessModal
        open={modalOpen}
        title={modalTitle}
        summary={modalSummary}
        onClose={() => setModalOpen(false)}
      />
    </AppShell>
  );
};
