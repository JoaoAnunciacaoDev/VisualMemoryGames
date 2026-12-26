import { useEffect, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Button } from '@/components/Shared';
import { useI18n } from '@/i18n/useI18n';
import styles from './NotFound.module.css';

export default function NotFound() {
  const { tr } = useI18n();
  const navigate = useNavigate();
  const [countdown, setCountdown] = useState(5);

  useEffect(() => {
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          navigate({ to: '/', replace: true });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [navigate]);

  return (
    <div className={styles.container}>
      <div className={styles.glassCard}>
        <h1 className={styles.errorCode}>404</h1>
        <h2 className={styles.title}>{tr('Página Não Encontrada', 'Page Not Found')}</h2>
        <p className={styles.message}>
          {tr(
            'Ops! O caminho que você tentou acessar não existe ou foi movido.',
            'Oops! The path you tried to access does not exist or has been moved.',
          )}
        </p>
        <p className={styles.countdown}>
          {tr('Redirecionando para a página inicial em', 'Redirecting to home page in')}{' '}
          <strong>{countdown}</strong> {tr('segundos...', 'seconds...')}
        </p>
        <Button variant="primary" onClick={() => navigate({ to: '/', replace: true })} className={styles.button}>
          {tr('Voltar para a Home', 'Back to Home')}
        </Button>
      </div>
    </div>
  );
}
