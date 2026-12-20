import React, { useEffect, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { AppShell } from '../components/AppShell';
import { SuccessModal } from '../components/SuccessModal';
import { useApp } from '../context/AppContext';
import type { UnitCountingMode } from '../types';

export const NewUnitScreen: React.FC = () => {
  const { editingUnit, addUnit, updateUnit, navigate } = useApp();

  const isEditing = Boolean(editingUnit);

  const [name, setName] = useState(editingUnit?.name ?? '');
  const [abbr, setAbbr] = useState(editingUnit?.abbr ?? '');
  const [mode, setMode] = useState<UnitCountingMode>(
    editingUnit?.mode ?? 'Inteira (1, 2, 3)'
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [savedSummary, setSavedSummary] = useState('');

  useEffect(() => {
    setName(editingUnit?.name ?? '');
    setAbbr(editingUnit?.abbr ?? '');
    setMode(editingUnit?.mode ?? 'Inteira (1, 2, 3)');
    setErrorMsg(null);
  }, [editingUnit]);

  const handleSave = () => {
    const finalName = name.trim();
    const finalAbbr = abbr.trim();
    if (!finalName || !finalAbbr) {
      setErrorMsg('Informe o nome e a sigla abreviada da unidade.');
      return;
    }

    try {
      if (editingUnit) {
        updateUnit(editingUnit.id, { name: finalName, abbr: finalAbbr, mode });
        setSavedSummary(`${finalName} (${finalAbbr}) atualizada com sucesso.`);
      } else {
        addUnit({ name: finalName, abbr: finalAbbr, mode });
        setSavedSummary(`${finalName} (${finalAbbr}) disponível para os produtos.`);
      }
      setErrorMsg(null);
      setModalOpen(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar unidade.');
    }
  };

  return (
    <AppShell>
      {/* Contextual Header */}
      <header className="sticky top-12 md:top-16 z-20 bg-light-surface/95 backdrop-blur-sm px-page-margin md:px-6 pt-gutter-md md:pt-gutter-xl pb-gutter-md border-b border-light-outline-variant/40">
        <div className="flex items-center gap-gutter-md">
          <button
            type="button"
            onClick={() => navigate('units')}
            aria-label="Voltar para unidades"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors shrink-0 cursor-pointer"
          >
            <AppIcon name="arrow_back" size={20} />
          </button>
          <div className="min-w-0">
            <h1 className="font-headline text-headline-md text-light-on-surface">
              {isEditing ? 'Editar unidade' : 'Nova unidade'}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {isEditing ? 'Atualize a sigla ou forma de contagem' : 'Defina como os itens são medidos'}
            </p>
          </div>
        </div>
      </header>

      {/* Main Form */}
      <main className="flex-1 px-page-margin md:px-6 pt-gutter-xl pb-36 flex flex-col gap-gutter-2xl">
        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl bg-light-error-container text-light-on-error-container px-gutter-lg py-gutter-md font-body text-body-md"
          >
            {errorMsg}
          </div>
        )}

        {/* Live Preview */}
        <section aria-label="Pré-visualização" className="flex flex-col gap-gutter-sm">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Pré-visualização
          </span>
          <article className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex items-center gap-gutter-md">
            <span className="w-11 h-11 rounded-full bg-light-surface-variant text-light-primary font-mono text-mono-md flex items-center justify-center shrink-0">
              {abbr.trim() || 'un'}
            </span>
            <div className="min-w-0">
              <h2 className="font-body text-title-md text-light-on-surface truncate">
                {name.trim() || 'Nova unidade'}
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Quantidade {mode.toLowerCase()}
              </p>
            </div>
          </article>
        </section>

        {/* Form Inputs */}
        <section className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col gap-gutter-lg">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Nome da unidade
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Garrafa, Fardo, Maço"
                className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-lg py-gutter-md font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Sigla abreviada
              </span>
              <input
                type="text"
                maxLength={5}
                value={abbr}
                onChange={(e) => setAbbr(e.target.value)}
                placeholder="Ex: gf, fd, mc"
                className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-lg py-gutter-md font-mono text-mono-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </label>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            <span className="font-label text-label-md text-light-on-surface">
              Tipo de contagem
            </span>
            <div className="grid grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                aria-pressed={mode === 'Inteira (1, 2, 3)'}
                onClick={() => setMode('Inteira (1, 2, 3)')}
                className={`py-gutter-md px-gutter-md min-h-[44px] rounded-xl font-label text-label-md transition-colors cursor-pointer ${
                  mode === 'Inteira (1, 2, 3)'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                }`}
              >
                Inteira (1, 2)
              </button>
              <button
                type="button"
                aria-pressed={mode === 'Fracionada (0,5 / 1,5)'}
                onClick={() => setMode('Fracionada (0,5 / 1,5)')}
                className={`py-gutter-md px-gutter-md min-h-[44px] rounded-xl font-label text-label-md transition-colors cursor-pointer ${
                  mode === 'Fracionada (0,5 / 1,5)'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                }`}
              >
                Fracionada (0,5)
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Sticky Bottom CTA */}
      <footer className="fixed bottom-0 left-0 right-0 z-30 bg-light-surface-container-lowest border-t border-light-outline-variant/40 shadow-[0_-6px_24px_-6px_rgba(27,28,26,0.08)]">
        <div className="max-w-[430px] md:max-w-5xl mx-auto px-page-margin md:px-6 py-gutter-lg flex justify-end">
          <button
            type="button"
            onClick={handleSave}
            className="w-full md:w-auto md:min-w-[260px] min-h-[52px] inline-flex items-center justify-center gap-gutter-sm bg-light-primary text-light-on-primary px-gutter-2xl py-gutter-lg rounded-full shadow-sm hover:bg-light-primary-container active:scale-[0.98] transition-all duration-state-change cursor-pointer"
          >
            <AppIcon name="check" size={20} />
            <span className="font-label text-label-lg">
              {isEditing ? 'Salvar alterações' : 'Salvar unidade'}
            </span>
          </button>
        </div>
      </footer>

      <SuccessModal
        open={modalOpen}
        title={isEditing ? 'Unidade atualizada' : 'Unidade cadastrada'}
        summary={savedSummary}
        onClose={() => {
          setModalOpen(false);
          navigate('units');
        }}
      />
    </AppShell>
  );
};
