// Um relógio só para todas as animações: "Pular" apenas acelera o tempo.
const jobs = new Set();
export const clock = { speed: 1 };
export function tween(ms, fn = () => {}) {
  return new Promise((done) => jobs.add({ t: 0, ms, fn, done }));
}
export const wait = (ms) => tween(ms);
export function tick(dt) {
  for (const j of [...jobs]) {
    j.t += dt * 1000;
    const k = Math.min(1, j.t / j.ms);
    j.fn(k);
    if (k === 1) { jobs.delete(j); j.done(); }
  }
}
export const ease = {
  out: (k) => 1 - (1 - k) ** 3,
  in: (k) => k ** 3,
  io: (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2),
  back: (k) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2,
};
