import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@/i18n/I18nProvider';
import { useI18n } from '@/i18n/useI18n';

function Probe() {
  const { locale, toggleLocale, t, steamLanguage, excalidrawLangCode } = useI18n();
  return (
    <div>
      <span data-testid="locale">{locale}</span>
      <span data-testid="label">{t('nav.library')}</span>
      <span data-testid="steam">{steamLanguage}</span>
      <span data-testid="excalidraw">{excalidrawLangCode}</span>
      <button type="button" onClick={toggleLocale}>Toggle</button>
    </div>
  );
}

describe('I18nProvider', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('alterna entre pt-BR e en e persiste no localStorage', async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );

    expect(screen.getByTestId('locale')).toHaveTextContent('pt-BR');
    expect(screen.getByTestId('label')).toHaveTextContent('Biblioteca');
    expect(screen.getByTestId('steam')).toHaveTextContent('brazilian');
    expect(screen.getByTestId('excalidraw')).toHaveTextContent('pt-BR');

    await user.click(screen.getByRole('button', { name: 'Toggle' }));

    expect(screen.getByTestId('locale')).toHaveTextContent('en');
    expect(screen.getByTestId('label')).toHaveTextContent('Library');
    expect(screen.getByTestId('steam')).toHaveTextContent('english');
    expect(screen.getByTestId('excalidraw')).toHaveTextContent('en');
    expect(window.localStorage.getItem('visualmemory-locale')).toBe('en');
  });
});
