import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpenCheck,
  FileText,
  Link as LinkIcon,
  Loader2,
  Lock,
  Search,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogTitle } from '@evoapi/design-system/dialog';

import { usePermissions } from '@/contexts/PermissionsContext';
import { useProcedureCategories } from '@/hooks/procedures/useProcedureCategories';
import { proceduresService } from '@/services/procedures';
import type { Procedure } from '@/types/procedures';
import {
  CATEGORY_FILTER_ALL,
  DEFAULT_CATEGORY_COLOR,
  filterByCategory,
  type CategoryFilterValue,
} from '@/utils/procedureCategories';
import { procedureLinkLines, procedureTextLines } from '@/utils/procedureMessage';

import ProcedureCategoryFilter from './ProcedureCategoryFilter';
import ProcedureShowcase from './ProcedureShowcase';

type ProcedurePickerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversationId?: string;
  /** ids das etiquetas da conversa, para sugerir procedimentos por alvo */
  labelIds: string[];
  inboxId?: string;
  /** false quando o campo de mensagem esta bloqueado (janela de 24h, pendente...) */
  canInsert: boolean;
  onInsert: (lines: string[]) => void;
};

const isCustomerShareable = (procedure: Procedure) =>
  procedure.usage_mode === 'customer' || procedure.usage_mode === 'both';

const hasPublicLink = (procedure: Procedure) =>
  procedure.visibility.some(item => item.scope_type === 'public_link');

export default function ProcedurePicker({
  open,
  onOpenChange,
  conversationId,
  labelIds,
  inboxId,
  canInsert,
  onInsert,
}: ProcedurePickerProps) {
  const { can } = usePermissions();
  const [procedures, setProcedures] = useState<Procedure[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showDetailOnMobile, setShowDetailOnMobile] = useState(false);
  const [inserting, setInserting] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilterValue>(CATEGORY_FILTER_ALL);
  const [categoriesRequested, setCategoriesRequested] = useState(false);
  const { categories } = useProcedureCategories(categoriesRequested);

  // Categorias carregam uma vez, na primeira abertura (como a lista).
  useEffect(() => {
    if (open) setCategoriesRequested(true);
  }, [open]);

  // Carrega na primeira abertura; reabrir o painel reaproveita a lista.
  useEffect(() => {
    if (!open || procedures) return;
    setLoading(true);
    proceduresService
      .getProcedures(undefined, 100)
      .then(response => setProcedures(response.data.filter(item => item.status === 'published')))
      .catch(error => {
        console.error('Error loading procedures:', error);
        toast.error('Nao foi possivel carregar os procedimentos.');
        setProcedures([]);
      })
      .finally(() => setLoading(false));
  }, [open, procedures]);

  const suggestedIds = useMemo(() => {
    const ids = new Set<string>();
    (procedures || []).forEach(procedure => {
      const matches = procedure.targets.some(
        target =>
          (target.target_type === 'label' && labelIds.includes(target.target_id)) ||
          (target.target_type === 'inbox' && Boolean(inboxId) && target.target_id === inboxId),
      );
      if (matches) ids.add(procedure.id);
    });
    return ids;
  }, [procedures, labelIds, inboxId]);

  const searched = useMemo(
    () => proceduresService.filterProcedures(procedures || [], query),
    [procedures, query],
  );

  const visible = useMemo(() => {
    const list = filterByCategory(searched, categoryFilter);
    return [...list].sort(
      (a, b) => Number(suggestedIds.has(b.id)) - Number(suggestedIds.has(a.id)),
    );
  }, [searched, categoryFilter, suggestedIds]);

  const selected = visible.find(item => item.id === selectedId) || visible[0] || null;

  const canSendToCustomer = can('procedures', 'send_to_customer');

  const insertLink = async (procedure: Procedure) => {
    if (!conversationId) return;
    setInserting(true);
    try {
      const payload = await proceduresService.sendToConversation(procedure.id, conversationId);
      if (!payload.share_url) {
        toast.error('Este procedimento nao tem link publico. Use "Inserir como texto".');
        return;
      }
      onInsert(procedureLinkLines(procedure, `${window.location.origin}${payload.share_url}`));
      onOpenChange(false);
    } catch (error) {
      console.error('Error generating procedure link:', error);
      toast.error('Nao foi possivel gerar o link do procedimento.');
    } finally {
      setInserting(false);
    }
  };

  const insertText = (procedure: Procedure) => {
    onInsert(procedureTextLines(procedure));
    onOpenChange(false);
  };

  const renderListItem = (procedure: Procedure) => {
    const active = selected?.id === procedure.id;
    return (
      <button
        key={procedure.id}
        type="button"
        onClick={() => {
          setSelectedId(procedure.id);
          setShowDetailOnMobile(true);
        }}
        className={`relative w-full rounded-lg px-3 py-2.5 text-left transition ${
          active ? 'bg-[var(--primary-soft)] ring-1 ring-primary/20' : 'hover:bg-muted'
        }`}
      >
        <p className="line-clamp-2 text-sm font-semibold text-foreground">{procedure.title}</p>
        <div className="mt-1.5 flex flex-wrap gap-1">
          {suggestedIds.has(procedure.id) && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-soft-text)]">
              <Sparkles className="h-3 w-3" />
              Sugerido
            </span>
          )}
          {procedure.category && (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground ring-1 ring-border">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: procedure.category_color || DEFAULT_CATEGORY_COLOR }}
              />
              {procedure.category}
            </span>
          )}
          {!isCustomerShareable(procedure) && (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground ring-1 ring-border">
              <Lock className="h-3 w-3" />
              Interno
            </span>
          )}
        </div>
      </button>
    );
  };

  const suggested = visible.filter(item => suggestedIds.has(item.id));
  const others = visible.filter(item => !suggestedIds.has(item.id));

  return (
    <Dialog
      open={open}
      onOpenChange={value => {
        onOpenChange(value);
        if (!value) setShowDetailOnMobile(false);
      }}
    >
      <DialogContent className="flex h-[88vh] w-[95vw] max-w-[1200px] flex-col gap-0 overflow-hidden p-0 sm:max-w-[1200px]">
        <div className="flex items-center gap-2 border-b border-border px-5 py-4 pr-12">
          <BookOpenCheck className="h-5 w-5 text-[var(--accent-soft-text)]" />
          <DialogTitle className="text-lg font-semibold">Procedimentos</DialogTitle>
        </div>

        <div className="grid min-h-0 flex-1 md:grid-cols-[300px_minmax(0,1fr)]">
          {/* Lista */}
          <aside
            className={`min-h-0 flex-col border-border md:flex md:border-r ${
              showDetailOnMobile ? 'hidden' : 'flex'
            }`}
          >
            <div className="border-b border-border p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  autoFocus
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                  placeholder="Buscar procedimento"
                  className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/20"
                />
              </div>
              {categories.length > 0 && (
                <ProcedureCategoryFilter
                  categories={categories}
                  procedures={searched}
                  value={categoryFilter}
                  onChange={setCategoryFilter}
                  className="mt-2"
                />
              )}
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-2">
              {loading ? (
                <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Carregando...
                </div>
              ) : visible.length === 0 ? (
                <div className="flex h-32 flex-col items-center justify-center px-6 text-center text-sm text-muted-foreground">
                  <BookOpenCheck className="mb-2 h-7 w-7 opacity-40" />
                  Nenhum procedimento encontrado.
                </div>
              ) : (
                <>
                  {suggested.length > 0 && (
                    <div className="space-y-1">
                      <p className="px-2 pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Sugeridos para esta conversa
                      </p>
                      {suggested.map(renderListItem)}
                    </div>
                  )}
                  {others.length > 0 && (
                    <div className="space-y-1">
                      {suggested.length > 0 && (
                        <p className="px-2 pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Todos
                        </p>
                      )}
                      {others.map(renderListItem)}
                    </div>
                  )}
                </>
              )}
            </div>
          </aside>

          {/* Detalhe */}
          <section className={`min-h-0 flex-col md:flex ${showDetailOnMobile ? 'flex' : 'hidden'}`}>
            {selected ? (
              <>
                <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6">
                  <button
                    type="button"
                    onClick={() => setShowDetailOnMobile(false)}
                    className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground md:hidden"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Voltar
                  </button>
                  <ProcedureShowcase
                    key={selected.id}
                    procedure={selected}
                    variant="reader"
                    compact
                  />
                </div>

                <div className="flex flex-col gap-2 border-t border-border bg-muted/40 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                  {!isCustomerShareable(selected) ? (
                    <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                      <Lock className="h-4 w-4" />
                      Uso interno: este procedimento nao pode ser enviado ao cliente.
                    </p>
                  ) : !canSendToCustomer ? (
                    <p className="text-sm text-muted-foreground">
                      Seu perfil nao pode enviar procedimentos ao cliente.
                    </p>
                  ) : !canInsert ? (
                    <p className="text-sm text-muted-foreground">
                      O campo de mensagem esta bloqueado nesta conversa.
                    </p>
                  ) : (
                    <>
                      <p className="text-sm text-muted-foreground">
                        O texto entra no campo de mensagem para voce revisar antes de enviar.
                      </p>
                      <div className="flex shrink-0 gap-2">
                        <button
                          type="button"
                          onClick={() => insertText(selected)}
                          disabled={inserting}
                          className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground transition hover:bg-muted disabled:opacity-50"
                        >
                          <FileText className="h-4 w-4" />
                          Inserir como texto
                        </button>
                        {hasPublicLink(selected) && conversationId && (
                          <button
                            type="button"
                            onClick={() => insertLink(selected)}
                            disabled={inserting}
                            className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
                          >
                            {inserting ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <LinkIcon className="h-4 w-4" />
                            )}
                            Inserir link
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </>
            ) : (
              !loading && (
                <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
                  Selecione um procedimento.
                </div>
              )
            )}
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
