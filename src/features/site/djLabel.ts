/** Station streamer names sometimes already start with "DJ". */
export function djLabel(name: string | null): string {
  const clean = name?.trim();
  if (!clean) return 'DJ en vivo';
  return /^dj\b/i.test(clean) ? `${clean} en vivo` : `DJ ${clean} en vivo`;
}
