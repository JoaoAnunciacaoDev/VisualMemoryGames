import type { FormEvent } from 'react';
import { Button, Input } from '@/components/Shared';
import type { Locale } from '@/i18n/translations';
import { useI18n } from '@/i18n/useI18n';
import styles from './SettingsModal.module.css';

interface ProfileSettingsFormProps {
  username: string;
  isPublic: boolean;
  sessionsPublic: boolean;
  achievementsPublic: boolean;
  isSubmitting: boolean;
  onUsernameChange: (value: string) => void;
  onVisibilityChange: (value: boolean) => void;
  onSessionsPublicChange: (value: boolean) => void;
  onAchievementsPublicChange: (value: boolean) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export default function ProfileSettingsForm({
  username,
  isPublic,
  sessionsPublic,
  achievementsPublic,
  isSubmitting,
  onUsernameChange,
  onVisibilityChange,
  onSessionsPublicChange,
  onAchievementsPublicChange,
  onSubmit,
}: ProfileSettingsFormProps) {
  const { locale, setLocale, t } = useI18n();

  return (
    <form onSubmit={onSubmit} className={styles.form}>
      <p className={styles.helpText}>
        Escolha um novo nome de usuário único para sua conta.
      </p>
      <label className={styles.label}>
        Novo Nome de Usuário
        <Input
          placeholder="Ex: novo_usuario"
          value={username}
          onChange={(event) => onUsernameChange(event.target.value)}
          required
          disabled={isSubmitting}
          maxLength={30}
        />
      </label>

      <label className={styles.label}>
        {t('settings.language')}
        <select
          value={locale}
          onChange={(event) => setLocale(event.target.value as Locale)}
          disabled={isSubmitting}
          style={{
            padding: '10px',
            borderRadius: '6px',
            background: 'var(--input-bg, rgba(0,0,0,0.2))',
            border: '1px solid var(--input-border, rgba(255,234,204,0.15))',
            color: 'var(--text)',
          }}
        >
          <option value="pt-BR">Português (Brasil)</option>
          <option value="en">English</option>
        </select>
      </label>

      <div className={styles.visibilityToggle}>
        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={isPublic}
            onChange={(event) => onVisibilityChange(event.target.checked)}
            disabled={isSubmitting}
          />
          <span>{t('settings.publicProfile')}</span>
        </label>
        <p className={styles.helpTextSmall}>
          Perfis públicos podem ser encontrados na aba Social e seus seguidores verão suas
          atividades.
        </p>

        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={sessionsPublic}
            onChange={(event) => onSessionsPublicChange(event.target.checked)}
            disabled={isSubmitting}
          />
          <span>{t('settings.publicSessions')}</span>
        </label>

        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={achievementsPublic}
            onChange={(event) => onAchievementsPublicChange(event.target.checked)}
            disabled={isSubmitting}
          />
          <span>{t('settings.publicAchievements')}</span>
        </label>
        <p className={styles.helpTextSmall}>
          {t('settings.boardsPrivateHint')}
        </p>
      </div>
      <Button type="submit" disabled={isSubmitting} fullWidth>
        {isSubmitting ? t('settings.saving') : t('settings.saveChanges')}
      </Button>
    </form>
  );
}
