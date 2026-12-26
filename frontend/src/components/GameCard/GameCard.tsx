import { useState, type MouseEvent, type KeyboardEvent } from 'react';
import Card from '@/components/Shared/Card/Card';
import Button from '@/components/Shared/Button/Button';
import { useI18n } from '@/i18n/useI18n';
import styles from '@/components/GameCard/GameCard.module.css';
import { Check, X } from 'lucide-react';

interface Props {
  title: string;
  coverUrl: string | null;
  releaseYear: number | null;
  isAdded: boolean;
  isAdding?: boolean;
  onAdd: () => void;
  onRemove: () => void;
  onClick: () => void;
}

export default function GameCard({
  title,
  coverUrl,
  releaseYear,
  isAdded,
  isAdding = false,
  onAdd,
  onRemove,
  onClick,
}: Props) {
  const { t } = useI18n();
  const [isHoveringButton, setIsHoveringButton] = useState(false);

  const handleButtonClick = (e: MouseEvent) => {
    e.stopPropagation();
    if (isAdding) return;
    if (isAdded) {
      onRemove();
    } else {
      onAdd();
    }
  };

  const buttonVariant = isAdded
    ? isHoveringButton
      ? 'ghost'
      : 'success'
    : 'primary';

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onClick();
    }
  };

  return (
    <Card
      className={styles.gameCard}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      aria-label={`Ver detalhes de ${title}`}
    >
      <div className={styles.imageWrapper}>
        {coverUrl ? (
          <img src={coverUrl} alt={title} className={styles.cover} />
        ) : (
          <div className={styles.coverFallback}>Sem Imagem</div>
        )}
      </div>
      <div className={styles.info}>
        <h3 className={styles.title}>{title}</h3>
        {releaseYear && <p className={styles.meta}>{releaseYear}</p>}
        <Button
          variant={buttonVariant}
          fullWidth
          disabled={isAdding}
          onClick={handleButtonClick}
          onMouseEnter={() => setIsHoveringButton(true)}
          onMouseLeave={() => setIsHoveringButton(false)}
        >
          {isAdded && (isHoveringButton ? <X aria-hidden="true" size={16} /> : <Check aria-hidden="true" size={16} />)}
          {isAdding
            ? t('library.adding')
            : isAdded
              ? (isHoveringButton ? t('library.remove') : t('library.added'))
              : t('library.add')}
        </Button>
      </div>
    </Card>
  );
}
