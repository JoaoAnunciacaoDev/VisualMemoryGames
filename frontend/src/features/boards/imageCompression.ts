const MAX_BOARD_IMAGE_DIMENSION = 1600;
const WEBP_QUALITY = 0.82;

export function formatBytes(bytes: number): string {
  const safe = Math.max(0, bytes);
  if (safe >= 1024 * 1024) {
    return `${(safe / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
  }
  if (safe >= 1024) {
    return `${Math.round(safe / 1024)} KB`;
  }
  return `${safe} B`;
}

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return 0;
  const base64 = dataUrl.slice(commaIdx + 1);
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64Data = ''] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+);base64/i);
  const mimeType = mimeMatch?.[1] ?? 'image/png';
  const binary = atob(base64Data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Falha ao converter imagem.'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('Erro ao ler imagem.'));
    reader.readAsDataURL(blob);
  });
}

export async function compressBoardImageBlob(
  blob: Blob,
): Promise<{ blob: Blob; mimeType: string }> {
  // GIFs animados preservam o formato original
  if (blob.type === 'image/gif' || typeof document === 'undefined') {
    return { blob, mimeType: blob.type || 'image/png' };
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Não foi possível decodificar a imagem.'));
      img.src = objectUrl;
    });

    const scale = Math.min(
      1,
      MAX_BOARD_IMAGE_DIMENSION / Math.max(image.naturalWidth || 1, image.naturalHeight || 1),
    );
    const targetWidth = Math.max(1, Math.round(image.naturalWidth * scale));
    const targetHeight = Math.max(1, Math.round(image.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { blob, mimeType: blob.type || 'image/png' };
    }
    ctx.drawImage(image, 0, 0, targetWidth, targetHeight);

    const compressed = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), 'image/webp', WEBP_QUALITY);
    });

    if (compressed && compressed.size > 0 && compressed.size < blob.size) {
      return { blob: compressed, mimeType: 'image/webp' };
    }
    return { blob, mimeType: blob.type || 'image/png' };
  } catch {
    return { blob, mimeType: blob.type || 'image/png' };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
