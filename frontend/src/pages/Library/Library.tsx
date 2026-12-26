import { Button, Loader } from '@/components/Shared';
import { useI18n } from '@/i18n/useI18n';
import LibraryDialogs from './LibraryDialogs';
import LibraryTabContent from './LibraryTabContent';
import LibraryTabs from './LibraryTabs';
import { useLibraryPageController } from './useLibraryPageController';
import styles from './Library.module.css';

export default function Library() {
  const { tr } = useI18n();
  const controller = useLibraryPageController();
  if (controller.loading) return <Loader message={tr('Carregando biblioteca...', 'Loading library...')} />;

  return (
    <div className={styles.page}>
      {controller.libraryError && (
        <div className={styles.emptyState} role="alert">
          <p>{controller.libraryError}</p>
          <Button variant="ghost" onClick={controller.loadLibrary}>{tr('Tentar novamente', 'Try again')}</Button>
        </div>
      )}
      <header className={styles.header}><h2 className={styles.heading}>{tr('Minha Biblioteca', 'My Library')}</h2></header>
      {controller.loadingMore && (
        <p className={styles.progressiveLoading} aria-live="polite">
          {tr('Carregando o restante da biblioteca…', 'Loading the rest of your library…')}
        </p>
      )}
      <LibraryTabs activeTab={controller.activeTab} onChange={controller.setActiveTab} />
      <LibraryTabContent controller={controller} />
      <LibraryDialogs controller={controller} />
    </div>
  );
}
