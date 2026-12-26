import { GameSearchModal } from '@/components';
import { ConfirmModal } from '@/components/Shared';
import { useI18n } from '@/i18n/useI18n';

interface Props {
  showSearchModal: boolean;
  existingGameIds: Set<string>;
  removeGameConfirm: { isOpen: boolean; target: string | null; close: () => void };
  removeTierConfirm: { isOpen: boolean; target: string | null; close: () => void };
  privacyConfirm: { isOpen: boolean; target: boolean | null; close: () => void };
  onAddGame: (game: { id: string; title: string; coverUrl: string | null }) => void;
  onCloseSearchModal: () => void;
  onRemoveGame: (gameId: string) => void;
  onRemoveTier: (tierId: string) => void;
  onTogglePrivacy: (newIsPublic: boolean) => void;
}

export default function TierListEditorDialogs({
  showSearchModal,
  existingGameIds,
  removeGameConfirm,
  removeTierConfirm,
  privacyConfirm,
  onAddGame,
  onCloseSearchModal,
  onRemoveGame,
  onRemoveTier,
  onTogglePrivacy,
}: Props) {
  const { tr } = useI18n();
  return (
    <>
      {showSearchModal && (
        <GameSearchModal
          onSelect={onAddGame}
          onClose={onCloseSearchModal}
          existingGameIds={existingGameIds}
        />
      )}

      <ConfirmModal
        isOpen={removeGameConfirm.isOpen}
        title={tr('Remover Jogo', 'Remove Game')}
        message={tr('Tem certeza que deseja remover este jogo da tier list?', 'Are you sure you want to remove this game from the tier list?')}
        confirmText={tr('Sim, remover', 'Yes, remove')}
        cancelText={tr('Cancelar', 'Cancel')}
        isDestructive={true}
        onConfirm={() => {
          if (removeGameConfirm.target) onRemoveGame(removeGameConfirm.target);
          removeGameConfirm.close();
        }}
        onCancel={removeGameConfirm.close}
      />

      <ConfirmModal
        isOpen={removeTierConfirm.isOpen}
        title={tr('Remover Tier', 'Remove Tier')}
        message={tr('Tem certeza que deseja remover este tier? Os jogos nele voltarão para a área de não classificados.', 'Are you sure you want to remove this tier? Its games will return to the unranked pool.')}
        confirmText={tr('Sim, remover', 'Yes, remove')}
        cancelText={tr('Cancelar', 'Cancel')}
        isDestructive={true}
        onConfirm={() => {
          if (removeTierConfirm.target) onRemoveTier(removeTierConfirm.target);
          removeTierConfirm.close();
        }}
        onCancel={removeTierConfirm.close}
      />

      <ConfirmModal
        isOpen={privacyConfirm.isOpen}
        title={tr('Alterar Privacidade', 'Change Privacy')}
        message={
          privacyConfirm.target
            ? tr('Tem certeza que deseja tornar esta Tier List pública? Ela ficará visível para outros usuários.', 'Are you sure you want to make this Tier List public? Other users will be able to view it.')
            : tr('Tem certeza que deseja tornar esta Tier List privada? Apenas você poderá visualizá-la.', 'Are you sure you want to make this Tier List private? Only you will be able to view it.')
        }
        confirmText={tr('Sim, alterar', 'Yes, change')}
        cancelText={tr('Cancelar', 'Cancel')}
        onConfirm={() => {
          if (privacyConfirm.target !== null) onTogglePrivacy(privacyConfirm.target);
          privacyConfirm.close();
        }}
        onCancel={privacyConfirm.close}
      />
    </>
  );
}