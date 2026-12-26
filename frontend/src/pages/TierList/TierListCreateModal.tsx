import { useForm } from '@tanstack/react-form';
import { Modal, Button, Input } from '@/components/Shared';
import { useI18n } from '@/i18n/useI18n';
import styles from '@/pages/TierList/TierList.module.css';
import type { CustomList } from '@/types';
import {
  tierListCreateSchema,
  type TierListCreateValues,
  type TierListGameSource,
} from '@/features/tierlists/types';

export type { TierListCreateValues } from '@/features/tierlists/types';

interface Props {
  open: boolean;
  isCreating: boolean;
  isSourceLoading: boolean;
  sourceError: string | null;
  customLists: CustomList[];
  statusOptions: string[];
  onClose: () => void;
  onGameSourceChange: (source: TierListGameSource) => void;
  onCreate: (values: TierListCreateValues) => void;
}

export default function TierListCreateModal({
  open,
  isCreating,
  isSourceLoading,
  sourceError,
  customLists,
  statusOptions,
  onClose,
  onGameSourceChange,
  onCreate,
}: Props) {
  const { tr, translateStatus } = useI18n();
  const form = useForm({
    defaultValues: {
      title: '',
      gameSource: 'empty',
      selectedStatus: 'Zerado',
      selectedListId: '',
      isPublic: true,
    } as TierListCreateValues,
    onSubmit: ({ value }) => {
      const parsed = tierListCreateSchema.safeParse(value);
      if (!parsed.success) return;
      onCreate(parsed.data);
      onClose();
      form.reset();
    },
  });

  const handleClose = () => {
    onGameSourceChange('empty');
    onClose();
    form.reset();
  };

  return (
    <Modal open={open} onClose={handleClose} maxWidth="460px" showCloseButton>
      <form
        className={styles.modalContent}
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void form.handleSubmit();
        }}
      >
        <h3 className={styles.modalTitle}>{tr('Nova Tier List', 'New Tier List')}</h3>

        <form.Field name="title">
          {(field) => (
            <label className={styles.label}>
              {tr('Nome', 'Name')}
              <Input
                type="text"
                placeholder={tr('Ex: Meus Jogos de 2024', 'e.g. My 2024 Games')}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.value)}
                autoFocus
              />
            </label>
          )}
        </form.Field>

        <form.Field name="gameSource">
          {(field) => (
            <label className={styles.label}>
              {tr('Fonte dos jogos', 'Game source')}
              <select
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => {
                  const source = event.target.value as TierListGameSource;
                  field.handleChange(source);
                  onGameSourceChange(source);
                }}
                className={styles.select}
              >
                <option value="empty">{tr('Vazia (adicionar manualmente)', 'Empty (add manually)')}</option>
                <option value="all">{tr('Toda a biblioteca', 'Entire library')}</option>
                <option value="status">{tr('Por status', 'By status')}</option>
                <option value="list">{tr('Lista personalizada', 'Custom list')}</option>
              </select>
            </label>
          )}
        </form.Field>

        {isSourceLoading && (
          <p className={styles.sourceStatus} aria-live="polite">
            {tr('Carregando jogos para a tier list…', 'Loading games for the tier list…')}
          </p>
        )}
        {sourceError && <p className={styles.sourceError} role="alert">{sourceError}</p>}

        <form.Subscribe selector={(state) => state.values.gameSource}>
          {(gameSource) => (
            <>
              {gameSource === 'status' && (
                <form.Field name="selectedStatus">
                  {(field) => (
                    <label className={styles.label}>
                      {tr('Status', 'Status')}
                      <select
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onChange={(event) => field.handleChange(event.target.value)}
                        className={styles.select}
                      >
                        {statusOptions.map((status) => <option key={status} value={status}>{translateStatus(status)}</option>)}
                      </select>
                    </label>
                  )}
                </form.Field>
              )}

              {gameSource === 'list' && (
                <form.Field name="selectedListId">
                  {(field) => (
                    <label className={styles.label}>
                      {tr('Lista', 'List')}
                      <select
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onChange={(event) => field.handleChange(event.target.value)}
                        className={styles.select}
                      >
                        <option value="">{tr('Selecione uma lista...', 'Select a list...')}</option>
                        {customLists.map((list) => (
                          <option key={list.id} value={list.id}>{list.name} ({list.games.length} {tr('jogos', 'games')})</option>
                        ))}
                      </select>
                    </label>
                  )}
                </form.Field>
              )}
            </>
          )}
        </form.Subscribe>

        <form.Field name="isPublic">
          {(field) => (
            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.checked)}
                className={styles.checkbox}
              />
              <span>{tr('Tornar esta Tier List pública', 'Make this Tier List public')}</span>
            </label>
          )}
        </form.Field>

        <form.Subscribe selector={(state) => state.values}>
          {(values) => {
            const canCreate = !isCreating
              && !isSourceLoading
              && !sourceError
              && tierListCreateSchema.safeParse(values).success;
            return (
              <div className={styles.modalActions}>
                <Button type="button" variant="ghost" onClick={handleClose}>{tr('Cancelar', 'Cancel')}</Button>
                <Button type="submit" variant="primary" disabled={!canCreate}>
                  {isCreating ? tr('Criando...', 'Creating...') : isSourceLoading ? tr('Carregando...', 'Loading...') : tr('Criar', 'Create')}
                </Button>
              </div>
            );
          }}
        </form.Subscribe>
      </form>
    </Modal>
  );
}
