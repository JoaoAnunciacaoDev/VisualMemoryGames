import { Excalidraw } from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';
import type { ExcalidrawBinaryFile } from '@/features/boards/queries';
import { useI18n } from '@/i18n/useI18n';

export interface ExcalidrawCanvasProps {
  initialElements: Record<string, unknown>[];
  initialAppState?: Record<string, unknown>;
  initialFiles: Record<string, ExcalidrawBinaryFile>;
  readOnly?: boolean;
  onChange: (
    elements: readonly Record<string, unknown>[],
    appState: Record<string, unknown>,
    files: Record<string, ExcalidrawBinaryFile>,
  ) => void;
  onApiReady?: (api: {
    updateScene: (scene: { elements?: unknown[]; appState?: Record<string, unknown> }) => void;
    addFiles: (files: ExcalidrawBinaryFile[]) => void;
  }) => void;
}

export default function ExcalidrawCanvas({
  initialElements,
  initialAppState,
  initialFiles,
  readOnly = false,
  onChange,
  onApiReady,
}: ExcalidrawCanvasProps) {
  const { excalidrawLangCode } = useI18n();
  // No tema escuro do Excalidraw, o canvas aplica filtro de inversão:
  // '#ffffff' vira fundo escuro (#121212), enquanto cores escuras como '#161822' ficariam claras.
  const rawBg = initialAppState?.viewBackgroundColor;
  const normalizedBg =
    typeof rawBg === 'string' && rawBg.toLowerCase() !== '#161822'
      ? rawBg
      : '#ffffff';

  return (
    <Excalidraw
      theme="dark"
      langCode={excalidrawLangCode}
      viewModeEnabled={readOnly}
      gridModeEnabled={
        typeof initialAppState?.gridModeEnabled === 'boolean'
          ? initialAppState.gridModeEnabled
          : true
      }
      objectsSnapModeEnabled={
        typeof initialAppState?.objectsSnapModeEnabled === 'boolean'
          ? initialAppState.objectsSnapModeEnabled
          : true
      }
      initialData={{
        elements: initialElements as never,
        appState: {
          gridSize: 20,
          gridModeEnabled: true,
          objectsSnapModeEnabled: true,
          ...(initialAppState ?? {}),
          viewBackgroundColor: normalizedBg,
        } as never,
        files: initialFiles as never,
      }}
      excalidrawAPI={(api) => {
        if (api && onApiReady) {
          onApiReady(api as never);
        }
      }}
      onChange={(elements, appState, files) => {
        onChange(
          elements as unknown as readonly Record<string, unknown>[],
          appState as unknown as Record<string, unknown>,
          files as unknown as Record<string, ExcalidrawBinaryFile>,
        );
      }}
      UIOptions={{
        canvasActions: {
          saveToActiveFile: false,
          loadScene: false,
          export: { saveFileToDisk: true },
        },
      }}
    />
  );
}
