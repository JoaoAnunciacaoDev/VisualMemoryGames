import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Menu, X } from 'lucide-react';
import { Button } from '@/components/Shared';
import {
  validateAdminSearch,
  validateLibrarySearch,
  validateSocialSearch,
} from '@/app/search';
import { useI18n } from '@/i18n/useI18n';
import styles from './Header.module.css';

export default function HeaderNavigation({ isAdmin }: { isAdmin: boolean }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const navigateFromMenu = (navigateToPage: () => void) => {
    setMenuOpen(false);
    navigateToPage();
  };

  return (
    <div className={styles.navigationContainer}>
      <button
        type="button"
        className={styles.mobileMenuButton}
        aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
        aria-expanded={menuOpen}
        aria-controls="primary-navigation-links"
        onClick={() => setMenuOpen((current) => !current)}
      >
        {menuOpen ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
      </button>

      <div
        id="primary-navigation-links"
        className={`${styles.navLinks} ${menuOpen ? styles.navLinksOpen : ''}`}
      >
        <Button
          variant="ghost"
          onClick={() =>
            navigateFromMenu(() => {
              void navigate({ to: '/library', search: validateLibrarySearch({}) });
            })
          }
        >
          {t('nav.library')}
        </Button>
        <Button
          variant="ghost"
          onClick={() => navigateFromMenu(() => { void navigate({ to: '/tierlists' }); })}
        >
          {t('nav.tierlists')}
        </Button>
        <Button
          variant="ghost"
          onClick={() => navigateFromMenu(() => { void navigate({ to: '/recommendations' }); })}
        >
          {t('nav.recommendations')}
        </Button>
        <Button
          variant="ghost"
          onClick={() =>
            navigateFromMenu(() => {
              void navigate({ to: '/social', search: validateSocialSearch({}) });
            })
          }
        >
          {t('nav.social')}
        </Button>
        {isAdmin && (
          <Button
            variant="ghost"
            onClick={() =>
              navigateFromMenu(() => {
                void navigate({ to: '/admin', search: validateAdminSearch({}) });
              })
            }
          >
            {t('nav.admin')}
          </Button>
        )}
      </div>
    </div>
  );
}
