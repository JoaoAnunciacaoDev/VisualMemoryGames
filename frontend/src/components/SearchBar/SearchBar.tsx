import { useState, SyntheticEvent } from 'react';
import { Plus } from 'lucide-react';
import Button from '@/components/Shared/Button/Button';
import Input from '@/components/Shared/Input/Input';
import { useI18n } from '@/i18n/useI18n';
import styles from '@/components/SearchBar/SearchBar.module.css';

interface Props {
  onSearch: (query: string) => void;
  isSearching: boolean;
  onManualAdd?: () => void;
}

export default function SearchBar({ onSearch, isSearching, onManualAdd }: Props) {
  const { tr } = useI18n();
  const [query, setQuery] = useState('');

  const handleSubmit = (e: SyntheticEvent) => {
    e.preventDefault();
    if (query.trim()) onSearch(query);
  };

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      <Input
        aria-label={tr('Pesquisar jogo online', 'Search game online')}
        placeholder={tr('Busque um jogo Online...', 'Search for a game online...')}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <Button type="submit" disabled={isSearching}>
        {isSearching ? tr('Buscando...', 'Searching...') : tr('Pesquisar', 'Search')}
      </Button>
      {onManualAdd && (
        <Button type="button" variant="primary" onClick={onManualAdd} style={{ whiteSpace: 'nowrap' }}>
          <Plus aria-hidden="true" size={16} /> {tr('Adicionar Manualmente', 'Add Manually')}
        </Button>
      )}
    </form>
  );
}
