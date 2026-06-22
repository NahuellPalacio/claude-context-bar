import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeProjectDir, parseUsageFromContent, detectLimit } from './transcript';

test('encodeProjectDir replaces non-alphanumerics, preserves case', () => {
  assert.equal(encodeProjectDir('c:\\Work'), 'c--Work');
  assert.equal(
    encodeProjectDir('C:\\Users\\x\\Documents\\Sumarios-code'),
    'C--Users-x-Documents-Sumarios-code'
  );
});

test('parseUsageFromContent picks last usage line and sums tokens', () => {
  const lines = [
    JSON.stringify({ message: { model: 'claude-opus-4-8', usage: { input_tokens: 1, cache_read_input_tokens: 10, cache_creation_input_tokens: 100 } } }),
    'no es json',
    JSON.stringify({ message: { model: 'claude-opus-4-8', usage: { input_tokens: 2, cache_read_input_tokens: 20000, cache_creation_input_tokens: 2000 } } }),
  ].join('\n');
  assert.deepEqual(parseUsageFromContent(lines), { tokens: 22002, model: 'claude-opus-4-8' });
});

test('parseUsageFromContent returns null when no usage', () => {
  assert.equal(parseUsageFromContent('{"foo":1}\n{"bar":2}'), null);
});

test('detectLimit honors setting and auto heuristics', () => {
  assert.equal(detectLimit('1m', 'claude-opus-4-8', 5), 1_000_000);
  assert.equal(detectLimit('200k', 'claude-opus-4-8[1m]', 999999), 200_000);
  assert.equal(detectLimit('auto', 'claude-opus-4-8[1m]', 5), 1_000_000);
  assert.equal(detectLimit('auto', 'claude-opus-4-8', 250000), 1_000_000);
  assert.equal(detectLimit('auto', 'claude-opus-4-8', 50000), 200_000);
});
