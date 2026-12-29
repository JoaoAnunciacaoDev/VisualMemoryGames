import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Download,
  HardDrive,
  Loader2,
  Save,
  Upload,
} from 'lucide-react';
import Loader from '@/components/Shared/Loader/Loader';
import {
  compressBoardImageBlob,
  dataUrlToBlob,
  estimateDataUrlBytes,
  formatBytes,
} from '@/features/boards/imageCompression';
import {
  boardKeys,
  exportExcalidrawFile,
  rehydrateBoardFiles,
  sanitizeSceneForCloud,
  saveUserGameBoard,
  uploadBoardImage,
  userGameBoardQuery,
  type BoardImageMetadata,
  type ExcalidrawBinaryFile,
} from '@/features/boards/queries';
import { useToast } from '@/hooks/useToast';
import { useI18n } from '@/i18n/useI18n';
import { getApiErrorMessage } from '@/utils/apiError';
import styles from './GameBoardPage.module.css';

const ExcalidrawCanvas = lazy(() => import('./ExcalidrawCanvas'));

type SaveStatus = 'saved' | 'unsaved' | 'saving' | 'quota_exceeded' | 'error';

interface ExcalidrawApiHandle {
  updateScene: (scene: { elements?: unknown[]; appState?: Record<string, unknown> }) => void;
  addFiles: (files: ExcalidrawBinaryFile[]) => void;
}

const AUTO_SAVE_DEBOUNCE_MS = 2000;

export default function GameBoardPage({ userGameId }: { userGameId: string }) {
  const { showToast } = useToast();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const boardQuery = useQuery(userGameBoardQuery(userGameId));

  const [initialFiles, setInitialFiles] = useState<Record<string, ExcalidrawBinaryFile> | null>(
    null,
  );
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [usedBytes, setUsedBytes] = useState(0);

  const elementsRef = useRef<readonly Record<string, unknown>[]>([]);
  const appStateRef = useRef<Record<string, unknown>>({});
  const filesRef = useRef<Record<string, ExcalidrawBinaryFile>>({});
  const uploadedMetaRef = useRef<Record<string, BoardImageMetadata>>({});
  const versionRef = useRef<number>(0);
  const lastSavedSignatureRef = useRef<string>('');
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSavingRef = useRef(false);
  const hydratedBoardIdRef = useRef<string | null>(null);
  const excalidrawApiRef = useRef<ExcalidrawApiHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const board = boardQuery.data;
  const isReadOnly = Boolean(board?.read_only);
  const quotaBytes = board?.images_quota_bytes ?? 10 * 1024 * 1024;

  // Atualiza título da aba do navegador
  useEffect(() => {
    if (!board?.game_title) return;
    const previousTitle = document.title;
    document.title = `Lousa — ${board.game_title} | VisualMemory`;
    return () => {
      document.title = previousTitle;
    };
  }, [board?.game_title]);

  // Reidrata as imagens salvas na nuvem ao abrir a lousa
  useEffect(() => {
    if (!board || hydratedBoardIdRef.current === board.user_game_id) return;
    let cancelled = false;
    hydratedBoardIdRef.current = board.user_game_id;
    uploadedMetaRef.current = { ...board.images_metadata };
    versionRef.current = board.version;
    elementsRef.current = board.scene_json.elements ?? [];
    appStateRef.current = board.scene_json.appState ?? {};
    lastSavedSignatureRef.current = JSON.stringify(
      sanitizeSceneForCloud(elementsRef.current, appStateRef.current),
    );

    void rehydrateBoardFiles(board.images_metadata).then((rehydrated) => {
      if (cancelled) return;
      filesRef.current = rehydrated;
      setUsedBytes(board.images_total_bytes);
      setInitialFiles(rehydrated);
    });

    return () => {
      cancelled = true;
    };
  }, [board]);

  const computeLiveImagesBytes = useCallback(
    (
      elements: readonly Record<string, unknown>[],
      files: Record<string, ExcalidrawBinaryFile>,
    ) => {
      const activeIds = new Set<string>();
      for (const el of elements) {
        if (!el.isDeleted && typeof el.fileId === 'string' && el.fileId) {
          activeIds.add(el.fileId);
        }
      }
      let total = 0;
      for (const fileId of activeIds) {
        const uploaded = uploadedMetaRef.current[fileId];
        if (uploaded) {
          total += uploaded.size_bytes;
        } else if (files[fileId]?.dataURL) {
          total += estimateDataUrlBytes(files[fileId].dataURL);
        }
      }
      return { activeIds, total };
    },
    [],
  );

  const saveToCloud = useCallback(async () => {
    if (!board || isReadOnly || isSavingRef.current) return;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    const elements = elementsRef.current;
    const appState = appStateRef.current;
    const files = filesRef.current;
    const { activeIds } = computeLiveImagesBytes(elements, files);

    // Prepara novas imagens (ainda não enviadas) comprimindo em WebP antes de checar cota final
    const pendingUploads: Array<{ fileId: string; blob: Blob; mimeType: string }> = [];
    let projectedBytes = 0;
    for (const fileId of activeIds) {
      const existing = uploadedMetaRef.current[fileId];
      if (existing) {
        projectedBytes += existing.size_bytes;
      } else if (files[fileId]?.dataURL) {
        const rawBlob = dataUrlToBlob(files[fileId].dataURL);
        const compressed = await compressBoardImageBlob(rawBlob);
        pendingUploads.push({ fileId, blob: compressed.blob, mimeType: compressed.mimeType });
        projectedBytes += compressed.blob.size;
      }
    }

    setUsedBytes(projectedBytes);
    if (projectedBytes > quotaBytes) {
      setSaveStatus('quota_exceeded');
      return;
    }

    isSavingRef.current = true;
    setSaveStatus('saving');

    try {
      for (const item of pendingUploads) {
        const uploaded = await uploadBoardImage({
          userGameId,
          fileId: item.fileId,
          blob: item.blob,
          mimeType: item.mimeType,
        });
        uploadedMetaRef.current[item.fileId] = {
          url: uploaded.url,
          size_bytes: uploaded.size_bytes,
          mime_type: uploaded.mime_type,
        };
      }

      const cleanScene = sanitizeSceneForCloud(elements, appState);
      const saved = await saveUserGameBoard({
        userGameId,
        sceneJson: cleanScene,
        expectedVersion: versionRef.current,
      });

      versionRef.current = saved.version;
      uploadedMetaRef.current = { ...saved.images_metadata };
      lastSavedSignatureRef.current = JSON.stringify(cleanScene);
      setUsedBytes(saved.images_total_bytes);
      setSaveStatus('saved');
      queryClient.setQueryData(boardKeys.forGame(userGameId), saved);
    } catch (error) {
      const statusCode =
        typeof error === 'object' && error !== null && 'response' in error
          ? (error as { response?: { status?: number } }).response?.status
          : undefined;
      if (statusCode === 413) {
        setSaveStatus('quota_exceeded');
        showToast(
          'Limite da nuvem excedido. Exporte o arquivo .excalidraw ou remova imagens para salvar.',
          'error',
        );
      } else {
        setSaveStatus('error');
        showToast(getApiErrorMessage(error, 'Erro ao salvar a lousa na nuvem.'), 'error');
      }
    } finally {
      isSavingRef.current = false;
    }
  }, [board, computeLiveImagesBytes, isReadOnly, queryClient, quotaBytes, showToast, userGameId]);

  const handleCanvasChange = useCallback(
    (
      elements: readonly Record<string, unknown>[],
      appState: Record<string, unknown>,
      files: Record<string, ExcalidrawBinaryFile>,
    ) => {
      if (isReadOnly) return;
      elementsRef.current = elements;
      appStateRef.current = appState;
      filesRef.current = files;

      const { total } = computeLiveImagesBytes(elements, files);
      setUsedBytes(total);

      const nextSignature = JSON.stringify(sanitizeSceneForCloud(elements, appState));
      if (nextSignature === lastSavedSignatureRef.current && total <= quotaBytes) {
        return;
      }

      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }

      if (total > quotaBytes) {
        setSaveStatus('quota_exceeded');
        return;
      }

      setSaveStatus('unsaved');
      saveTimerRef.current = setTimeout(() => {
        void saveToCloud();
      }, AUTO_SAVE_DEBOUNCE_MS);
    },
    [computeLiveImagesBytes, isReadOnly, quotaBytes, saveToCloud],
  );

  // Atalho Ctrl+S / Cmd+S e limpeza de timer
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        void saveToCloud();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [saveToCloud]);

  // Alerta ao fechar aba com alterações pendentes
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (saveStatus === 'unsaved' || saveStatus === 'saving' || saveStatus === 'quota_exceeded') {
        event.preventDefault();
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [saveStatus]);

  const handleExport = () => {
    exportExcalidrawFile(
      board?.game_title ?? 'lousa',
      elementsRef.current,
      appStateRef.current,
      filesRef.current,
    );
    showToast('Arquivo .excalidraw exportado!', 'success');
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        elements?: Record<string, unknown>[];
        appState?: Record<string, unknown>;
        files?: Record<string, ExcalidrawBinaryFile>;
      };
      if (!Array.isArray(parsed.elements)) {
        showToast('Arquivo inválido: não contém elementos de lousa.', 'error');
        return;
      }

      const importedFiles = parsed.files ?? {};
      const apiHandle = excalidrawApiRef.current;
      if (apiHandle) {
        const fileList = Object.values(importedFiles);
        if (fileList.length > 0) {
          apiHandle.addFiles(fileList);
        }
        apiHandle.updateScene({
          elements: parsed.elements,
          appState: parsed.appState,
        });
      }
      elementsRef.current = parsed.elements;
      appStateRef.current = parsed.appState ?? {};
      filesRef.current = { ...filesRef.current, ...importedFiles };
      handleCanvasChange(elementsRef.current, appStateRef.current, filesRef.current);
      showToast('Lousa importada com sucesso!', 'success');
    } catch {
      showToast('Não foi possível ler o arquivo .excalidraw selecionado.', 'error');
    }
  };

  if (boardQuery.isPending || (boardQuery.data && initialFiles === null)) {
    return <Loader message={t('board.loading')} minHeight="100dvh" />;
  }

  if (boardQuery.isError || !board) {
    return (
      <div className={styles.errorContainer}>
        <h2>Não foi possível carregar a lousa</h2>
        <p>Verifique se o jogo ainda está na sua biblioteca e tente novamente.</p>
        <a href="/library" className={styles.backLink}>
          <ArrowLeft aria-hidden="true" size={16} />
          Voltar para Biblioteca
        </a>
      </div>
    );
  }

  const quotaRatio = quotaBytes > 0 ? usedBytes / quotaBytes : 0;
  const quotaClass =
    quotaRatio > 1
      ? styles.quotaExceeded
      : quotaRatio >= 0.8
        ? styles.quotaWarning
        : styles.quotaNormal;

  return (
    <div className={styles.page}>
      <header className={styles.toolbar}>
        <div className={styles.leftGroup}>
          <a href="/library" className={styles.backLink} title={t('board.backLibrary')}>
            <ArrowLeft aria-hidden="true" size={16} />
            <span className={styles.hideOnMobile}>{t('board.backLibrary')}</span>
          </a>
          <h1 className={styles.gameTitle} title={board.game_title}>
            {board.game_title}
          </h1>
        </div>

        <div className={styles.rightGroup}>
          {isReadOnly ? (
            <span className={`${styles.quotaBadge} ${styles.quotaWarning}`}>
              {t('board.readOnlyAdmin')}
            </span>
          ) : (
            <>
              <span
                className={`${styles.quotaBadge} ${quotaClass}`}
                title="Uso de imagens na nuvem desta lousa"
              >
                <HardDrive aria-hidden="true" size={14} />
                <span>
                  {formatBytes(usedBytes)} / {formatBytes(quotaBytes)}
                </span>
              </span>

              <span className={styles.statusIndicator} role="status" aria-live="polite">
                {saveStatus === 'saving' && (
                  <>
                    <Loader2 aria-hidden="true" size={14} className={styles.spinner} />
                    <span>{t('board.saving')}</span>
                  </>
                )}
                {saveStatus === 'saved' && (
                  <>
                    <Check aria-hidden="true" size={14} />
                    <span>{t('board.saved')}</span>
                  </>
                )}
                {saveStatus === 'unsaved' && <span>{t('board.unsaved')}</span>}
                {saveStatus === 'quota_exceeded' && (
                  <span className={styles.statusError}>{t('board.cloudPaused')}</span>
                )}
                {saveStatus === 'error' && (
                  <span className={styles.statusError}>{t('board.saveError')}</span>
                )}
              </span>

              <button
                type="button"
                className={styles.actionBtn}
                onClick={() => void saveToCloud()}
                disabled={saveStatus === 'saving' || saveStatus === 'quota_exceeded'}
                title="Salvar na nuvem (Ctrl+S)"
              >
                <Save aria-hidden="true" size={15} />
                <span className={styles.hideOnMobile}>{t('board.save')}</span>
              </button>
            </>
          )}

          <button
            type="button"
            className={styles.actionBtn}
            onClick={handleExport}
            title="Exportar arquivo .excalidraw (backup local)"
          >
            <Download aria-hidden="true" size={15} />
            <span className={styles.hideOnMobile}>{t('board.export')}</span>
          </button>

          {!isReadOnly && (
            <button
              type="button"
              className={styles.actionBtn}
              onClick={() => fileInputRef.current?.click()}
              title="Importar arquivo .excalidraw"
            >
              <Upload aria-hidden="true" size={15} />
              <span className={styles.hideOnMobile}>{t('board.import')}</span>
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".excalidraw,.json,application/json"
            className={styles.hiddenInput}
            onChange={(event) => void handleImportFile(event)}
          />
        </div>
      </header>

      {saveStatus === 'quota_exceeded' && (
        <div className={styles.quotaBanner} role="alert">
          <AlertTriangle aria-hidden="true" size={16} />
          <span>
            Limite de imagens da nuvem excedido ({formatBytes(usedBytes)} /{' '}
            {formatBytes(quotaBytes)}). Você pode continuar editando normalmente e clicar em{' '}
            <strong>Exportar</strong> para baixar o arquivo <code>.excalidraw</code>, ou remover
            imagens para voltar a salvar na nuvem.
          </span>
        </div>
      )}

      <div className={styles.canvasContainer}>
        <Suspense fallback={<Loader message="Carregando ferramentas da lousa..." minHeight="80dvh" />}>
          <ExcalidrawCanvas
            initialElements={board.scene_json.elements ?? []}
            initialAppState={board.scene_json.appState}
            initialFiles={initialFiles ?? {}}
            readOnly={isReadOnly}
            onChange={handleCanvasChange}
            onApiReady={(apiHandle) => {
              excalidrawApiRef.current = apiHandle;
            }}
          />
        </Suspense>
      </div>
    </div>
  );
}
