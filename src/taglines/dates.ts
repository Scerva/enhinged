/** "2025-07-28" → "July 28, 2025". The key is already a local date, so format it in UTC. */
export function dayLabel(key: string): string {
  const d = new Date(`${key}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? key : d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}
