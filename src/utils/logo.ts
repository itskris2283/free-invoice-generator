const MAX_LOGO_BYTES = 1024 * 1024; // 1 MB
const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg']);
const MAX_WIDTH = 360;
const MAX_HEIGHT = 140;

export interface LogoResult {
  ok: true;
  dataUrl: string;
}

export interface LogoError {
  ok: false;
  error: string;
}

/**
 * Validates a PNG/JPG file (<= 1 MB), resizes it on an offscreen canvas
 * preserving aspect ratio, and returns a compressed data URL.
 */
export async function processLogoFile(
  file: File
): Promise<LogoResult | LogoError> {
  if (!ALLOWED_TYPES.has(file.type)) {
    return { ok: false, error: 'Only PNG and JPG images are supported.' };
  }

  if (file.size > MAX_LOGO_BYTES) {
    return { ok: false, error: 'Logo file must be 1 MB or smaller.' };
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  }).catch(() => '');

  if (!rawDataUrl) {
    return { ok: false, error: 'Could not read the selected image file.' };
  }

  const img = await new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = rawDataUrl;
  });

  if (!img || img.naturalWidth === 0 || img.naturalHeight === 0) {
    return { ok: false, error: 'Invalid or corrupted image file.' };
  }

  const scale = Math.min(
    1,
    MAX_WIDTH / img.naturalWidth,
    MAX_HEIGHT / img.naturalHeight
  );
  const targetWidth = Math.max(1, Math.round(img.naturalWidth * scale));
  const targetHeight = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { ok: false, error: 'Browser canvas is unavailable.' };
  }

  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  const quality = outputType === 'image/jpeg' ? 0.85 : undefined;
  const compressedDataUrl = canvas.toDataURL(outputType, quality);

  return { ok: true, dataUrl: compressedDataUrl };
}
