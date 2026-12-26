import { useEffect, useState, type SyntheticEvent } from 'react';
import { useI18n } from '@/i18n/useI18n';

export interface AuthFormProps {
  onLogin: (username: string, password: string, rememberMe: boolean) => Promise<void>;
  onRegisterInitiate: (username: string, email: string, password: string) => Promise<void>;
  onRegisterConfirm: (username: string, email: string, password: string, code: string) => Promise<void>;
  onPasswordResetInitiate: (email: string) => Promise<void>;
  onPasswordResetConfirm: (email: string, code: string, newPassword: string) => Promise<void>;
  error: string;
  clearError: () => void;
}

export type AuthStep = 'login' | 'register' | 'verify' | 'reset_password_initiate' | 'reset_password_confirm';

export function useAuthForm(actions: AuthFormProps) {
  const { tr } = useI18n();
  const [step, setStep] = useState<AuthStep>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((current) => current - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const run = async (action: () => Promise<void>) => {
    actions.clearError();
    setIsSubmitting(true);
    try { await action(); } catch { /* Error state is owned by the parent. */ }
    finally { setIsSubmitting(false); }
  };

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    await run(async () => {
      if (step === 'login') await actions.onLogin(username, password, rememberMe);
      else if (step === 'register') { await actions.onRegisterInitiate(username, email, password); setStep('verify'); }
      else if (step === 'verify') { await actions.onRegisterConfirm(username, email, password, code); setCode(''); setStep('login'); }
      else if (step === 'reset_password_initiate') { await actions.onPasswordResetInitiate(email); setStep('reset_password_confirm'); }
      else { await actions.onPasswordResetConfirm(email, code, password); setPassword(''); setCode(''); setStep('login'); }
    });
  };

  const resendCode = async () => {
    if (resendCooldown > 0 || isSubmitting) return;
    await run(async () => {
      if (step === 'verify') await actions.onRegisterInitiate(username, email, password);
      else if (step === 'reset_password_confirm') await actions.onPasswordResetInitiate(email);
      setResendCooldown(60);
    });
  };

  const toggleMode = () => {
    actions.clearError();
    setCode('');
    setStep((current) => {
      if (current === 'login') return 'register';
      if (current === 'register' || current === 'verify') return current === 'register' ? 'login' : 'register';
      return current === 'reset_password_initiate' ? 'login' : 'reset_password_initiate';
    });
  };

  const stepContent: Record<AuthStep, { title: string; toggle: string; submit: string }> = {
    login: { title: tr('Entrar no VisualMemory', 'Sign in to VisualMemory'), toggle: tr('Não tem conta? Registre-se', "Don't have an account? Sign up"), submit: tr('Entrar', 'Sign In') },
    register: { title: tr('Criar nova conta', 'Create new account'), toggle: tr('Já tem conta? Faça login', 'Already have an account? Sign in'), submit: tr('Enviar Código', 'Send Code') },
    verify: { title: tr('Verificação de E-mail', 'Email Verification'), toggle: tr('Voltar para dados de cadastro', 'Back to sign up details'), submit: tr('Confirmar Código', 'Verify Code') },
    reset_password_initiate: { title: tr('Recuperar Senha', 'Reset Password'), toggle: tr('Voltar para o login', 'Back to sign in'), submit: tr('Enviar Código', 'Send Code') },
    reset_password_confirm: { title: tr('Redefinir Senha', 'Set New Password'), toggle: tr('Voltar para envio de e-mail', 'Back to email step'), submit: tr('Redefinir Senha', 'Reset Password') },
  };

  return {
    step, setStep, username, setUsername, email, setEmail, password, setPassword,
    code, setCode, rememberMe, setRememberMe, isSubmitting, resendCooldown,
    content: stepContent[step], submit, resendCode, toggleMode,
  };
}
