/**
 * Cross-platform, WebView-safe file download service.
 *
 * - Standard desktop browsers: resolves a Blob (with CSP-safe data: URL decoding),
 *   creates an object URL, and triggers a hidden <a download> with deferred revocation.
 * - iOS PWAs & in-app WebViews: uses `navigator.share({ files })` when supported so
 *   raw `blob:`/`data:` anchor clicks do not navigate the WebView to a blank screen.
 */

export function isWebViewOrIOS(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS) return true;
  return /(FBAN|FBAV|Instagram|Line|Twitter|Snapchat|MicroMessenger|WeChat|WebView|wv|Android.*Version\/[0-9.]*\s+Chrome\/[0-9.]*\s+Mobile)/i.test(
    ua
  );
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(',');
  const meta = comma >= 0 ? dataUrl.slice(0, comma) : '';
  const raw = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  const mime = (meta.match(/data:([^;]+)/) || [])[1] || 'application/octet-stream';
  const isNonBase64 = meta.startsWith('data:') && !meta.includes(';base64');

  if (isNonBase64) {
    return new Blob([decodeURIComponent(raw)], { type: mime });
  }

  const bin = atob(raw);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export class DownloadService {
  public async resolveBlob(source: string | Blob): Promise<Blob> {
    if (typeof source !== 'string') {
      return source;
    }
    if (source.startsWith('data:')) {
      return dataUrlToBlob(source);
    }
    const response = await fetch(source);
    if (!response.ok) {
      throw new Error(`Download failed (${response.status})`);
    }
    return response.blob();
  }

  public async downloadAnchor(blob: Blob, filename = ''): Promise<void> {
    if (typeof document === 'undefined' || !document.body) return;
    const ext = blob.type.split('/')[1]?.split('+')[0] || 'bin';
    const name = filename || (blob instanceof File ? blob.name : '') || `download.${ext}`;
    const blobUrl = URL.createObjectURL(blob);

    try {
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = name;
      a.style.display = 'none';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      if (document.body.contains(a)) {
        document.body.removeChild(a);
      }
    } finally {
      const revokeDelayMs = Math.max(
        2000,
        Math.min(120_000, Math.ceil((blob.size || 0) / 1_000_000) * 1000)
      );
      setTimeout(() => URL.revokeObjectURL(blobUrl), revokeDelayMs);
    }
  }

  public async download(source: string | Blob, filename = ''): Promise<void> {
    const blob = await this.resolveBlob(source);
    const ext = blob.type.split('/')[1]?.split('+')[0] || 'bin';
    const name = filename || (blob instanceof File ? blob.name : '') || `download.${ext}`;

    if (
      isWebViewOrIOS() &&
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof File === 'function'
    ) {
      const file = new File([blob], name, { type: blob.type || 'application/octet-stream' });
      const canShare =
        typeof navigator.canShare !== 'function' || navigator.canShare({ files: [file] });
      if (canShare) {
        try {
          await navigator.share({ files: [file], title: name });
          return;
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            return;
          }
        }
      }
    }

    await this.downloadAnchor(blob, name);
  }
}

export const downloadService = new DownloadService();
