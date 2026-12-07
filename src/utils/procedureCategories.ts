import type { Procedure } from '@/types/procedures';

export const CATEGORY_FILTER_ALL = 'all';
export const CATEGORY_FILTER_NONE = 'none';
/** 'all', 'none' ou o id de uma categoria */
export type CategoryFilterValue = string;

/** Mesma paleta usada pela migracao que criou as categorias existentes. */
export const CATEGORY_PALETTE = [
  '#1F7A5A',
  '#B89662',
  '#3B6EA8',
  '#8E5BA8',
  '#C2614A',
  '#2F8F8F',
  '#A8823B',
  '#5B6B63',
];

export const DEFAULT_CATEGORY_COLOR = '#94A3B8';

export function filterByCategory(procedures: Procedure[], value: CategoryFilterValue): Procedure[] {
  if (value === CATEGORY_FILTER_ALL) return procedures;
  if (value === CATEGORY_FILTER_NONE) return procedures.filter(procedure => !procedure.category_id);
  return procedures.filter(procedure => procedure.category_id === value);
}
