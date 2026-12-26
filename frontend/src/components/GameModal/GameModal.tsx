import Modal from '@/components/Shared/Modal/Modal';
import Button from '@/components/Shared/Button/Button';
import { useI18n } from '@/i18n/useI18n';
import type { GameDisplay } from '@/types';
import styles from '@/components/GameModal/GameModal.module.css';
import { CalendarDays, Gamepad2, Monitor } from 'lucide-react';

interface Props {
  game: GameDisplay | null;
  isAdded?: boolean;
  isAdding?: boolean;
  onClose: () => void;
  onAdd?: () => void;
  onRemove?: () => void;
}

export default function GameModal({ game, isAdded, isAdding = false, onClose, onAdd, onRemove }: Props) {
  const { tr } = useI18n();
  if (!game) return null;

  return (
    <Modal open onClose={onClose} maxWidth="480px" showCloseButton>
      {game.coverUrl && (
        <img src={game.coverUrl} alt={game.title} className={styles.cover} />
      )}

      <div className={styles.content}>
        <h2 className={styles.title}>{game.title}</h2>
        {game.releaseYear && <p className={styles.meta}><CalendarDays aria-hidden="true" size={16} /> {game.releaseYear}</p>}
        {game.genres.length > 0 && <p className={styles.meta}><Gamepad2 aria-hidden="true" size={16} /> {game.genres.join(', ')}</p>}
        {game.platforms.length > 0 && <p className={styles.meta}><Monitor aria-hidden="true" size={16} /> {game.platforms.join(', ')}</p>}

        <div className={styles.actions}>
          {isAdded && onRemove ? (
            <Button
              variant="ghost"
              fullWidth
              className={styles.removeButton}
              onClick={onRemove}
            >
              {tr('Remover da Biblioteca', 'Remove from Library')}
            </Button>
          ) : onAdd ? (
            <Button variant="primary" fullWidth onClick={onAdd} disabled={isAdding}>
              {isAdding ? tr('Adicionando...', 'Adding...') : tr('Adicionar à Biblioteca', 'Add to Library')}
            </Button>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
