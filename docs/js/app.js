import * as api from './backend.js';
import { initAnalytics } from './analytics.js';
import { formatRemaining, labelGuests, splitUrls } from './util.js';

const $ = (id) => document.getElementById(id);
const el = (tag, className, text) => {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text; // ユーザー入力は必ずテキストとして描画
  return e;
};

// 記号は固定の SVG（ユーザー入力は混ぜない）
const svg = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const ICONS = {
  copy: svg('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>'),
  done: svg('<path d="M5 13l4 4L19 7"/>'),
  fail: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
};

let room = null; // 表示中の部屋の状態

function show(view) {
  for (const v of document.querySelectorAll('.view')) v.hidden = v.id !== `view-${view}`;
  window.scrollTo(0, 0);
}

function notice(message = '') {
  $('notice').textContent = message;
  $('notice').hidden = !message;
}

async function copy(text, button) {
  let result = ['done', 'コピー済み'];
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    result = ['fail', 'コピー失敗'];
  }
  button.innerHTML = ICONS[result[0]];
  button.title = result[1];
  setTimeout(() => { button.innerHTML = ICONS.copy; button.title = 'コピー'; }, 1500);
}

// ---------- 部屋の表示 ----------

function openRoom(role, code, extra = {}) {
  room = {
    role, code, stops: [], meta: null, ended: false,
    guests: [], messages: {}, selected: null, read: {}, ...extra,
  };
  const view = $('view-room');
  view.classList.remove('view-host', 'view-guest');
  view.classList.add(`view-${role}`);
  $('room-code').textContent = code;
  $('my-name').textContent = extra.name ?? '';
  $('timer').textContent = '--:--';
  $('timer').className = 'timer';
  $('input').value = '';
  $('btn-home').hidden = true;
  $('confirm-delete').close();
  $('btn-delete').hidden = false;
  $('btn-leave').hidden = false;
  renderGuests();
  renderMessages();
  setLocked(false);
  show('room');

  const current = room;
  const on = (stop) => current.stops.push(stop);
  on(api.watchMeta(code, onMeta));
  if (role === 'host') {
    on(api.watchGuests(code, (v) => {
      current.guests = labelGuests(Object.entries(v ?? {}).map(([id, g]) => ({ id, ...g })));
      if (!current.selected && current.guests.length) current.selected = current.guests[0].id;
      renderGuests();
      renderMessages();
      setLocked(current.ended);
    }));
    on(api.watchAllMessages(code, (v) => {
      current.messages = v ?? {};
      renderGuests();
      renderMessages();
    }));
  } else {
    on(api.watchMyMessages(code, current.guestId, (v) => {
      current.messages = { [current.guestId]: v ?? {} };
      renderMessages();
    }));
  }
  current.timer = setInterval(tick, 250);
}

function stopRoom() {
  if (!room) return;
  clearInterval(room.timer);
  room.stops.splice(0).forEach((stop) => stop());
}

function leaveRoom() {
  stopRoom();
  room = null;
  notice();
  show('top');
}

function onMeta(meta) {
  if (!room || room.ended) return;
  // 削除された、または番号が別の部屋に使われた
  if (!meta || (room.meta && meta.hostUid !== room.meta.hostUid)) {
    const expired = room.meta && room.meta.expiresAt <= api.now();
    return endRoom(expired ? '期限切れ' : '削除されました');
  }
  room.meta = meta;
  tick();
}

function tick() {
  if (!room?.meta || room.ended) return;
  const left = room.meta.expiresAt - api.now();
  if (left <= 0) {
    endRoom('期限切れ');
    return;
  }
  $('timer').textContent = formatRemaining(left);
  $('timer').classList.toggle('warn', left <= 60000);
}

/** 期限切れ・削除。画面の会話は残したまま操作をロックする */
function endRoom(reason) {
  room.ended = true;
  stopRoom();
  $('timer').textContent = reason;
  $('timer').className = 'timer expired';
  $('btn-delete').hidden = true;
  $('confirm-delete').close();
  $('btn-leave').hidden = true;
  $('btn-home').hidden = false;
  setLocked(true);
  if (reason === '期限切れ' && room.role === 'host') api.deleteRoom(room.code).catch(() => {}); // サーバー側のデータも消す
}

function setLocked(locked) {
  const noTarget = room?.role === 'host' && !room.selected;
  $('input').disabled = locked || noTarget;
  $('btn-send-msg').disabled = locked || noTarget;
  $('btn-extend').disabled = locked;
}

function messagesOf(guestId) {
  return Object.entries(room.messages[guestId] ?? {}).sort(([a], [b]) => (a < b ? -1 : 1)).map(([, m]) => m);
}

function renderGuests() {
  if (room.role !== 'host') return;
  $('no-guests').hidden = room.guests.length > 0;
  $('guest-list').replaceChildren(...room.guests.map((g) => {
    const received = messagesOf(g.id).filter((m) => m.sender === 'guest').length;
    if (g.id === room.selected) room.read[g.id] = received;
    const button = el('button', g.id === room.selected ? 'active' : '');
    button.type = 'button';
    button.append(el('span', '', g.label));
    const unread = received - (room.read[g.id] ?? 0);
    if (unread > 0) button.append(el('span', 'unread', String(unread)));
    button.addEventListener('click', () => {
      room.selected = g.id;
      renderGuests();
      renderMessages();
      setLocked(room.ended);
    });
    const li = el('li');
    li.append(button);
    return li;
  }));
}

function messageNode(message, peerName) {
  const mine = message.sender === room.role;
  const node = el('div', `msg ${mine ? 'mine' : ''}`);
  node.append(el('span', 'who', mine ? 'あなた' : peerName));
  const bubble = el('div', 'bubble');
  for (const part of splitUrls(message.text)) {
    if (part.type === 'text') {
      bubble.append(part.value);
      continue;
    }
    const a = el('a', '', part.value);
    a.href = part.value;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    const button = el('button', 'btn ghost icon');
    button.type = 'button';
    button.innerHTML = ICONS.copy;
    button.title = 'コピー';
    button.setAttribute('aria-label', 'URLをコピー');
    button.addEventListener('click', () => copy(part.value, button));
    bubble.append(a, button);
  }
  node.append(bubble);
  return node;
}

function renderMessages() {
  const box = $('messages');
  const guestId = room.role === 'host' ? room.selected : room.guestId;
  const peer = room.role === 'host' ? room.guests.find((g) => g.id === guestId)?.label : 'ホスト';
  $('chat-title').textContent = room.role === 'guest' ? 'ホストとのチャット' : peer ? `${peer} さんとのチャット` : 'チャット';
  const messages = guestId ? messagesOf(guestId) : [];
  if (!messages.length) {
    const sentences = room.role === 'guest'
      ? ['ホストからのメッセージを待っています。', 'こちらから先に送ることもできます。']
      : [guestId ? 'まだメッセージはありません。' : '受け取り側が入室すると会話できます。'];
    const placeholder = el('p', 'placeholder');
    placeholder.append(...sentences.map((s) => el('span', '', s)));
    box.replaceChildren(placeholder);
    return;
  }
  box.replaceChildren(...messages.map((m) => messageNode(m, peer ?? '')));
  box.scrollTop = box.scrollHeight;
}

// ---------- 操作 ----------

/** 二重押しを防いで実行し、失敗は画面に表示する */
async function run(button, task, failMessage) {
  button.disabled = true;
  notice();
  try {
    await task();
  } catch (e) {
    console.error(e);
    notice(failMessage);
  } finally {
    button.disabled = false;
  }
}

$('btn-send').addEventListener('click', () => show('create'));
$('btn-receive').addEventListener('click', () => {
  $('join-code').value = '';
  show('join');
  $('join-code').focus();
});
for (const b of document.querySelectorAll('.back')) b.addEventListener('click', () => { notice(); show('top'); });

$('btn-create').addEventListener('click', (e) => run(e.currentTarget, async () => {
  const minutes = Number(document.querySelector('input[name=minutes]:checked').value);
  const code = await api.createRoom(minutes);
  openRoom('host', code);
}, '部屋を作れませんでした。通信環境を確認して、もう一度お試しください。'));

$('join-code').addEventListener('input', (e) => {
  // 全角数字も受け付ける
  e.target.value = e.target.value.normalize('NFKC').replace(/\D/g, '').slice(0, 4);
});

$('join-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const code = $('join-code').value;
  if (!/^\d{4}$/.test(code)) return notice('4桁の数字を入力してください。');
  run($('btn-join'), async () => {
    const guest = await api.joinRoom(code);
    if (!guest) return notice('その部屋はないか、期限が切れています。');
    openRoom('guest', code, guest);
  }, '入室できませんでした。番号と通信環境を確認してください。');
});

$('btn-copy-code').addEventListener('click', (e) => copy(room.code, e.currentTarget));

$('btn-extend').addEventListener('click', (e) => {
  const current = room;
  run(e.currentTarget, () => api.extendRoom(current.code), '延長できませんでした。')
    .then(() => { if (room === current) setLocked(current.ended); });
});

$('btn-delete').addEventListener('click', () => {
  $('confirm-delete').showModal(); // 最初の「キャンセル」にフォーカスが当たる
});
$('btn-delete-no').addEventListener('click', () => { $('confirm-delete').close(); });
$('btn-delete-yes').addEventListener('click', () => {
  const current = room;
  $('confirm-delete').close();
  run($('btn-delete'), async () => {
    current.ended = true; // 自分の削除による通知は無視する
    try {
      await api.deleteRoom(current.code);
    } catch (err) {
      current.ended = false;
      throw err;
    }
    leaveRoom();
  }, '削除できませんでした。期限が切れると自動的に使えなくなります。');
});

$('btn-leave').addEventListener('click', leaveRoom);
$('btn-home').addEventListener('click', leaveRoom);

$('composer').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('input').value.trim();
  const guestId = room.role === 'host' ? room.selected : room.guestId;
  if (!text || !guestId || room.ended) return;
  $('input').value = '';
  notice();
  const { code, role } = room;
  api.sendMessage(code, guestId, role, text).catch((err) => {
    console.error(err);
    notice('送信できませんでした。');
    if (!$('input').value) $('input').value = text;
  });
});

// PC は Enter で送信（Shift+Enter で改行）。スマホの Enter は改行のまま。
$('input').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.shiftKey || e.isComposing || matchMedia('(pointer: coarse)').matches) return;
  e.preventDefault();
  $('composer').requestSubmit();
});

$('btn-copy-code').innerHTML = ICONS.copy;
initAnalytics();
if (!api.isConfigured) {
  notice('Firebase の設定がまだです。docs/config.js を設定してください（README 参照）。');
  $('btn-send').disabled = $('btn-receive').disabled = true;
}
