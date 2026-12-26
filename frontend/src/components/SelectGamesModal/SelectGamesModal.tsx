import { useState } from 'react';
import { getBestGameCover } from '@/services/media';
import Modal from '@/components/Shared/Modal/Modal';
import Input from '@/components/Shared/Input/Input';
import Button from '@/components/Shared/Button/Button';
import { useI18n } from '@/i18n/useI18n';
import styles from '@/components/SelectGamesModal/SelectGamesModal.module.css';
import type { LibraryGame } from '@/types';
import { Check } from 'lucide-react';

interface Props {
  games: LibraryGame[];
  alreadyInList: Set<string>;
  onConfirm: (selectedIds: string[]) => void;
  onClose: () => void;
}

export default function SelectGamesModal({ games, alreadyInList, onConfirm, onClose }: Props) {
  const { tr } = useI18n();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const filtered = games.filter(
    (g) => !alreadyInList.has(g.game_id) &&
    g.title.toLowerCase().includes(search.toLowerCase())
  );

  const toggleSelect = (gameId: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(gameId)) next.delete(gameId);
      else next.add(gameId);
      return next;
    });
  };

  return (
    <Modal open onClose={onClose} maxWidth="500px" showCloseButton>
      <div className={styles.header}>
        <h3>{tr('Adicionar Jogos à Lista', 'Add Games to List')}</h3>
      </div>

      <div className={styles.searchWrapper}>
        <Input
          type="text"
          aria-label={tr('Pesquisar jogo na biblioteca', 'Search game in library')}
          placeholder={tr('Pesquisar jogo...', 'Search game...')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          autoFocus
        />
      </div>

      <div className={styles.count}>
        {selected.size > 0 && `${selected.size} ${tr('jogo(s) selecionado(s)', 'game(s) selected')}`}
      </div>

      <div className={`${styles.gameList} scrollbar-visualmemory`}>
        {filtered.length === 0 ? (
          <p className={styles.empty}>
            {games.length === alreadyInList.size
              ? tr('Todos os jogos da biblioteca já estão nesta lista.', 'All games in your library are already in this list.')
              : tr('Nenhum jogo encontrado.', 'No games found.')}
          </p>
        ) : (
          filtered.map((game) => {
            const isSelected = selected.has(game.game_id);
            return (
              <button
                type="button"
                key={game.game_id}
                className={`${styles.gameItem} ${isSelected ? styles.gameSelected : ''}`}
                onClick={() => toggleSelect(game.game_id)}
                aria-pressed={isSelected}
                aria-label={`${isSelected ? tr('Desselecionar', 'Deselect') : tr('Selecionar', 'Select')} ${game.title}`}
              >
                {getBestGameCover(game) ? (
                  <img src={getBestGameCover(game)} alt={game.title} className={styles.cover} />
                ) : (
                  <div className={styles.noCover}>
                    {game.title.substring(0, 2).toUpperCase()}
                  </div>
                )}
                <span className={styles.title}>{game.title}</span>
                <div className={`${styles.checkbox} ${isSelected ? styles.checked : ''}`}>
                  {isSelected && <Check aria-hidden="true" size={16} />}
                </div>
              </button>
            );
          })
        )}
      </div>

      <div className={styles.footer}>
        <Button variant="ghost" onClick={onClose}>
          {tr('Cancelar', 'Cancel')}
        </Button>
        <Button
          variant="primary"
          onClick={() => onConfirm(Array.from(selected))}
          disabled={selected.size === 0}
        >
          {tr('Adicionar', 'Add')} {selected.size > 0 ? `(${selected.size})` : ''}
        </Button>
      </div>
    </Modal>
  );
}
