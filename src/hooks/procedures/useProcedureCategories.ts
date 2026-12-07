import { useCallback, useEffect, useState } from 'react';

import { proceduresService } from '@/services/procedures';
import type { ProcedureCategory } from '@/types/procedures';

/** Lista de categorias de procedimento, carregada quando `enabled` fica true. */
export function useProcedureCategories(enabled = true) {
  const [categories, setCategories] = useState<ProcedureCategory[]>([]);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setCategories(await proceduresService.getCategories());
    } catch (error) {
      // Sem categorias o resto da tela continua funcionando (filtro some).
      console.error('Error loading procedure categories:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (enabled) void reload();
  }, [enabled, reload]);

  return { categories, setCategories, loading, reload };
}
