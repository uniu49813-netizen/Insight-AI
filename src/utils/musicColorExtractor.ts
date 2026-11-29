/**
 * Music Thumbnail Ambient Color Extractor
 * Accurately samples the thumbnail of the music currently playing in the music player
 * and dynamically synchronizes the letter backlighting and moving wave highlight
 * of assistant chat responses and user messages with that exact color.
 */

export interface MusicThumbnailPalette {
  dominantHex: string;       // Exact dominant color of the music thumbnail
  primaryPastel: string;     // Soft pastel highlight for the moving letter wave
  ambientGlow: string;       // Soft backlighting halo (text-shadow glow)
  tintedBase: string;        // Ambient tinted stop in the gradient
  rgb: [number, number, number];
}

// Neutral default soft moonlight backlighting when music is idle
const DEFAULT_PALETTE: MusicThumbnailPalette = {
  dominantHex: '#a1a1aa',
  primaryPastel: '#f4f4f5',
  ambientGlow: 'rgba(255, 255, 255, 0.18)',
  tintedBase: 'rgba(228, 228, 231, 0.12)',
  rgb: [228, 228, 231]
};

// Curated high-fidelity fallback palettes for popular music genres & themes
const FALLBACK_GENRE_PALETTES: Record<string, MusicThumbnailPalette> = {
  lofi: {
    dominantHex: '#ec4899', // Sakura Pink
    primaryPastel: '#fbcfe8',
    ambientGlow: 'rgba(244, 114, 182, 0.42)',
    tintedBase: 'rgba(251, 207, 232, 0.2)',
    rgb: [236, 72, 153]
  },
  chill: {
    dominantHex: '#6366f1', // Indigo Night
    primaryPastel: '#c7d2fe',
    ambientGlow: 'rgba(129, 140, 248, 0.42)',
    tintedBase: 'rgba(199, 210, 254, 0.18)',
    rgb: [99, 102, 241]
  },
  synth: {
    dominantHex: '#a855f7', // Cyber Purple
    primaryPastel: '#e9d5ff',
    ambientGlow: 'rgba(192, 132, 252, 0.45)',
    tintedBase: 'rgba(233, 213, 255, 0.2)',
    rgb: [168, 85, 247]
  },
  piano: {
    dominantHex: '#06b6d4', // Ocean Cyan
    primaryPastel: '#cffafe',
    ambientGlow: 'rgba(34, 211, 238, 0.42)',
    tintedBase: 'rgba(207, 250, 254, 0.18)',
    rgb: [6, 182, 212]
  },
  jazz: {
    dominantHex: '#f59e0b', // Sunset Amber
    primaryPastel: '#fef3c7',
    ambientGlow: 'rgba(245, 158, 11, 0.42)',
    tintedBase: 'rgba(254, 243, 199, 0.18)',
    rgb: [245, 158, 11]
  },
  phonk: {
    dominantHex: '#f43f5e', // Crimson Neon
    primaryPastel: '#ffe4e6',
    ambientGlow: 'rgba(244, 63, 94, 0.45)',
    tintedBase: 'rgba(254, 205, 211, 0.2)',
    rgb: [244, 63, 94]
  },
  ambient: {
    dominantHex: '#10b981', // Forest Mint
    primaryPastel: '#d1fae5',
    ambientGlow: 'rgba(52, 211, 153, 0.4)',
    tintedBase: 'rgba(209, 250, 229, 0.18)',
    rgb: [16, 185, 129]
  }
};

/**
 * Convert RGB to Hex string
 */
function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map(x => {
    const hex = x.toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  }).join('');
}

/**
 * Generate full palette from RGB values matched to thumbnail
 */
function generatePaletteFromRGB(r: number, g: number, b: number): MusicThumbnailPalette {
  const dominantHex = rgbToHex(r, g, b);

  // Convert to HSL to calculate optimal readable pastel highlight and glowing halo
  const rNorm = r / 255;
  const gNorm = g / 255;
  const bNorm = b / 255;

  const max = Math.max(rNorm, gNorm, bNorm);
  const min = Math.min(rNorm, gNorm, bNorm);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rNorm: h = (gNorm - bNorm) / d + (gNorm < bNorm ? 6 : 0); break;
      case gNorm: h = (bNorm - rNorm) / d + 2; break;
      case bNorm: h = (rNorm - gNorm) / d + 4; break;
    }
    h /= 6;
  }

  const hue = Math.round(h * 360);
  const sat = Math.min(75, Math.max(45, Math.round(s * 100)));
  const pastelLight = 86; // High lightness ensures letters remain crisp and readable

  const primaryPastel = `hsl(${hue}, ${sat}%, ${pastelLight}%)`;
  const ambientGlow = `hsla(${hue}, ${Math.min(90, sat + 15)}%, 68%, 0.42)`;
  const tintedBase = `hsla(${hue}, ${sat}%, 82%, 0.18)`;

  return {
    dominantHex,
    primaryPastel,
    ambientGlow,
    tintedBase,
    rgb: [r, g, b]
  };
}

/**
 * Fallback generator when image pixel read is blocked by cross-origin
 */
function getFallbackPalette(text: string): MusicThumbnailPalette {
  const lower = text.toLowerCase();
  for (const [key, palette] of Object.entries(FALLBACK_GENRE_PALETTES)) {
    if (lower.includes(key)) return palette;
  }

  // Generate deterministic hue from track title / artist
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = text.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue = Math.abs(hash) % 360;
  const primaryPastel = `hsl(${hue}, 65%, 86%)`;
  const ambientGlow = `hsla(${hue}, 80%, 70%, 0.42)`;
  const tintedBase = `hsla(${hue}, 60%, 82%, 0.18)`;

  return {
    dominantHex: `hsl(${hue}, 70%, 55%)`,
    primaryPastel,
    ambientGlow,
    tintedBase,
    rgb: [210, 200, 240]
  };
}

// In-memory cache for extracted thumbnail colors to prevent duplicate image loading
const colorCache = new Map<string, MusicThumbnailPalette>();

/**
 * Extract the dominant color from a music thumbnail URL
 */
export async function extractMusicThumbnailColor(
  thumbnailUrl?: string,
  trackFallbackText: string = ''
): Promise<MusicThumbnailPalette> {
  if (!thumbnailUrl) {
    return getFallbackPalette(trackFallbackText);
  }

  if (colorCache.has(thumbnailUrl)) {
    return colorCache.get(thumbnailUrl)!;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    const timeout = setTimeout(() => {
      const fallback = getFallbackPalette(trackFallbackText);
      colorCache.set(thumbnailUrl, fallback);
      resolve(fallback);
    }, 1200);

    img.onload = () => {
      clearTimeout(timeout);
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const fallback = getFallbackPalette(trackFallbackText);
          colorCache.set(thumbnailUrl, fallback);
          resolve(fallback);
          return;
        }

        // Downsample to 28x28 for quick, high-quality pixel color extraction
        const size = 28;
        canvas.width = size;
        canvas.height = size;
        ctx.drawImage(img, 0, 0, size, size);

        const data = ctx.getImageData(0, 0, size, size).data;
        let bestR = 0;
        let bestG = 0;
        let bestB = 0;
        let maxVibrancyScore = -1;

        let avgR = 0;
        let avgG = 0;
        let avgB = 0;
        let validPixels = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];

          if (a < 120) continue;

          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const diff = max - min; // Saturation indicator

          // Skip completely black borders, ultra-dark noise, or pure blown-out white
          if (max < 38) continue;
          if (min > 240) continue;

          avgR += r;
          avgG += g;
          avgB += b;
          validPixels++;

          // Vibrancy score: prioritize pixels with rich saturation and medium lightness
          const vibrancy = diff * (1 - Math.abs((r + g + b) / 3 - 128) / 128);
          if (vibrancy > maxVibrancyScore) {
            maxVibrancyScore = vibrancy;
            bestR = r;
            bestG = g;
            bestB = b;
          }
        }

        let palette: MusicThumbnailPalette;
        if (maxVibrancyScore > 15) {
          palette = generatePaletteFromRGB(bestR, bestG, bestB);
        } else if (validPixels > 0) {
          palette = generatePaletteFromRGB(
            Math.round(avgR / validPixels),
            Math.round(avgG / validPixels),
            Math.round(avgB / validPixels)
          );
        } else {
          palette = getFallbackPalette(trackFallbackText);
        }

        colorCache.set(thumbnailUrl, palette);
        resolve(palette);
      } catch (err) {
        const fallback = getFallbackPalette(trackFallbackText);
        colorCache.set(thumbnailUrl, fallback);
        resolve(fallback);
      }
    };

    img.onerror = () => {
      clearTimeout(timeout);
      const fallback = getFallbackPalette(trackFallbackText);
      colorCache.set(thumbnailUrl, fallback);
      resolve(fallback);
    };

    img.src = thumbnailUrl;
  });
}

/**
 * Apply the extracted thumbnail color palette to document root CSS variables
 */
export function applyMusicBacklightToDOM(palette: MusicThumbnailPalette, isPlaying: boolean = true): void {
  if (typeof document === 'undefined') return;

  const root = document.documentElement;

  if (!isPlaying) {
    // When music is paused/inactive, maintain a gentle subtle ambient glow
    root.style.setProperty('--letter-wave-highlight', '#ffffff');
    root.style.setProperty('--letter-wave-glow', 'rgba(255, 255, 255, 0.15)');
    root.style.setProperty('--letter-wave-tint', 'rgba(228, 228, 231, 0.12)');
    root.style.setProperty('--letter-thumbnail-color', palette.dominantHex);
    root.classList.remove('music-backlight-active');
    return;
  }

  root.style.setProperty('--letter-wave-highlight', palette.primaryPastel);
  root.style.setProperty('--letter-wave-glow', palette.ambientGlow);
  root.style.setProperty('--letter-wave-tint', palette.tintedBase);
  root.style.setProperty('--letter-thumbnail-color', palette.dominantHex);
  root.classList.add('music-backlight-active');
}

/**
 * High-level helper: extracts color from current track and applies to DOM immediately
 */
export async function updateMusicThumbnailColor(track: any, isPlaying: boolean): Promise<MusicThumbnailPalette> {
  const thumbUrl = track?.thumbnail || 
    (track?.youtubeId ? `https://img.youtube.com/vi/${track.youtubeId}/hqdefault.jpg` : '');
  const trackText = `${track?.title || ''} ${track?.artist || ''} ${track?.genre || ''}`;

  const palette = await extractMusicThumbnailColor(thumbUrl, trackText);
  applyMusicBacklightToDOM(palette, isPlaying);
  return palette;
}

// Initial subtle initialization
if (typeof document !== 'undefined') {
  try {
    applyMusicBacklightToDOM(DEFAULT_PALETTE, false);
  } catch (e) {}
}
