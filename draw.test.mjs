import test from 'node:test';
import assert from 'node:assert/strict';
import { drawOne, groupSizes, parseList } from './src/draw.js';

test('todo time cai em exatamente um grupo, sem estourar vagas', () => {
  for (const order of ['rotate', 'fill', 'random'])
    for (let t = 4; t <= 48; t++)
      for (let g = 2; g <= Math.min(12, t >> 1); g++) {
        const sizes = groupSizes(t, g), picks = [];
        for (let p; (p = drawOne(sizes, picks, order)); ) picks.push(p);
        assert.equal(new Set(picks.map((p) => p.team)).size, t);
        assert.equal(new Set(picks.map((p) => `${p.group}-${p.slot}`)).size, t);
        sizes.forEach((s, i) => assert.equal(picks.filter((p) => p.group === i).length, s));
      }
});

test('cada time tem a mesma chance em cada grupo', () => {
  for (const order of ['rotate', 'fill', 'random']) {
    const n = 8000, hits = [0, 0, 0, 0], sizes = groupSizes(8, 4);
    for (let i = 0; i < n; i++) {
      const picks = [];
      for (let p; (p = drawOne(sizes, picks, order)); ) picks.push(p);
      hits[picks.find((p) => p.team === 0).group]++;
    }
    hits.forEach((h) => assert.ok(Math.abs(h / n - 0.25) < 0.035, `${order}: ${hits}`));
  }
});

test('lista colada do WhatsApp', () => {
  assert.deepEqual(parseList('1. São José\n2) Sta. Rita\n\n- 100% Jesus\n12 Apóstolos'), ['São José', 'Sta. Rita', '100% Jesus', '12 Apóstolos']);
});
