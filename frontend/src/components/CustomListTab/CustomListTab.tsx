import { Button, ConfirmModal, Input } from '@/components/Shared';
import { Plus } from 'lucide-react';
import SelectGamesModal from '@/components/SelectGamesModal/SelectGamesModal';
import { useI18n } from '@/i18n/useI18n';
import type { LibraryGame } from '@/types';
import CustomListCard from './CustomListCard';
import { useCustomListsTab } from './useCustomListsTab';
import styles from './CustomListTab.module.css';

interface Props {
  libraryGames: LibraryGame[];
  onLibraryChange: () => void;
}

export default function CustomListsTab({ libraryGames, onLibraryChange }: Props) {
  const { tr } = useI18n();
  const controller = useCustomListsTab(onLibraryChange);
  const selectedList = controller.lists.find((list) => list.id === controller.selectingForList);

  return (
    <div className={styles.container}>
      <div className={styles.createRow}>
        <Input
          type="text"
          placeholder={tr('Nome da nova lista...', 'New list name...')}
          value={controller.newListName}
          onChange={(event) => controller.setNewListName(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && controller.createList()}
        />
        <Button variant="primary" onClick={controller.createList}>
          <Plus aria-hidden="true" size={16} /> {tr('Criar Lista', 'Create List')}
        </Button>
      </div>

      {controller.lists.length === 0 ? (
        <div className={styles.emptyState}>{tr('Nenhuma lista criada ainda. Crie uma acima!', 'No lists created yet. Create one above!')}</div>
      ) : (
        <div className={styles.lists}>
          {controller.lists.map((list) => (
            <CustomListCard
              key={list.id}
              list={list}
              expanded={controller.expandedList === list.id}
              editing={controller.editingListId === list.id}
              editingName={controller.editingListName}
              selectedGameId={controller.selectedGameId}
              sensors={controller.sensors}
              onToggle={() => controller.toggleList(list.id)}
              onEditingNameChange={controller.setEditingListName}
              onStartRenaming={() => controller.startRenaming(list)}
              onRename={() => controller.renameList(list.id)}
              onCancelRenaming={controller.cancelRenaming}
              onDelete={() => controller.deleteListModal.open(list.id)}
              onSelectGame={controller.setSelectedGameId}
              onRemoveGame={controller.removeGameModal.open}
              onAddGames={() => controller.setSelectingForList(list.id)}
              onReorder={(event) => controller.reorderGames(event, list.id)}
            />
          ))}
        </div>
      )}

      <ConfirmModal
        isOpen={controller.deleteListModal.isOpen}
        title={tr('Deletar Lista', 'Delete List')}
        message={tr('Tem certeza que deseja deletar esta lista? Os jogos não serão removidos da biblioteca.', 'Are you sure you want to delete this list? Games will not be removed from your library.')}
        confirmText={tr('Sim, deletar', 'Yes, delete')}
        cancelText={tr('Cancelar', 'Cancel')}
        isDestructive
        onConfirm={controller.deleteList}
        onCancel={controller.deleteListModal.close}
      />
      <ConfirmModal
        isOpen={controller.removeGameModal.isOpen}
        title={tr('Remover Jogo', 'Remove Game')}
        message={tr('Tem certeza que deseja remover este jogo da lista?', 'Are you sure you want to remove this game from the list?')}
        confirmText={tr('Sim, remover', 'Yes, remove')}
        cancelText={tr('Cancelar', 'Cancel')}
        isDestructive
        onConfirm={controller.removeGame}
        onCancel={controller.removeGameModal.close}
      />
      {controller.selectingForList && (
        <SelectGamesModal
          games={libraryGames}
          alreadyInList={new Set(selectedList?.games.map((game) => game.id) ?? [])}
          onConfirm={(ids) => controller.addGames(controller.selectingForList!, ids)}
          onClose={() => controller.setSelectingForList(null)}
        />
      )}
    </div>
  );
}
