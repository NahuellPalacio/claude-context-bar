import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
  encodeProjectDir,
  parseUsageFromContent,
  detectLimit,
  findActiveTranscript,
  readContext,
} from './transcript';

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

test('findActiveTranscript matches workspace dir (case-insensitive) and picks newest', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ccb-'));
  const projDir = path.join(root, 'c--Work');
  fs.mkdirSync(projDir);
  const older = path.join(projDir, 'old.jsonl');
  const newer = path.join(projDir, 'new.jsonl');
  fs.writeFileSync(older, JSON.stringify({ message: { model: 'claude-opus-4-8', usage: { input_tokens: 1, cache_read_input_tokens: 1, cache_creation_input_tokens: 1 } } }));
  fs.writeFileSync(newer, JSON.stringify({ message: { model: 'claude-opus-4-8', usage: { input_tokens: 10, cache_read_input_tokens: 30000, cache_creation_input_tokens: 4000 } } }));
  const future = new Date(Date.now() + 10000);
  fs.utimesSync(newer, future, future);

  const found = findActiveTranscript(root, 'c:\\Work');
  assert.equal(found && path.basename(found), 'new.jsonl');

  const ctx = readContext(root, 'c:\\Work', 'auto');
  assert.ok(ctx !== null);
  assert.equal(ctx.tokens, 34010);
  assert.equal(ctx.model, 'claude-opus-4-8');
  assert.equal(ctx.limit, 200000);
  assert.equal(path.basename(ctx.path!), 'new.jsonl');
});

test('findActiveTranscript falls back to global newest when no workspace match', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ccb-'));
  const other = path.join(root, 'C--Users-x-Documents-Foo');
  fs.mkdirSync(other);
  const f = path.join(other, 's.jsonl');
  fs.writeFileSync(f, JSON.stringify({ message: { model: 'claude-opus-4-8', usage: { input_tokens: 5, cache_read_input_tokens: 5, cache_creation_input_tokens: 5 } } }));
  const found = findActiveTranscript(root, 'c:\\NoExiste');
  assert.equal(found && path.basename(found), 's.jsonl');
});

test('readContext returns null when projectsRoot missing', () => {
  assert.equal(readContext(path.join(os.tmpdir(), 'no-existe-ccb-xyz'), 'c:\\Work', 'auto'), null);
});
