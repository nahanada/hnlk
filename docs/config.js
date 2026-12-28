// ここだけを書き換えれば動きます。いずれも公開してよい値です（アクセス制限は database.rules.json が担います）。

// Firebase コンソール > プロジェクトの設定 > マイアプリ（ウェブ）の値
export const firebaseConfig = {
  apiKey: 'AIzaSyC_MAqTS7_G71NvMVjSLw2rA7wAGfA1gUI',
  authDomain: 'hnlk-4e0fa.firebaseapp.com',
  databaseURL: 'https://hnlk-4e0fa-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'hnlk-4e0fa',
  appId: '1:599310805433:web:6110ca5d8d4b9e75f26e68',
};

// アナリティクス。空文字のままなら何も読み込みません。
export const analytics = {
  cloudflareToken: '359d5fcb2680499caeee96253cda6858', // Cloudflare Web Analytics でサイト追加後に表示されるトークン
  ga4Id: 'G-EQQZ5S0Q8D',         // GA4 の測定ID（G-XXXXXXXXXX）
};
