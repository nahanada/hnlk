// ここだけを書き換えれば動きます。いずれも公開してよい値です（アクセス制限は database.rules.json が担います）。

// Firebase コンソール > プロジェクトの設定 > マイアプリ（ウェブ）の値
export const firebaseConfig = {
  apiKey: 'YOUR_API_KEY',
  authDomain: 'YOUR_PROJECT_ID.firebaseapp.com',
  databaseURL: 'https://YOUR_PROJECT_ID-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'YOUR_PROJECT_ID',
  appId: 'YOUR_APP_ID',
};

// アナリティクス。空文字のままなら何も読み込みません。
export const analytics = {
  cloudflareToken: '', // Cloudflare Web Analytics でサイト追加後に表示されるトークン
  ga4Id: '',           // GA4 の測定ID（G-XXXXXXXXXX）
};
