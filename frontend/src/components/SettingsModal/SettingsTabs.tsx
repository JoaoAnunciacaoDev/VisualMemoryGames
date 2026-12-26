import { useI18n } from '@/i18n/useI18n';
import type { SettingsTab } from './settingsTypes';
import styles from './SettingsModal.module.css';

interface SettingsTabsProps {
  activeTab: SettingsTab;
  disabled: boolean;
  onChange: (tab: SettingsTab) => void;
}

export default function SettingsTabs({ activeTab, disabled, onChange }: SettingsTabsProps) {
  const { tr } = useI18n();
  const tabs: { id: SettingsTab; label: string }[] = [
    { id: 'profile', label: tr('Nome de Usuário', 'Username') },
    { id: 'password', label: tr('Alterar Senha', 'Change Password') },
    { id: 'deactivate', label: tr('Excluir Conta', 'Delete Account') },
    { id: 'integrations', label: tr('Integrações', 'Integrations') },
  ];

  return (
    <div className={styles.tabs} role="tablist" aria-label={tr('Configurações de conta', 'Account settings')}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={activeTab === tab.id}
          className={`${styles.tabButton} ${activeTab === tab.id ? styles.activeTab : ''}`}
          onClick={() => onChange(tab.id)}
          disabled={disabled}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
