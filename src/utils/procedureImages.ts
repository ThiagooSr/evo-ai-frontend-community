// Mesmos tipos e limite aceitos por POST /api/v1/procedures/inline_image.
export const INLINE_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
export const MAX_INLINE_IMAGE_BYTES = 10 * 1024 * 1024;

/** Primeira imagem aceita da lista (clipboard ou drop), se houver. */
export function pickImageFile(files: FileList | File[] | null | undefined): File | null {
  return Array.from(files || []).find(file => INLINE_IMAGE_TYPES.includes(file.type)) || null;
}
