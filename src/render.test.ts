import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatTokens, buildBar, prettyModel, render } from './render';

const FILL = '█';
const EMPTY = '░';

test('formatTokens', () => {
  assert.equal(formatTokens(44000), '44K');
  assert.equal(formatTokens(1_000_000), '1.00M');
  assert.equal(formatTokens(1_234_567), '1.23M');
  assert.equal(formatTokens(500), '500');
});

test('buildBar fills proportionally', () => {
  assert.equal(buildBar(0), EMPTY.repeat(10));
  assert.equal(buildBar(100), FILL.repeat(10));
  assert.equal(buildBar(50).length, 10);
  assert.equal(buildBar(50).split(FILL).length - 1, 5);
});

test('prettyModel maps known ids and strips suffix', () => {
  assert.equal(prettyModel('claude-opus-4-8'), 'Opus 4.8');
  assert.equal(prettyModel('claude-opus-4-8[1m]'), 'Opus 4.8');
  assert.equal(prettyModel('algo-desconocido'), 'algo-desconocido');
});

test('render null -> placeholder', () => {
  const r = render(null);
  assert.equal(r.level, 'none');
  assert.match(r.text, /contexto/);
});

test('render computes pct and level', () => {
  const ok = render({ tokens: 100000, limit: 200000, model: 'claude-opus-4-8' });
  assert.match(ok.text, /50%/);
  assert.equal(ok.level, 'normal');
  assert.equal(render({ tokens: 190000, limit: 200000, model: 'claude-opus-4-8' }).level, 'error');
  assert.equal(render({ tokens: 140000, limit: 200000, model: 'claude-opus-4-8' }).level, 'warning');
});

test('render tooltip includes transcript path when ctx.path is set', () => {
  const r = render({ tokens: 100000, limit: 200000, model: 'claude-opus-4-8', path: '/x/y/s.jsonl' });
  assert.match(r.tooltip, /s\.jsonl/);
});
