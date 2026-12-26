import { Plus } from 'lucide-react';
import { Button, ConfirmModal, Loader } from '@/components/Shared';
import { useI18n } from '@/i18n/useI18n';
import TierListCreateModal from './TierListCreateModal';
import TierListGrid from './TierListGrid';
import styles from './TierList.module.css';
import {
  TIER_LIST_STATUS_OPTIONS,
  useTierListsController,
} from './useTierListsController';

export default function TierLists() {
  const { tr } = useI18n();
  const controller = useTierListsController();

  if (controller.isLoading) return <Loader message={tr('Carregando tier lists...', 'Loading tier lists...')} />;

  return (
    <div className={styles.page}>
      <h2 className={styles.heading}>{tr('Minhas Tier Lists', 'My Tier Lists')}</h2>

      <Button
        variant="primary"
        onClick={controller.openCreate}
        className={styles.createButton}
      >
        <Plus aria-hidden="true" size={18} /> {tr('Nova Tier List', 'New Tier List')}
      </Button>

      <TierListCreateModal
        open={controller.showCreateModal}
        isCreating={controller.isCreating}
        isSourceLoading={controller.sourceLoading}
        sourceError={controller.sourceError}
        customLists={controller.customLists}
        statusOptions={TIER_LIST_STATUS_OPTIONS}
        onClose={controller.closeCreate}
        onGameSourceChange={controller.setCreateSource}
        onCreate={controller.create}
      />

      {controller.tierLists.length === 0 ? (
        <div className={styles.emptyState}>
          {tr('Você ainda não tem tier lists. Crie uma acima!', 'You do not have any tier lists yet. Create one above!')}
        </div>
      ) : (
        <TierListGrid
          tierLists={controller.tierLists}
          onOpen={controller.open}
          onDelete={controller.deleteModal.open}
        />
      )}

      <ConfirmModal
        isOpen={controller.deleteModal.isOpen}
        title={tr('Deletar Tier List', 'Delete Tier List')}
        message={tr('Tem certeza que deseja deletar esta Tier List inteira? Esta ação não pode ser desfeita.', 'Are you sure you want to delete this entire Tier List? This action cannot be undone.')}
        confirmText={tr('Sim, deletar', 'Yes, delete')}
        cancelText={tr('Cancelar', 'Cancel')}
        isDestructive
        onConfirm={controller.confirmDelete}
        onCancel={controller.deleteModal.close}
      />
    </div>
  );
}
