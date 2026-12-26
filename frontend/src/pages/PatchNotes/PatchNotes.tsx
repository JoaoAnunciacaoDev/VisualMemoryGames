import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { Button, ConfirmModal, Loader, PageTitle } from '@/components/Shared';
import { validatePatchNotesSearch } from '@/app/search';
import { patchNotesQuery } from '@/features/patch-notes/queries';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/i18n/useI18n';
import { MONTH_OPTIONS, recentYears } from '@/utils/calendar';
import PatchNoteFormModal from './PatchNoteFormModal';
import PatchNoteList from './PatchNoteList';
import { usePatchNotesController } from './usePatchNotesController';
import styles from './PatchNotes.module.css';

const MONTH_EN_LABELS: Record<number, string> = {
  1: 'January', 2: 'February', 3: 'March', 4: 'April',
  5: 'May', 6: 'June', 7: 'July', 8: 'August',
  9: 'September', 10: 'October', 11: 'November', 12: 'December',
};

export default function PatchNotes() {
  const { locale, tr } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const search = validatePatchNotesSearch(useSearch({ strict: false }) as Record<string, unknown>);
  const patchesQuery = useQuery(patchNotesQuery(search.month, search.year));
  const controller = usePatchNotesController();
  const updatePeriod = (updates: { month?: number; year?: number }) => void navigate({ to: '/patch-notes', search: { ...search, ...updates } });

  return (
    <div className={styles.container}>
      <div className={styles.pageHeader}>
        <PageTitle level="h1">{tr('Notas de Atualização', 'Patch Notes')}</PageTitle>
        <div className={styles.headerActions}>
          <div className={styles.feedFilters}>
            <select className={styles.filterSelect} value={search.month} onChange={(event) => updatePeriod({ month: Number(event.target.value) })} disabled={patchesQuery.isPending} aria-label={tr('Filtrar por mês', 'Filter by month')}>
              {MONTH_OPTIONS.map((option) => <option key={option.value} value={option.value}>{locale === 'en' ? (MONTH_EN_LABELS[option.value] ?? option.label) : option.label}</option>)}
            </select>
            <select className={styles.filterSelect} value={search.year} onChange={(event) => updatePeriod({ year: Number(event.target.value) })} disabled={patchesQuery.isPending} aria-label={tr('Filtrar por ano', 'Filter by year')}>
              {recentYears().map((year) => <option key={year} value={year}>{year}</option>)}
            </select>
          </div>
          {user?.is_admin && <Button onClick={controller.openCreate}>{tr('Publicar Novo Patch', 'Publish New Patch')}</Button>}
        </div>
      </div>
      {patchesQuery.isPending
        ? <Loader message={tr('Carregando notas de atualização...', 'Loading patch notes...')} />
        : <PatchNoteList patches={patchesQuery.data ?? []} isAdmin={!!user?.is_admin} onEdit={controller.openEdit} onDelete={controller.setDeletingPatch} />}
      <PatchNoteFormModal
        open={controller.formOpen} editingPatch={controller.editingPatch} title={controller.title}
        content={controller.content} error={controller.error} submitting={controller.submitting}
        onTitleChange={controller.setTitle} onContentChange={controller.setContent}
        onSubmit={controller.submit} onClose={controller.closeForm}
      />
      <ConfirmModal
        isOpen={!!controller.deletingPatch} title={tr('Excluir Nota de Atualização', 'Delete Patch Note')}
        message={tr(`Tem certeza que deseja excluir a nota de atualização "${controller.deletingPatch?.title ?? ''}"? Esta ação não pode ser desfeita.`, `Are you sure you want to delete the patch note "${controller.deletingPatch?.title ?? ''}"? This action cannot be undone.`)}
        confirmText={tr('Excluir', 'Delete')} cancelText={tr('Cancelar', 'Cancel')} onConfirm={controller.confirmDelete}
        onCancel={() => controller.setDeletingPatch(null)} isDestructive
      />
    </div>
  );
}
