import { useI18n } from '@/i18n/useI18n';
import type { TranslationKey } from '@/i18n/translations';
import styles from '@/pages/Library/Library.module.css';
import type { LibraryTab } from '@/pages/Library/Library.types';

interface Props {
  activeTab: LibraryTab;
  onChange: (tab: LibraryTab) => void;
}

const TABS: Array<{ key: LibraryTab; labelKey: TranslationKey }> = [
  { key: 'library', labelKey: 'library.tab.myGames' },
  { key: 'search', labelKey: 'library.tab.search' },
  { key: 'lists', labelKey: 'library.tab.lists' },
];

export default function LibraryTabs({ activeTab, onChange }: Props) {
  const { t } = useI18n();
  return (
    <div className={styles.tabs} role="tablist" aria-label="Seções da biblioteca">
      {TABS.map((tab) => (
        <button
          key={tab.key}
          type="button"
          role="tab"
          aria-selected={activeTab === tab.key}
          className={`${styles.tab} ${activeTab === tab.key ? styles.activeTab : ''}`}
          onClick={() => onChange(tab.key)}
        >
          {t(tab.labelKey)}
        </button>
      ))}
    </div>
  );
}