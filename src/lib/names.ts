/** Words that say nothing about which business it is. */
const NOISE = new Set(['the', 'and', 'llc', 'inc', 'co', 'company', 'ltd', 'corp']);

export function words(name: string): string[] {
  const all = name.toLowerCase().replace(/['’]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
  const kept = all.filter((w) => !NOISE.has(w));
  return [...new Set(kept.length ? kept : all)];
}

/** 0 to 1: how many words two names share. It only decides what to show a
 *  person, and in what order. Nothing links because of this number. */
export function similarity(a: string, b: string): number {
  const x = words(a), y = words(b);
  if (!x.length || !y.length) return 0;
  return (2 * x.filter((w) => y.includes(w)).length) / (x.length + y.length);
}
