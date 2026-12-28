import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatRemaining, labelGuests, randomRoomCode, splitUrls } from '../docs/js/util.js';
import { FLOWERS } from '../docs/js/flowers.js';

const urls = (t) => splitUrls(t).filter((p) => p.type === 'url').map((p) => p.value);

test('部屋番号はゼロ埋め4桁', () => {
  for (let i = 0; i < 500; i++) assert.match(randomRoomCode(), /^\d{4}$/);
});

test('残り時間の表示', () => {
  assert.equal(formatRemaining(298000), '04:58');
  assert.equal(formatRemaining(1), '00:01');
  assert.equal(formatRemaining(-5), '00:00');
});

test('URLの抽出と末尾の句読点', () => {
  assert.deepEqual(urls('見て https://example.com/a?b=1&c=2。次'), ['https://example.com/a?b=1&c=2']);
  assert.deepEqual(urls('(http://example.com/x).'), ['http://example.com/x']);
  assert.deepEqual(urls('https://ja.wikipedia.org/wiki/A_(b)'), ['https://ja.wikipedia.org/wiki/A_(b)']);
});

test('危険なスキームはリンクにしない', () => {
  assert.deepEqual(urls('javascript:alert(1) data:text/html,x ftp://a http://'), []);
});

test('分割しても本文は変わらない', () => {
  const t = '<img onerror=1> https://a.example/。\nあと https://b.example/ です';
  assert.equal(splitUrls(t).map((p) => p.value).join(''), t);
});

test('同じ名前は番号で区別', () => {
  const g = labelGuests([{ name: 'ユリ', joinedAt: 2 }, { name: 'ユリ', joinedAt: 1 }]);
  assert.deepEqual(g.map((x) => x.label), ['ユリ', 'ユリ (2)']);
});

test('花の名前', () => {
  assert.equal(new Set(FLOWERS).size, FLOWERS.length);
  assert.ok(FLOWERS.includes('ヒヤシンス'));
});
