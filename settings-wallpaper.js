import { KDE_WALLPAPERS } from './wallpaper-catalog.js';

export const wallpapers = [
  { id: 'hanabi', name: 'Hanabi', author: 'Krystian Zajdel', image: 'assets/plasma-wallpaper-5120.png' },
  ...KDE_WALLPAPERS
];

export async function importWallpaper(file) {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file.');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 1920 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL('image/webp', 0.86);
    if (data.length > 2200000) throw new Error('The image is too large to save. Choose a smaller image.');
    return { wallpaper: 'custom', wallpaperType: 'image', wallpaperName: file.name, wallpaperUrl: data };
  } finally {
    URL.revokeObjectURL(url);
  }
}
