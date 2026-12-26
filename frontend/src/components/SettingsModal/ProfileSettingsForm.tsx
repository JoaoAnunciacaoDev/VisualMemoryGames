import type { FormEvent } from 'react';
import { Button, Input } from '@/components/Shared';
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
      <div className={styles.visibilityToggle}>
        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={isPublic}
            onChange={(event) => onVisibilityChange(event.target.checked)}
            disabled={isSubmitting}
          />
          <span>Tornar meu perfil público</span>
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
          <span>Permitir que outros usuários vejam minhas sessões</span>
        </label>

        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={achievementsPublic}
            onChange={(event) => onAchievementsPublicChange(event.target.checked)}
            disabled={isSubmitting}
          />
          <span>Permitir que outros usuários vejam minhas conquistas</span>
        </label>
        <p className={styles.helpTextSmall}>
          Suas lousas digitais permanecem sempre privadas.
        </p>
      </div>
      <Button type="submit" disabled={isSubmitting} fullWidth>
        {isSubmitting ? 'Salvando...' : 'Salvar Alterações'}
      </Button>
    </form>
  );
}
