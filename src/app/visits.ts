import { GOATCOUNTER_CODE } from '../config';

const SITE_HOST = 'scerva.github.io';
const SITE_PATH = '/enhinged/';

type Visit = { code: string; host: string; referrer: string; screenWidth: number; automated: boolean };

/**
 * The GoatCounter address that records one page visit, or null when this visit shouldn't be counted:
 * no code set, or a copy of the site running anywhere but its public address.
 */
export function visitUrl({ code, host, referrer, screenWidth, automated }: Visit): string | null {
  if (!code || host !== SITE_HOST) return null;
  const q = new URLSearchParams({ p: SITE_PATH, t: 'enhinged', s: String(screenWidth) });
  if (referrer) q.set('r', referrer);
  // 153 is GoatCounter's flag for a browser driven by a script.
  if (automated) q.set('b', '153');
  q.set('rnd', Math.random().toString(36).slice(2, 7));
  return `https://${code}.goatcounter.com/count?${q}`;
}

/**
 * Call once, on page load. Sent from here instead of GoatCounter's own script so that no third-party
 * code runs on the page that reads someone's export.
 */
export function countVisit(): void {
  try {
    const url = visitUrl({
      code: GOATCOUNTER_CODE,
      host: location.hostname,
      referrer: document.referrer,
      screenWidth: screen.width,
      automated: navigator.webdriver,
    });
    if (url) navigator.sendBeacon(url);
  } catch {
    // A missed count must never get in the way of the page.
  }
}
