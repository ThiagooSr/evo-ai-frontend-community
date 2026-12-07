import type { Procedure } from '@/types/procedures';
import { groupProcedureSteps } from '@/utils/procedureSteps';

/** Mensagem curta com o link da pagina publica do procedimento. */
export function procedureLinkLines(procedure: Procedure, url: string): string[] {
  return [`Preparei um passo a passo para voce: ${procedure.title}`, url];
}

/**
 * Versao em texto do procedimento, para canais sem link publico. Imagens e
 * videos viram so a referencia ao link; checklist vira lista com marcador.
 */
export function procedureTextLines(procedure: Procedure): string[] {
  const { intro, steps } = groupProcedureSteps(procedure.content_blocks);
  const lines: string[] = [procedure.title];
  if (procedure.description) lines.push(procedure.description);

  const blockLines = (blocks: Procedure['content_blocks']) =>
    blocks.flatMap(block => {
      const text = block.text?.trim() || '';
      if (block.type === 'checklist') return text ? [`• ${text}`] : [];
      if (block.type === 'paragraph') return text ? text.split('\n') : [];
      if (block.url && ['link', 'button', 'file', 'video', 'image'].includes(block.type)) {
        const label = block.label || text;
        return [label ? `${label}: ${block.url}` : block.url];
      }
      return [];
    });

  lines.push(...blockLines(intro));
  steps.forEach(step => {
    lines.push('', `${step.number}. ${step.title}`, ...blockLines(step.blocks));
  });

  return lines;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Converte linhas em paragrafos para o editor da conversa (RichTextEditor.setContent). */
export function linesToEditorHtml(lines: string[]): string {
  return lines.map(line => (line ? `<p>${escapeHtml(line)}</p>` : '<p></p>')).join('');
}
