import type { FormEvent } from 'react';
import { Button, Input } from '@/components/Shared';
import { useI18n } from '@/i18n/useI18n';
import styles from './SettingsModal.module.css';

interface PasswordSettingsFormProps {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  isSubmitting: boolean;
  onCurrentPasswordChange: (value: string) => void;
  onNewPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export default function PasswordSettingsForm({
  currentPassword,
  newPassword,
  confirmPassword,
  isSubmitting,
  onCurrentPasswordChange,
  onNewPasswordChange,
  onConfirmPasswordChange,
  onSubmit,
}: PasswordSettingsFormProps) {
  const { tr } = useI18n();
  return (
    <form onSubmit={onSubmit} className={styles.form}>
      <p className={styles.helpText}>
        {tr(
          'Para sua segurança, informe sua senha atual para definir a nova senha forte.',
          'For your security, enter your current password to set a new strong password.',
        )}
      </p>
      <label className={styles.label}>
        {tr('Senha Atual', 'Current Password')}
        <Input
          type="password"
          placeholder={tr('Sua senha atual', 'Your current password')}
          value={currentPassword}
          onChange={(event) => onCurrentPasswordChange(event.target.value)}
          required
          disabled={isSubmitting}
        />
      </label>
      <label className={styles.label}>
        {tr('Nova Senha', 'New Password')}
        <Input
          type="password"
          placeholder={tr('Nova senha forte', 'New strong password')}
          value={newPassword}
          onChange={(event) => onNewPasswordChange(event.target.value)}
          required
          disabled={isSubmitting}
        />
      </label>
      <label className={styles.label}>
        {tr('Confirmar Nova Senha', 'Confirm New Password')}
        <Input
          type="password"
          placeholder={tr('Repita a nova senha', 'Repeat the new password')}
          value={confirmPassword}
          onChange={(event) => onConfirmPasswordChange(event.target.value)}
          required
          disabled={isSubmitting}
        />
      </label>
      <Button type="submit" disabled={isSubmitting} fullWidth>
        {isSubmitting ? tr('Alterando...', 'Updating...') : tr('Alterar Senha', 'Change Password')}
      </Button>
    </form>
  );
}
