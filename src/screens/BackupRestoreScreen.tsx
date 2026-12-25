import React, { useMemo, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { AppShell } from '../components/AppShell';
import { SuccessModal } from '../components/SuccessModal';
import { useApp } from '../context/AppContext';
import { FeiraFacilDB } from '../db/sqlite';
import type { AutoBackupSnapshot, BackupSectionKey } from '../types';
import { formatSnapshotDateTime } from '../utils/autoBackup';
import { triggerJsonDownload, triggerSqliteDownload } from '../utils/download';
import { getTodayISO } from '../utils/format';
import { AutoBackupView } from './backup/AutoBackupView';
import { SECTION_META, type SecurityView } from './backup/constants';
import { ExportBackupView } from './backup/ExportBackupView';
import {
  RestoreBackupView,
  type LoadedBackupFileInfo,
} from './backup/RestoreBackupView';
import { RestoreSnapshotModal } from './backup/RestoreSnapshotModal';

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

  const [exportSections, setExportSections] = useState<BackupSectionKey[]>([
    'categories',
    'units',
    'payments',
    'products',
    'lists',
    'purchases',
  ]);
  const [exportBusy, setExportBusy] = useState(false);

  const [loadedFileInfo, setLoadedFileInfo] = useState<LoadedBackupFileInfo | null>(null);
  const [restoreSections, setRestoreSections] = useState<BackupSectionKey[]>([]);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  const showSuccess = (title: string, summary: string) => {
    setModalTitle(title);
    setModalSummary(summary);
    setModalOpen(true);
  };

  const handleExportJSON = () => {
    if (exportSections.length === 0) {
      setErrorMsg('Selecione ao menos um conjunto de dados para exportar.');
      return;
    }
    setErrorMsg(null);
    const filename = `mercado-em-dia-backup-${getTodayISO()}.json`;
    triggerJsonDownload(exportBackupJSON(exportSections), filename);
    showSuccess(
      'Backup JSON exportado',
      `Arquivo ${filename} gerado com ${effectiveExportSections.length} grupos de dados selecionados.`
    );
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
      const filename = `mercado-em-dia-backup-${getTodayISO()}.sqlite`;
      triggerSqliteDownload(bytes, filename);
      showSuccess(
        'Banco SQLite exportado',
        `Arquivo ${filename} gerado em formato SQLite com ${effectiveExportSections.length} grupos selecionados.`
      );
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
      e.target.value = '';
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
      showSuccess(
        'Dados restaurados',
        `Restauração (${restoreMode === 'merge' ? 'mesclagem' : 'substituição'}) concluída para: ${labels}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao restaurar dados.');
    }
  };

  const handleCreateSnapshotNow = () => {
    setErrorMsg(null);
    try {
      const saved = createManualSnapshot();
      if (saved) {
        showSuccess(
          'Cópia salva',
          `Ponto de restauração criado com ${saved.totalRecords} registros na versão v${saved.appVersion}.`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao criar cópia de segurança.');
    }
  };

  const handleDownloadSnapshot = (snap: AutoBackupSnapshot) => {
    const filename = `mercado-em-dia-auto-v${snap.appVersion}-${snap.createdAt.slice(0, 10)}.json`;
    triggerJsonDownload(JSON.stringify(snap.payload, null, 2), filename);
    showSuccess('Cópia baixada', `Arquivo ${filename} salvo no seu dispositivo.`);
  };

  const handleConfirmSnapshotRestore = () => {
    if (!snapshotToRestore) return;
    setErrorMsg(null);
    try {
      restoreFromSnapshot(snapshotToRestore, snapshotRestoreMode);
      const when = formatSnapshotDateTime(snapshotToRestore.createdAt);
      const version = snapshotToRestore.appVersion;
      setSnapshotToRestore(null);
      showSuccess(
        'Backup restaurado',
        `Os dados de ${when} (v${version}) foram restaurados no modo ${
          snapshotRestoreMode === 'replace' ? 'substituição' : 'mesclagem'
        }.`
      );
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
      <header className="sticky top-12 md:top-16 z-20 bg-light-surface/95 backdrop-blur-sm px-page-margin md:px-6 pt-gutter-md md:pt-gutter-xl pb-gutter-md border-b border-light-outline-variant/40 flex flex-col gap-gutter-xs">
        {view === 'hub' ? (
          <>
            <h1 className="font-headline text-headline-lg text-light-on-surface">Segurança</h1>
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
                  <AppIcon
                    name="chevron_right"
                    size={20}
                    className="text-light-on-surface-variant"
                  />
                </div>
              </button>
            ))}
          </div>
        ) : view === 'auto' ? (
          <AutoBackupView
            autoBackupEnabled={autoBackupEnabled}
            autoBackups={autoBackups}
            autoBackupSizeKB={autoBackupSizeKB}
            onToggleEnabled={toggleAutoBackup}
            onCreateSnapshotNow={handleCreateSnapshotNow}
            onRequestRestore={(snap) => {
              setSnapshotRestoreMode('replace');
              setSnapshotToRestore(snap);
            }}
            onDownloadSnapshot={handleDownloadSnapshot}
            onDeleteSnapshot={deleteAutoBackup}
          />
        ) : view === 'export' ? (
          <ExportBackupView
            exportSections={exportSections}
            effectiveExportSections={effectiveExportSections}
            liveCounts={liveCounts}
            exportBusy={exportBusy}
            onChangeSections={setExportSections}
            onExportJSON={handleExportJSON}
            onExportSQLite={handleExportSQLite}
          />
        ) : (
          <RestoreBackupView
            loadedFileInfo={loadedFileInfo}
            restoreSections={restoreSections}
            restoreMode={restoreMode}
            onFileChange={handleFileChange}
            onChangeSections={setRestoreSections}
            onChangeMode={setRestoreMode}
            onRestore={handleRestore}
          />
        )}
      </main>

      <RestoreSnapshotModal
        snapshot={snapshotToRestore}
        mode={snapshotRestoreMode}
        onChangeMode={setSnapshotRestoreMode}
        onClose={() => setSnapshotToRestore(null)}
        onConfirm={handleConfirmSnapshotRestore}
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
