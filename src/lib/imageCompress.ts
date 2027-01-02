export interface CompressedImageResult {
  blob: Blob;
  originalSize: number;
  compressedSize: number;
}

/**
 * Mengompresi gambar di browser menggunakan Canvas API sebelum diunggah
 * ke Supabase Storage (default max 1200px, JPEG kualitas 0.72 → ~100–200 KB).
 */
export async function compressImageToJpeg(
  file: File,
  maxDimension = 1200,
  quality = 0.72
): Promise<CompressedImageResult> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('File gambar tidak dapat dibaca.'));
      el.src = objectUrl;
    });

    let { width, height } = img;
    if (width > maxDimension || height > maxDimension) {
      if (width >= height) {
        height = Math.round((height * maxDimension) / width);
        width = maxDimension;
      } else {
        width = Math.round((width * maxDimension) / height);
        height = maxDimension;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Browser tidak mendukung kompresi gambar.');

    // Latar putih untuk PNG transparan agar tidak jadi hitam saat dikonversi ke JPEG
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error('Gagal mengompresi gambar.'));
        },
        'image/jpeg',
        quality
      );
    });

    return {
      blob,
      originalSize: file.size,
      compressedSize: blob.size
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function formatKb(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
