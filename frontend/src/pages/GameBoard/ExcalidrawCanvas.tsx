import { Excalidraw } from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';
import type { ExcalidrawBinaryFile } from '@/features/boards/queries';

export interface ExcalidrawCanvasProps {
  initialElements: Record<string, unknown>[];
  initialAppState?: Record<string, unknown>;
  initialFiles: Record<string, ExcalidrawBinaryFile>;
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
  onChange,
  onApiReady,
}: ExcalidrawCanvasProps) {
  return (
    <Excalidraw
      theme="dark"
      langCode="pt-BR"
      initialData={{
        elements: initialElements as never,
        appState: {
          viewBackgroundColor: '#161822',
          ...(initialAppState ?? {}),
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
