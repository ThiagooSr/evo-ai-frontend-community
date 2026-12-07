import { useRef, useState, type DragEvent } from 'react';
import { ClipboardPaste, ImagePlus, Loader2, RefreshCw, Trash2 } from 'lucide-react';

import type { ProcedureBlock } from '@/types/procedures';
import { INLINE_IMAGE_TYPES, pickImageFile } from '@/utils/procedureImages';


type ImageBlockEditorProps = {
  block: ProcedureBlock;
  uploading: boolean;
  onUpload: (file: File) => void;
  onChange: (updates: Partial<ProcedureBlock>) => void;
};

const inputClass =
  'h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/20';

export default function ImageBlockEditor({
  block,
  uploading,
  onUpload,
  onChange,
}: ImageBlockEditorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  // Guarda a URL que falhou: ao trocar de imagem o aviso some sozinho.
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const broken = Boolean(block.url) && brokenUrl === block.url;

  const openPicker = () => fileInputRef.current?.click();

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = pickImageFile(event.dataTransfer.files);
    if (file) onUpload(file);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!Array.from(event.dataTransfer.types).includes('Files')) return;
    event.preventDefault();
    setDragging(true);
  };

  return (
    <div className="space-y-3">
      <input
        ref={fileInputRef}
        type="file"
        accept={INLINE_IMAGE_TYPES.join(',')}
        className="hidden"
        onChange={event => {
          const file = pickImageFile(event.target.files);
          if (file) onUpload(file);
          event.target.value = '';
        }}
      />

      <div
        onDragOver={handleDragOver}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`relative overflow-hidden rounded-xl border-2 border-dashed transition ${
          dragging
            ? 'border-primary bg-[var(--primary-soft)]'
            : block.url
              ? 'border-transparent bg-muted'
              : 'border-input bg-muted/40 hover:border-ring'
        }`}
      >
        {block.url && !broken ? (
          <div className="group relative">
            <img
              src={block.url}
              alt={block.label || 'Imagem do procedimento'}
              onError={() => setBrokenUrl(block.url || null)}
              className="mx-auto max-h-72 w-auto max-w-full object-contain"
            />
            <div className="absolute right-2 top-2 flex gap-1.5 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
              <button
                type="button"
                onClick={openPicker}
                disabled={uploading}
                className="inline-flex items-center gap-1.5 rounded-md bg-black/70 px-2.5 py-1.5 text-xs font-medium text-white backdrop-blur hover:bg-black/85"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Trocar
              </button>
              <button
                type="button"
                onClick={() => onChange({ url: '' })}
                disabled={uploading}
                className="inline-flex items-center gap-1.5 rounded-md bg-black/70 px-2.5 py-1.5 text-xs font-medium text-white backdrop-blur hover:bg-black/85"
                aria-label="Remover imagem"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={openPicker}
            disabled={uploading}
            className="flex w-full flex-col items-center justify-center gap-2 px-4 py-8 text-center"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary-soft-text)]">
              <ImagePlus className="h-5 w-5" />
            </span>
            <span className="text-sm font-medium text-foreground">
              {broken ? 'Nao foi possivel carregar a imagem desta URL' : 'Adicione uma imagem'}
            </span>
            <span className="flex flex-wrap items-center justify-center gap-1 text-xs text-muted-foreground">
              <ClipboardPaste className="h-3.5 w-3.5" />
              Cole com <kbd className="rounded border border-border bg-background px-1">Ctrl</kbd>+
              <kbd className="rounded border border-border bg-background px-1">V</kbd>, arraste um
              arquivo ou clique para escolher
            </span>
          </button>
        )}

        {uploading && (
          <div className="absolute inset-0 flex items-center justify-center gap-2 bg-background/80 text-sm font-medium text-foreground backdrop-blur-sm">
            <Loader2 className="h-4 w-4 animate-spin" />
            Enviando imagem...
          </div>
        )}
      </div>

      <div className="grid gap-2 md:grid-cols-2">
        <input
          value={block.label || ''}
          onChange={event => onChange({ label: event.target.value })}
          placeholder="Legenda (opcional)"
          className={inputClass}
        />
        <input
          value={block.url || ''}
          onChange={event => onChange({ url: event.target.value })}
          placeholder="ou cole o link de uma imagem"
          className={inputClass}
        />
      </div>
    </div>
  );
}
