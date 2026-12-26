import type { FormEvent } from 'react';
import { Button, Input } from '@/components/Shared';
import { useI18n } from '@/i18n/useI18n';
import styles from './SettingsModal.module.css';

interface DeactivateSettingsFormProps {
  password: string;
  isSubmitting: boolean;
  onPasswordChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export default function DeactivateSettingsForm({
  password,
  isSubmitting,
  onPasswordChange,
  onSubmit,
}: DeactivateSettingsFormProps) {
  const { tr } = useI18n();
  return (
    <form onSubmit={onSubmit} className={styles.form}>
      <div className={styles.alertBox}>
        <strong>{tr('Atenção:', 'Warning:')}</strong>
        <p>
          {tr(
            'Ao solicitar a exclusão, sua conta e biblioteca ficarão indisponíveis e ocultas. Você terá um período de carência de 15 dias para reativar sua conta simplesmente fazendo login novamente. Após os 15 dias, a conta e todos os dados associados serão apagados permanentemente.',
            'When requesting deletion, your account and library will become unavailable and hidden. You will have a 15-day grace period to reactivate your account simply by logging in again. After 15 days, your account and all associated data will be permanently deleted.',
          )}
        </p>
      </div>
      <label className={styles.label}>
        {tr('Para confirmar, insira sua senha:', 'To confirm, enter your password:')}
        <Input
          type="password"
          placeholder={tr('Sua senha', 'Your password')}
          value={password}
          onChange={(event) => onPasswordChange(event.target.value)}
          required
          disabled={isSubmitting}
        />
      </label>
      <Button
        type="submit"
        variant="ghost"
        className={styles.dangerButton}
        disabled={isSubmitting}
        fullWidth
      >
        {isSubmitting ? tr('Processando...', 'Processing...') : tr('Solicitar Exclusão de Conta', 'Request Account Deletion')}
      </Button>
    </form>
  );
}
