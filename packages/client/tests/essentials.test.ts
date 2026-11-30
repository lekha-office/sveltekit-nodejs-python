import { describe, it, expect, afterEach, vi } from 'vitest';
import { ErrorCtrl } from '../src/lib/controllers/ErrorCtrl.svelte.js';
import { formatHttpError, stripHtmlNoise } from '../src/lib/utils/errorFormatter.js';
import { copyToClipboard } from '../src/lib/utils/clipboard.js';
import { InertialSwipe } from '../src/lib/utils/inertialSwipe.js';

describe('client essentials', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('ErrorCtrl sanitizes, bounds to 10 items, and dismisses cleanly', () => {
    const ctrl = new ErrorCtrl();
    for (let i = 0; i < 12; i++) {
      ctrl.push(`  msg-${i}\u0000  `, 'network', 0);
    }
    expect(ctrl.errors).toHaveLength(10);
    expect(ctrl.errors[0].message).toBe('msg-2');

    const id = ctrl.errors[0].id;
    ctrl.dismiss(id);
    expect(ctrl.errors).toHaveLength(9);
    ctrl.clear();
    expect(ctrl.errors).toHaveLength(0);
  });

  it('errorFormatter maps HTTP statuses and strips HTML noise', () => {
    expect(stripHtmlNoise('<html><body><h1>502 Bad Gateway</h1></body></html>')).toBe('502 Bad Gateway');
    const formatted = formatHttpError(503, '<p>Upstream busy</p>');
    expect(formatted.summary).toBe('Service temporarily unavailable');
    expect(formatted.details).toBe('Upstream busy');
  });

  it('copyToClipboard uses navigator.clipboard when available', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    expect(await copyToClipboard('hello')).toBe(true);
    expect(writeText).toHaveBeenCalledWith('hello');
    expect(await copyToClipboard('')).toBe(false);
  });

  it('InertialSwipe clamps overscroll drag within elastic bounds', () => {
    const swipe = new InertialSwipe();
    const fakeEl = { scrollWidth: 500, clientWidth: 200, scrollLeft: 0 } as unknown as HTMLElement;
    swipe.bind(fakeEl);
    swipe.start(100);
    expect(swipe.applyDrag(200, 0)).toBe(-35); // elastic left overscroll (100 * 0.35 * -1)
    swipe.unbind();
  });
});
