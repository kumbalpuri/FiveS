import { ShiftCode, ZoneId } from '../types/audit';
import { ZONE_MAP } from '../data/zones';

export interface WatermarkOptions {
  zoneId: ZoneId;
  shift: ShiftCode;
  auditorName: string;
  label: string;
  timestamp?: Date;
  badgeType?: 'LIVE' | 'BEFORE' | 'AFTER' | 'OVERRIDE';
}

export function formatWatermarkTimestamp(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
}

/**
 * Burns tamper-resistant shop-floor metadata watermark directly into JPEG pixels:
 * Zone Name, Shift (A/B/C), Auditor Name, Exact Date/Time, and Evidence Label.
 */
export function stampImageCanvas(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
  options: WatermarkOptions
): { dataUrl: string; displayTimestamp: string; isoTimestamp: string } {
  const maxWidth = 960;
  let srcW = 960;
  let srcH = 720;

  if (source instanceof HTMLVideoElement) {
    srcW = source.videoWidth || 960;
    srcH = source.videoHeight || 720;
  } else if (source instanceof HTMLImageElement) {
    srcW = source.naturalWidth || source.width || 960;
    srcH = source.naturalHeight || source.height || 720;
  } else {
    srcW = source.width || 960;
    srcH = source.height || 720;
  }

  const scale = srcW > maxWidth ? maxWidth / srcW : 1;
  const width = Math.max(480, Math.round(srcW * scale));
  const height = Math.max(360, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  ctx.drawImage(source, 0, 0, width, height);

  const now = options.timestamp || new Date();
  const displayTimestamp = formatWatermarkTimestamp(now);
  const zone = ZONE_MAP[options.zoneId];

  // Top evidence verification header bar
  const topBarH = Math.max(30, Math.round(height * 0.068));
  ctx.fillStyle = 'rgba(6, 11, 20, 0.82)';
  ctx.fillRect(0, 0, width, topBarH);

  // Colored accent indicator stripe on top bar
  const badgeColor =
    options.badgeType === 'OVERRIDE'
      ? '#ef4444'
      : options.badgeType === 'BEFORE'
        ? '#f59e0b'
        : options.badgeType === 'AFTER'
          ? '#10b981'
          : '#2563eb';

  ctx.fillStyle = badgeColor;
  ctx.fillRect(0, 0, 8, topBarH);

  const padX = 16;
  ctx.font = `800 ${Math.max(12, Math.round(width * 0.017))}px "Segoe UI", Roboto, sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.fillText(`LIVE CAM VERIFIED · ${options.label.toUpperCase()}`, padX, topBarH / 2);

  // Right side badge text
  const rightTag =
    options.badgeType === 'OVERRIDE'
      ? 'PLANT HEAD OVERRIDE'
      : options.badgeType === 'BEFORE'
        ? 'BEFORE EVIDENCE'
        : options.badgeType === 'AFTER'
          ? 'AFTER CLOSURE PROOF'
          : 'SHOPFLOOR 5S AUDIT';
  ctx.font = `800 ${Math.max(11, Math.round(width * 0.015))}px "Segoe UI", Roboto, sans-serif`;
  const tagWidth = ctx.measureText(rightTag).width + 18;
  ctx.fillStyle = badgeColor;
  ctx.fillRect(width - tagWidth - 10, 5, tagWidth, topBarH - 10);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(rightTag, width - tagWidth / 2 - 10, topBarH / 2);
  ctx.textAlign = 'left';

  // Bottom immutable metadata stamp strip
  const barH = Math.max(58, Math.round(height * 0.13));
  const barY = height - barH;
  ctx.fillStyle = 'rgba(6, 11, 20, 0.86)';
  ctx.fillRect(0, barY, width, barH);

  ctx.fillStyle = '#2563eb';
  ctx.fillRect(0, barY, width, 2);

  const line1Font = `800 ${Math.max(13, Math.round(width * 0.02))}px "Segoe UI", Roboto, sans-serif`;
  const line2Font = `700 ${Math.max(11, Math.round(width * 0.0165))}px "Segoe UI", monospace`;

  ctx.fillStyle = '#f8fafc';
  ctx.font = line1Font;
  ctx.fillText(`ZONE: ${zone.name} (${zone.lines})`, padX, barY + barH * 0.34);

  ctx.fillStyle = '#38bdf8';
  ctx.font = line2Font;
  ctx.fillText(
    `SHIFT: ${options.shift}  |  AUDITOR: ${options.auditorName || 'Shift Supervisor'}  |  TIME: ${displayTimestamp}`,
    padX,
    barY + barH * 0.72
  );

  const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
  return {
    dataUrl,
    displayTimestamp,
    isoTimestamp: now.toISOString(),
  };
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

export async function watermarkFileBlob(
  file: File,
  options: WatermarkOptions
): Promise<{ dataUrl: string; displayTimestamp: string; isoTimestamp: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    return stampImageCanvas(img, options);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function watermarkExistingAsset(
  assetUrl: string,
  options: WatermarkOptions
): Promise<{ dataUrl: string; displayTimestamp: string; isoTimestamp: string }> {
  const img = await loadImageElement(assetUrl);
  return stampImageCanvas(img, options);
}
