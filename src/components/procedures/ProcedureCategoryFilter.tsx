import type { Procedure, ProcedureCategory } from '@/types/procedures';
import {
  CATEGORY_FILTER_ALL,
  CATEGORY_FILTER_NONE,
  DEFAULT_CATEGORY_COLOR,
  type CategoryFilterValue,
} from '@/utils/procedureCategories';

type ProcedureCategoryFilterProps = {
  categories: ProcedureCategory[];
  /** procedimentos antes do filtro de categoria, para as contagens */
  procedures: Procedure[];
  value: CategoryFilterValue;
  onChange: (value: CategoryFilterValue) => void;
  className?: string;
};

/**
 * Chips de categoria com contagem. Categorias sem nenhum procedimento na lista
 * atual somem (exceto a selecionada), para nao oferecer filtro vazio.
 */
export default function ProcedureCategoryFilter({
  categories,
  procedures,
  value,
  onChange,
  className = '',
}: ProcedureCategoryFilterProps) {
  const counts = new Map<string, number>();
  let withoutCategory = 0;
  procedures.forEach(procedure => {
    if (procedure.category_id) {
      counts.set(procedure.category_id, (counts.get(procedure.category_id) || 0) + 1);
    } else {
      withoutCategory += 1;
    }
  });

  const visibleCategories = categories.filter(
    category => counts.has(category.id) || value === category.id,
  );
  if (!visibleCategories.length && !withoutCategory) return null;

  const chip = (key: CategoryFilterValue, label: string, count: number, color?: string | null) => {
    const active = value === key;
    return (
      <button
        key={key}
        type="button"
        onClick={() => onChange(active && key !== CATEGORY_FILTER_ALL ? CATEGORY_FILTER_ALL : key)}
        aria-pressed={active}
        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
          active
            ? 'bg-primary text-primary-foreground shadow-sm'
            : 'bg-muted text-muted-foreground ring-1 ring-border hover:bg-[var(--primary-soft)] hover:text-foreground'
        }`}
      >
        {color !== undefined && (
          <span
            className="h-2 w-2 rounded-full ring-1 ring-black/10"
            style={{ background: color || DEFAULT_CATEGORY_COLOR }}
          />
        )}
        {label}
        <span className={active ? 'opacity-80' : 'opacity-60'}>{count}</span>
      </button>
    );
  };

  return (
    <div className={`flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:thin] ${className}`}>
      {chip(CATEGORY_FILTER_ALL, 'Todas', procedures.length)}
      {visibleCategories.map(category =>
        chip(category.id, category.name, counts.get(category.id) || 0, category.color || null),
      )}
      {withoutCategory > 0 && chip(CATEGORY_FILTER_NONE, 'Sem categoria', withoutCategory, null)}
    </div>
  );
}
