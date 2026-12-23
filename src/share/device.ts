/** iPhone or iPad. iPadOS Safari reports itself as a Mac, but no Mac has a touchscreen. */
export function isIOS({ userAgent, maxTouchPoints }: Pick<Navigator, 'userAgent' | 'maxTouchPoints'>): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}
