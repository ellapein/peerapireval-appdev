import { describe, expect, it } from 'vitest';
import { isValidAvatarUrl, MAX_AVATAR_DATA_URL_LENGTH } from '../avatarImage';

describe('isValidAvatarUrl', () => {
  it('accepts null and undefined for default initials fallback', () => {
    expect(isValidAvatarUrl(null)).toBe(true);
    expect(isValidAvatarUrl(undefined)).toBe(true);
  });

  it('accepts valid HTTPS photo URLs and bounded JPEG/PNG/WebP data URIs', () => {
    expect(isValidAvatarUrl('https://lh3.googleusercontent.com/a/avatar123')).toBe(true);
    expect(isValidAvatarUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg==')).toBe(true);
    expect(isValidAvatarUrl('data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==')).toBe(true);
    expect(isValidAvatarUrl('data:image/webp;base64,UklGRh4AAABXRUJQ')).toBe(true);
  });

  it('rejects insecure URLs, non-image data URIs, and oversized payloads', () => {
    expect(isValidAvatarUrl('http://example.com/photo.jpg')).toBe(false);
    expect(isValidAvatarUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
    expect(isValidAvatarUrl('javascript:alert(1)')).toBe(false);
    const oversized = `data:image/jpeg;base64,${'A'.repeat(MAX_AVATAR_DATA_URL_LENGTH)}`;
    expect(isValidAvatarUrl(oversized)).toBe(false);
  });
});
