// Regras do sorteio, sem nada de tela.
export const LIMITS = { teams: [4, 48], groups: [2, 12] };
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const letter = (g) => String.fromCharCode(65 + g);

/** Inteiro uniforme em [0, n), com o gerador criptográfico do navegador e sem viés de módulo. */
export function randomInt(n) {
  const limit = Math.floor(2 ** 32 / n) * n;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return buf[0] % n;
}

/** Tamanho de cada grupo, o mais equilibrado possível. */
export function groupSizes(teams, groups) {
  return Array.from({ length: groups }, (_, g) => Math.floor(teams / groups) + (g < teams % groups ? 1 : 0));
}

/** Grupo que recebe o próximo time, ou null se o grupo também for sorteado. */
export function nextGroup(sizes, picks, order) {
  if (order === 'random') return null;
  const used = sizes.map((_, g) => picks.filter((p) => p.group === g).length);
  const open = sizes.map((_, g) => g).filter((g) => used[g] < sizes[g]);
  if (!open.length) return null;
  if (order === 'fill') return open[0];
  return open.reduce((best, g) => (used[g] < used[best] ? g : best), open[0]);
}

export function drawOne(sizes, picks, order) {
  const total = sizes.reduce((a, b) => a + b, 0);
  const taken = new Set(picks.map((p) => p.team));
  const left = Array.from({ length: total }, (_, i) => i).filter((i) => !taken.has(i));
  if (!left.length) return null;
  const used = (g) => picks.filter((p) => p.group === g).length;
  let group = nextGroup(sizes, picks, order);
  if (group === null) {
    const open = sizes.map((_, g) => g).filter((g) => used(g) < sizes[g]);
    group = open[randomInt(open.length)];
  }
  return { team: left[randomInt(left.length)], group, slot: used(group) };
}

/** "1. Time A\n2) Time B" vira ["Time A", "Time B"]. */
export function parseList(text) {
  return text.split(/\r?\n|;|\t/)
    .map((l) => l.replace(/^\s*(?:\d{1,2}\s*[.)\-–]\s*|[-*•]\s+)/, '').trim())
    .filter(Boolean);
}
