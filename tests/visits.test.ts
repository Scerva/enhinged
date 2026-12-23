import { describe, expect, it } from 'vitest';
import { visitUrl } from '../src/app/visits';

const visit = { code: 'example', host: 'scerva.github.io', referrer: '', screenWidth: 393, automated: false };

describe('visitUrl', () => {
  it('sends the page, title, screen width and referrer, and nothing else', () => {
    const url = new URL(visitUrl({ ...visit, referrer: 'https://www.reddit.com/' })!);
    expect(url.origin + url.pathname).toBe('https://example.goatcounter.com/count');
    const { rnd, ...sent } = Object.fromEntries(url.searchParams);
    expect(rnd).toBeTruthy();
    expect(sent).toEqual({ p: '/enhinged/', t: 'enhinged', s: '393', r: 'https://www.reddit.com/' });
  });
  it('counts nothing without a code, or away from the public site', () => {
    expect(visitUrl({ ...visit, code: '' })).toBeNull();
    expect(visitUrl({ ...visit, host: 'localhost' })).toBeNull();
    expect(visitUrl({ ...visit, host: 'someone-else.github.io' })).toBeNull();
  });
  it('flags scripted browsers', () => {
    expect(new URL(visitUrl({ ...visit, automated: true })!).searchParams.get('b')).toBe('153');
  });
});
