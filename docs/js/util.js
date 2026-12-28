// DOM に依存しない小さな関数（tests/util.test.js で確認）

export function randomInt(max) {
  const a = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / max) * max; // 偏りをなくす
  do crypto.getRandomValues(a); while (a[0] >= limit);
  return a[0] % max;
}

export const randomRoomCode = () => String(randomInt(10000)).padStart(4, '0');

export function formatRemaining(ms) {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const mm = String(Math.floor(sec / 60)).padStart(2, '0');
  return `${mm}:${String(sec % 60).padStart(2, '0')}`;
}

// http(s) だけを対象にする。全角の句読点・括弧や空白で区切る。
const URL_RE = /https?:\/\/[^\s<>"'`　、。，「」『』（）【】＜＞]+/gi;

function trimTail(url) {
  for (;;) {
    const c = url.at(-1);
    const unbalanced = (open, close) => c === close && url.split(open).length < url.split(close).length;
    if ('.,!?:;'.includes(c) || unbalanced('(', ')') || unbalanced('[', ']') || unbalanced('{', '}')) {
      url = url.slice(0, -1);
    } else return url;
  }
}

function isWebUrl(s) {
  try {
    return ['http:', 'https:'].includes(new URL(s).protocol);
  } catch {
    return false;
  }
}

/** 本文を [{type:'text'|'url', value}] に分ける */
export function splitUrls(text) {
  const parts = [];
  let last = 0;
  for (const m of text.matchAll(URL_RE)) {
    const url = trimTail(m[0]);
    if (!isWebUrl(url)) continue;
    if (m.index > last) parts.push({ type: 'text', value: text.slice(last, m.index) });
    parts.push({ type: 'url', value: url });
    last = m.index + url.length;
  }
  if (last < text.length) parts.push({ type: 'text', value: text.slice(last) });
  return parts;
}

/** 同じ花の名前が重なったら、入室順に番号を付けて区別する */
export function labelGuests(guests) {
  const seen = new Map();
  return [...guests]
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .map((g) => {
      const n = (seen.get(g.name) || 0) + 1;
      seen.set(g.name, n);
      return { ...g, label: n > 1 ? `${g.name} (${n})` : g.name };
    });
}
