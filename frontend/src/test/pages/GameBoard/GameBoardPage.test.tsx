import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import GameBoardPage from '@/pages/GameBoard/GameBoardPage';
import api from '@/services/api';
import { TestQueryProvider } from '@/test/TestRouter';
import type { ExcalidrawCanvasProps } from '@/pages/GameBoard/ExcalidrawCanvas';

vi.mock('@/services/api', () => ({
  API_BASE_URL: 'http://localhost:8000',
  default: {
    get: vi.fn(),
    put: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}));

let latestOnChange: ExcalidrawCanvasProps['onChange'] | null = null;

vi.mock('@/pages/GameBoard/ExcalidrawCanvas', () => ({
  default: ({ onChange }: ExcalidrawCanvasProps) => {
    latestOnChange = onChange;
    return <div data-testid="mock-excalidraw">Excalidraw Canvas</div>;
  },
}));

const mockBoardResponse = {
  user_game_id: 'ug-1',
  game_title: 'Outer Wilds',
  scene_json: {
    elements: [],
    appState: { viewBackgroundColor: '#161822' },
  },
  images_metadata: {},
  images_total_bytes: 0,
  images_quota_bytes: 1024, // 1 KB para facilitar teste de estouro de cota
  version: 1,
  updated_at: '2026-12-26T17:00:00',
};

describe('GameBoardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    latestOnChange = null;
  });

  it('carrega a lousa, salva cena na nuvem e pausa nuvem mantendo exportação ao exceder cota', async () => {
    const user = userEvent.setup();
    vi.mocked(api.get).mockResolvedValueOnce({ data: mockBoardResponse });
    vi.mocked(api.put).mockResolvedValueOnce({
      data: {
        ...mockBoardResponse,
        version: 2,
        scene_json: {
          elements: [{ id: 'el-1', type: 'rectangle' }],
          appState: { viewBackgroundColor: '#161822', gridSize: null },
        },
      },
    });

    render(
      <TestQueryProvider>
        <GameBoardPage userGameId="ug-1" />
      </TestQueryProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Outer Wilds')).toBeInTheDocument();
    });
    expect(await screen.findByTestId('mock-excalidraw')).toBeInTheDocument();

    // 1. Simula adição de um retângulo e clique em Salvar
    latestOnChange?.(
      [
        { id: 'el-1', type: 'rectangle' },
        { id: 'el-del', type: 'text', isDeleted: true },
      ],
      { viewBackgroundColor: '#161822' },
      {},
    );

    await user.click(screen.getByRole('button', { name: /Salvar/i }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith(
        '/user-games/ug-1/board',
        expect.objectContaining({
          scene_json: {
            elements: [{ id: 'el-1', type: 'rectangle' }],
            appState: {
              viewBackgroundColor: '#ffffff',
              gridModeEnabled: true,
              gridSize: 20,
              objectsSnapModeEnabled: true,
            },
          },
        }),
      );
    });

    // 2. Simula imagem maior que a cota de 1 KB: pausa nuvem mas mantém Exportar habilitado
    const largeBase64 = 'A'.repeat(2400);
    latestOnChange?.(
      [{ id: 'img-el', type: 'image', fileId: 'f-big' }],
      { viewBackgroundColor: '#161822' },
      {
        'f-big': {
          id: 'f-big',
          mimeType: 'image/png',
          dataURL: `data:image/png;base64,${largeBase64}`,
          created: Date.now(),
        },
      },
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(/Limite de imagens da nuvem excedido/i);
    expect(screen.getByRole('button', { name: /Salvar/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Exportar/i })).not.toBeDisabled();
  });
});
