export const MAX_AVATAR_FILE_BYTES = 10 * 1024 * 1024; // 10 MB upload limit
export const MAX_AVATAR_DATA_URL_LENGTH = 65_000;
export const AVATAR_SIZE_PX = 160;

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export function isValidAvatarUrl(value) {
  if (value == null) return true;
  if (value.length < 10 || value.length > MAX_AVATAR_DATA_URL_LENGTH) return false;
  return (
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value) ||
    /^https:\/\/\S+$/.test(value)
  );
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read the selected image file.'));
    img.src = src;
  });
}

/**
 * Validates, center-crops into a crisp square avatar, and compresses the uploaded image
 * into a bounded JPEG data URI so it saves and syncs reliably in the database across all clients.
 */
export async function processAvatarFile(file) {
  if (!file.type || !ALLOWED_IMAGE_MIME.has(file.type.toLowerCase())) {
    throw new Error('Please upload a JPG, PNG, WebP, or GIF image.');
  }
  if (file.size > MAX_AVATAR_FILE_BYTES) {
    throw new Error('Image file must be 10 MB or smaller.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = (await loadImageElement(objectUrl)) as HTMLImageElement;
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      throw new Error('Selected image appears to be empty or corrupted.');
    }

    const cropSide = Math.min(width, height);
    const sx = Math.floor((width - cropSide) / 2);
    const sy = Math.floor((height - cropSide) / 2);

    const attempts = [
      { size: AVATAR_SIZE_PX, quality: 0.84 },
      { size: 128, quality: 0.72 },
      { size: 96, quality: 0.62 },
    ];

    for (const attempt of attempts) {
      const canvas = document.createElement('canvas');
      canvas.width = attempt.size;
      canvas.height = attempt.size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Browser canvas is unavailable to process the profile picture.');
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, attempt.size, attempt.size);
      ctx.drawImage(img, sx, sy, cropSide, cropSide, 0, 0, attempt.size, attempt.size);

      const dataUrl = canvas.toDataURL('image/jpeg', attempt.quality);
      if (isValidAvatarUrl(dataUrl)) {
        return dataUrl;
      }
    }

    throw new Error('Image could not be compressed under the profile size limit. Please choose another image.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
