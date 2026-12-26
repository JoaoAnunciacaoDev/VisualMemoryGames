import { Input } from '@/components/Shared';
import { useI18n } from '@/i18n/useI18n';
import type { useAuthForm } from './useAuthForm';
import styles from './AuthForm.module.css';

type Controller = ReturnType<typeof useAuthForm>;

function CodeResend({ controller }: { controller: Controller }) {
  const { tr } = useI18n();
  return (
    <button type="button" className={styles.resendButton} onClick={controller.resendCode} disabled={controller.resendCooldown > 0 || controller.isSubmitting}>
      {controller.resendCooldown > 0 ? `${tr('Reenviar código em', 'Resend code in')} ${controller.resendCooldown}s` : tr('Reenviar código', 'Resend code')}
    </button>
  );
}

export default function AuthFormFields({ controller, clearError }: { controller: Controller; clearError: () => void }) {
  const { tr } = useI18n();
  if (controller.step === 'login' || controller.step === 'register') {
    return (
      <>
        <Input placeholder={controller.step === 'login' ? tr('Username ou E-mail', 'Username or Email') : tr('Username', 'Username')} value={controller.username} onChange={(event) => controller.setUsername(event.target.value)} required disabled={controller.isSubmitting} maxLength={controller.step === 'register' ? 30 : undefined} />
        {controller.step === 'register' && <Input type="email" placeholder={tr('E-mail', 'Email')} value={controller.email} onChange={(event) => controller.setEmail(event.target.value)} required disabled={controller.isSubmitting} />}
        <Input type="password" placeholder={tr('Senha', 'Password')} value={controller.password} onChange={(event) => controller.setPassword(event.target.value)} required disabled={controller.isSubmitting} />
        {controller.step === 'login' && (
          <div className={styles.loginOptions}>
            <label className={styles.rememberMeLabel}><input type="checkbox" checked={controller.rememberMe} onChange={(event) => controller.setRememberMe(event.target.checked)} disabled={controller.isSubmitting} className={styles.rememberMeCheckbox} />{tr('Mantenha-me conectado', 'Keep me signed in')}</label>
            <button type="button" className={styles.forgotPasswordButton} onClick={() => { clearError(); controller.setStep('reset_password_initiate'); }} disabled={controller.isSubmitting}>{tr('Esqueci minha senha', 'Forgot password')}</button>
          </div>
        )}
      </>
    );
  }
  if (controller.step === 'reset_password_initiate') return <><p className={styles.infoText}>{tr('Informe o e-mail cadastrado na sua conta para enviarmos o código de redefinição de senha.', 'Enter your account email so we can send a password reset code.')}</p><Input type="email" placeholder={tr('Seu e-mail', 'Your email')} value={controller.email} onChange={(event) => controller.setEmail(event.target.value)} required disabled={controller.isSubmitting} /></>;
  const resetting = controller.step === 'reset_password_confirm';
  return (
    <>
      <p className={styles.infoText}>
        {resetting
          ? tr('Enviamos um código de redefinição de senha para o e-mail:', 'We sent a password reset code to:')
          : tr('Enviamos um código de verificação para o e-mail:', 'We sent a verification code to:')}
        <br /><strong>{controller.email}</strong>.<br />
        {resetting
          ? tr('Insira o código de 6 dígitos e defina sua nova senha abaixo.', 'Enter the 6-digit code and set your new password below.')
          : tr('Insira o código de 6 dígitos para confirmar sua conta.', 'Enter the 6-digit code to verify your account.')}
      </p>
      <Input placeholder={tr('Código de 6 dígitos', '6-digit code')} value={controller.code} onChange={(event) => controller.setCode(event.target.value.replace(/\D/g, ''))} maxLength={6} required disabled={controller.isSubmitting} />
      {resetting && <Input type="password" placeholder={tr('Nova Senha', 'New Password')} value={controller.password} onChange={(event) => controller.setPassword(event.target.value)} required disabled={controller.isSubmitting} />}
      <CodeResend controller={controller} />
    </>
  );
}
