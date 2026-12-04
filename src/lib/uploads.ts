import { apiRequest } from './apiClient';
import { asRaw, str, type Raw } from './raw';

const IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_IMAGE_BYTES = 25 * 1024 * 1024;

/** Client check matching the storage service: jpeg, png, webp, up to 25 MB. */
export function imageFileError(file: File): string | null {
  const type = (file.type || '').toLowerCase();
  const name = file.name.toLowerCase();
  const ok = IMAGE_TYPES.includes(type) || /\.(jpe?g|png|webp)$/.test(name);
  if (!ok) return 'Use a JPG, PNG, or WEBP image.';
  if (file.size <= 0) return 'That file is empty.';
  if (file.size > MAX_IMAGE_BYTES) return 'Image is larger than 25 MB.';
  return null;
}

/**
 * POST /api/v1/documents. `property_media` is a public purpose, so the response
 * includes a URL the customer app can load after refresh.
 */
export async function uploadPublicImage(file: File, owner: { ownerType: string; ownerId: string }, documentType: string) {
  const problem = imageFileError(file);
  if (problem) throw new Error(problem);
  const fd = new FormData();
  fd.set('file', file);
  fd.set('ownerType', owner.ownerType);
  fd.set('ownerId', owner.ownerId);
  fd.set('purpose', 'property_media');
  fd.set('documentType', documentType);
  const data = asRaw(await apiRequest<Raw>('/v1/documents', { method: 'POST', formData: fd }));
  const url = str(data.url);
  if (!url) throw new Error('The image was stored but is not public yet. Try again after the scan finishes.');
  return url;
}
