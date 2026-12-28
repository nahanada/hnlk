// Firebase (Anonymous Auth + Realtime Database) とのやり取りをまとめる。
//
// rooms/{4桁}/meta                       : hostUid, createdAt, expiresAt, status
// rooms/{4桁}/guests/{guestUid}          : name, joinedAt
// rooms/{4桁}/messages/{guestUid}/{id}   : sender ('host'|'guest'), text, createdAt
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import { initializeAuth, inMemoryPersistence, signInAnonymously } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {
  getDatabase, ref, child, get, set, push, remove, onValue, increment, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js';
import { firebaseConfig } from '../config.js';
import { randomInt, randomRoomCode } from './util.js';
import { FLOWERS } from './flowers.js';

export const isConfigured = !Object.values(firebaseConfig).some((v) => v.includes('YOUR_'));

let db;
let auth;
let offset = 0; // サーバー時刻との差（端末の時計がずれていても期限を合わせる）

async function connect() {
  if (!db) {
    const app = initializeApp(firebaseConfig);
    // セッションを復元しない方針なので、認証はメモリ上だけに持つ
    auth = initializeAuth(app, { persistence: inMemoryPersistence });
    db = getDatabase(app);
    onValue(ref(db, '.info/serverTimeOffset'), (s) => { offset = s.val() || 0; });
  }
  if (!auth.currentUser) await signInAnonymously(auth);
  return auth.currentUser.uid;
}

export const now = () => Date.now() + offset;

const roomRef = (code, path = '') => ref(db, `rooms/${code}${path}`);
const isLive = (meta) => !!meta && meta.expiresAt > now();
const readMeta = async (code) => (await get(roomRef(code, '/meta'))).val();

export async function createRoom(minutes) {
  const uid = await connect();
  let lastError;
  for (let i = 0; i < 20; i++) {
    const code = randomRoomCode();
    if (isLive(await readMeta(code))) continue;
    try {
      // ノード全体を置き換えるので、期限切れの部屋に残っていたデータはここで消える
      await set(roomRef(code), {
        meta: { hostUid: uid, createdAt: serverTimestamp(), expiresAt: now() + minutes * 60000, status: 'open' },
      });
      return code;
    } catch (e) {
      lastError = e; // 同じ番号を直前に取られた場合など
      if (i >= 2) break; // 繰り返し失敗するならルール未設定などが原因
    }
  }
  throw lastError ?? new Error('空いている部屋番号がありません');
}

/** 入室。部屋がない・期限切れなら null */
export async function joinRoom(code) {
  const uid = await connect();
  const meta = await readMeta(code);
  if (!meta) return null;
  if (!isLive(meta)) {
    remove(roomRef(code)).catch(() => {}); // 期限切れの掃除
    return null;
  }
  const me = roomRef(code, `/guests/${uid}`);
  let guest = (await get(me)).val(); // 退室後に同じ画面から入り直した場合は同じ名前
  if (!guest) {
    const name = FLOWERS[randomInt(FLOWERS.length)];
    await set(me, { name, joinedAt: serverTimestamp() });
    guest = { name };
  }
  return { guestId: uid, name: guest.name };
}

// 権限エラー（期限切れ後など）は画面側の期限表示に任せる
const listen = (r, cb) => onValue(r, (s) => cb(s.val()), (e) => console.warn(e.message));

export const watchMeta = (code, cb) => listen(roomRef(code, '/meta'), cb);
export const watchGuests = (code, cb) => listen(roomRef(code, '/guests'), cb);
/** ホスト: 全員分 { guestId: { msgId: msg } } */
export const watchAllMessages = (code, cb) => listen(roomRef(code, '/messages'), cb);
export const watchMyMessages = (code, guestId, cb) => listen(roomRef(code, `/messages/${guestId}`), cb);

export function sendMessage(code, guestId, sender, text) {
  return set(push(child(roomRef(code), `messages/${guestId}`)), { sender, text, createdAt: serverTimestamp() });
}

export const extendRoom = (code) => set(roomRef(code, '/meta/expiresAt'), increment(5 * 60000));
export const deleteRoom = (code) => remove(roomRef(code));
