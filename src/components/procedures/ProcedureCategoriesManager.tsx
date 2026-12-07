import { useState, type DragEvent } from 'react';
import { Check, GripVertical, Loader2, Pencil, Plus, Tags, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
} from '@evoapi/design-system';

import { proceduresService } from '@/services/procedures';
import type { ProcedureCategory, ProcedureCategoryFormData } from '@/types/procedures';
import { CATEGORY_PALETTE, DEFAULT_CATEGORY_COLOR } from '@/utils/procedureCategories';

type ProcedureCategoriesManagerProps = {
  categories: ProcedureCategory[];
  loading: boolean;
  onChange: (categories: ProcedureCategory[]) => void;
  /** chamado depois de renomear/excluir: os procedimentos carregados mudam */
  onProceduresAffected: () => void;
};

const inputClass =
  'h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/20';

function errorMessage(error: unknown, fallback: string) {
  const details = (error as { response?: { data?: { error?: { details?: string[] } } } })?.response
    ?.data?.error?.details;
  const text = Array.isArray(details) ? details.join(' ') : '';
  if (/taken|ja esta em uso|already/i.test(text)) return 'Ja existe uma categoria com esse nome.';
  return fallback;
}

function ColorPicker({ value, onChange }: { value?: string | null; onChange: (color: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {CATEGORY_PALETTE.map(color => (
        <button
          key={color}
          type="button"
          onClick={() => onChange(color)}
          aria-label={`Cor ${color}`}
          className={`h-6 w-6 rounded-full ring-offset-2 ring-offset-background transition ${
            value?.toUpperCase() === color ? 'ring-2 ring-foreground' : 'hover:scale-110'
          }`}
          style={{ background: color }}
        />
      ))}
    </div>
  );
}

export default function ProcedureCategoriesManager({
  categories,
  loading,
  onChange,
  onProceduresAffected,
}: ProcedureCategoriesManagerProps) {
  const [newCategory, setNewCategory] = useState<ProcedureCategoryFormData>({
    name: '',
    color: CATEGORY_PALETTE[0],
    description: '',
  });
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<ProcedureCategoryFormData>({ name: '' });
  const [savingEdit, setSavingEdit] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ProcedureCategory | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const createCategory = async () => {
    if (!newCategory.name.trim()) {
      toast.error('Informe o nome da categoria.');
      return;
    }
    setCreating(true);
    try {
      const created = await proceduresService.createCategory({
        ...newCategory,
        name: newCategory.name.trim(),
      });
      onChange([...categories, { ...created, procedures_count: 0 }]);
      setNewCategory({
        name: '',
        color: CATEGORY_PALETTE[(categories.length + 1) % CATEGORY_PALETTE.length],
        description: '',
      });
      toast.success('Categoria criada.');
    } catch (error) {
      console.error('Error creating procedure category:', error);
      toast.error(errorMessage(error, 'Nao foi possivel criar a categoria.'));
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (category: ProcedureCategory) => {
    setEditingId(category.id);
    setEditDraft({
      name: category.name,
      color: category.color || CATEGORY_PALETTE[0],
      description: category.description || '',
    });
  };

  const saveEdit = async (category: ProcedureCategory) => {
    if (!editDraft.name.trim()) {
      toast.error('Informe o nome da categoria.');
      return;
    }
    setSavingEdit(true);
    try {
      const updated = await proceduresService.updateCategory(category.id, {
        ...editDraft,
        name: editDraft.name.trim(),
      });
      onChange(
        categories.map(item =>
          item.id === category.id ? { ...updated, procedures_count: item.procedures_count } : item,
        ),
      );
      setEditingId(null);
      if (updated.name !== category.name || updated.color !== category.color) {
        onProceduresAffected();
      }
      toast.success('Categoria atualizada.');
    } catch (error) {
      console.error('Error updating procedure category:', error);
      toast.error(errorMessage(error, 'Nao foi possivel salvar a categoria.'));
    } finally {
      setSavingEdit(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await proceduresService.deleteCategory(pendingDelete.id);
      onChange(categories.filter(item => item.id !== pendingDelete.id));
      setPendingDelete(null);
      onProceduresAffected();
      toast.success('Categoria excluida.');
    } catch (error) {
      console.error('Error deleting procedure category:', error);
      toast.error('Nao foi possivel excluir a categoria.');
    } finally {
      setDeleting(false);
    }
  };

  // Arrastar e soltar: reordena localmente na hora e salva a ordem no backend.
  const handleDrop = async (targetId: string) => {
    if (!draggingId || draggingId === targetId) return;
    const previous = categories;
    const next = [...categories];
    const from = next.findIndex(item => item.id === draggingId);
    const to = next.findIndex(item => item.id === targetId);
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChange(next.map((item, index) => ({ ...item, position: index })));
    setDraggingId(null);

    try {
      await proceduresService.reorderCategories(next.map(item => item.id));
    } catch (error) {
      console.error('Error reordering procedure categories:', error);
      toast.error('Nao foi possivel salvar a nova ordem.');
      onChange(previous);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
      <section className="rounded-2xl border border-border bg-card p-5 backdrop-blur">
        <h2 className="text-base font-semibold text-foreground">Nova categoria</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          As categorias organizam os procedimentos e viram filtros na biblioteca e na conversa.
        </p>
        <div className="mt-4 grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <input
            value={newCategory.name}
            onChange={event => setNewCategory(current => ({ ...current, name: event.target.value }))}
            onKeyDown={event => event.key === 'Enter' && void createCategory()}
            placeholder="Nome, ex.: Financeiro"
            maxLength={120}
            className={inputClass}
          />
          <input
            value={newCategory.description}
            onChange={event =>
              setNewCategory(current => ({ ...current, description: event.target.value }))
            }
            placeholder="Descricao (opcional)"
            maxLength={500}
            className={inputClass}
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <ColorPicker
            value={newCategory.color}
            onChange={color => setNewCategory(current => ({ ...current, color }))}
          />
          <Button onClick={() => void createCategory()} disabled={creating}>
            {creating ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Plus className="mr-2 h-4 w-4" />
            )}
            Adicionar
          </Button>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-border bg-card backdrop-blur">
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <h2 className="text-base font-semibold text-foreground">Categorias</h2>
          {categories.length > 1 && (
            <p className="text-xs text-muted-foreground">Arraste para mudar a ordem</p>
          )}
        </div>

        {loading && !categories.length ? (
          <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Carregando categorias...
          </div>
        ) : !categories.length ? (
          <div className="flex h-32 flex-col items-center justify-center text-center text-sm text-muted-foreground">
            <Tags className="mb-2 h-7 w-7 opacity-40" />
            Nenhuma categoria cadastrada.
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {categories.map(category => {
              const editing = editingId === category.id;
              return (
                <li
                  key={category.id}
                  draggable={!editing}
                  onDragStart={(event: DragEvent<HTMLLIElement>) => {
                    setDraggingId(category.id);
                    event.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={event => draggingId && event.preventDefault()}
                  onDrop={() => void handleDrop(category.id)}
                  onDragEnd={() => setDraggingId(null)}
                  className={`px-4 py-3 transition ${draggingId === category.id ? 'opacity-40' : ''}`}
                >
                  {editing ? (
                    <div className="space-y-3">
                      <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
                        <input
                          autoFocus
                          value={editDraft.name}
                          onChange={event =>
                            setEditDraft(current => ({ ...current, name: event.target.value }))
                          }
                          onKeyDown={event => {
                            if (event.key === 'Enter') void saveEdit(category);
                            if (event.key === 'Escape') setEditingId(null);
                          }}
                          maxLength={120}
                          className={inputClass}
                        />
                        <input
                          value={editDraft.description}
                          onChange={event =>
                            setEditDraft(current => ({ ...current, description: event.target.value }))
                          }
                          placeholder="Descricao (opcional)"
                          maxLength={500}
                          className={inputClass}
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <ColorPicker
                          value={editDraft.color}
                          onChange={color => setEditDraft(current => ({ ...current, color }))}
                        />
                        <div className="flex gap-2">
                          <Button variant="outline" size="sm" onClick={() => setEditingId(null)}>
                            <X className="mr-1 h-4 w-4" />
                            Cancelar
                          </Button>
                          <Button size="sm" onClick={() => void saveEdit(category)} disabled={savingEdit}>
                            {savingEdit ? (
                              <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                            ) : (
                              <Check className="mr-1 h-4 w-4" />
                            )}
                            Salvar
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3">
                      <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-muted-foreground/60" />
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full ring-1 ring-black/10"
                        style={{ background: category.color || DEFAULT_CATEGORY_COLOR }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-foreground">{category.name}</p>
                        {category.description && (
                          <p className="truncate text-xs text-muted-foreground">{category.description}</p>
                        )}
                      </div>
                      {category.procedures_count !== undefined && (
                        <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground ring-1 ring-border">
                          {category.procedures_count}{' '}
                          {category.procedures_count === 1 ? 'procedimento' : 'procedimentos'}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => startEdit(category)}
                        className="rounded-md p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                        aria-label={`Editar ${category.name}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(category)}
                        className="rounded-md p-2 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                        aria-label={`Excluir ${category.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <AlertDialog
        open={Boolean(pendingDelete)}
        onOpenChange={open => {
          if (!open && !deleting) setPendingDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir categoria?</AlertDialogTitle>
            <AlertDialogDescription>
              A categoria <strong>{pendingDelete?.name}</strong> sera excluida.
              {pendingDelete?.procedures_count
                ? ` ${pendingDelete.procedures_count} ${
                    pendingDelete.procedures_count === 1
                      ? 'procedimento ficara'
                      : 'procedimentos ficarao'
                  } sem categoria; nenhum procedimento e apagado.`
                : ' Nenhum procedimento usa esta categoria.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={event => {
                event.preventDefault();
                void confirmDelete();
              }}
              disabled={deleting}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {deleting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="mr-2 h-4 w-4" />
              )}
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
