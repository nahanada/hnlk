# Hanalink（hnlk）

4桁の部屋番号で使う、一時的な1対1チャット・URL受け渡しWebアプリ。
公開URL: https://nahanada.github.io/hnlk/

GitHub Pages（静的・ビルドなし）＋ Firebase（Anonymous Auth / Realtime Database、無料の Spark プラン）。

## 構成

```
docs/                 公開されるサイト
  index.html, style.css
  config.js           Firebase設定・アナリティクスID（ここを書き換える）
  js/app.js           画面の処理
  js/backend.js       Firebaseとのやり取り
  js/util.js          期限表示・URL抽出など
  js/flowers.js       花の名前
  js/analytics.js     アナリティクス読み込み
database.rules.json   セキュリティルール
firebase.json         ルールのデプロイ・エミュレーター設定
tests/                node --test
.github/workflows/    GitHub Pages デプロイ
```

## セットアップ

### 1. Firebase
1. https://console.firebase.google.com/ でプロジェクトを作成（料金プランは Spark のまま。Google アナリティクスは不要）。
2. 「Authentication」→「ログイン方法」で **匿名** を有効化。
3. 「Authentication」→「設定」→「承認済みドメイン」に `nahanada.github.io` を追加。
4. 「Realtime Database」→「データベースを作成」（ロックモードで開始）。
5. 「ルール」タブに `database.rules.json` の内容を貼り付けて公開。
   CLI の場合: `npx firebase-tools deploy --only database --project <プロジェクトID>`
6. 「プロジェクトの設定」でウェブアプリを追加し、表示された値を `docs/config.js` の `firebaseConfig` に入力。
   `databaseURL` は Realtime Database 画面の上部に出るURLです。

### 2. アナリティクス（任意）
`docs/config.js` の `analytics` に入力します。空なら何も読み込みません。
- Cloudflare Web Analytics: ダッシュボードで `nahanada.github.io` を追加し、表示されるトークンを `cloudflareToken` に。
- GA4: データストリームの測定ID（`G-XXXXXXXXXX`）を `ga4Id` に。

GA4 を有効にすると Cookie が使われます。必要に応じてサイトに利用の告知を追加してください。

### 3. GitHub Pages
1. GitHub の `nahanada/hnlk` に `main` を push。
2. Settings → Pages → Source を **GitHub Actions** にする。
3. Actions の `deploy` が成功すると公開されます。

### ローカルで確認
```
npm test
npm start      # http://localhost:5180
```
`localhost` は Firebase の承認済みドメインに最初から含まれています。

## 期限とデータの削除（TTLについて）

Firestore の TTL による削除は無料枠の対象外で、課金の有効化が必要です
（https://firebase.google.com/docs/firestore/pricing）。
完全無償にするため Realtime Database を使い、TTL の代わりに次の方法で削除します。
**TTL の設定作業はありません。**

| 場面 | 削除するもの |
|---|---|
| ホストが「部屋を削除」 | 部屋まるごと |
| ホストの画面を開いたまま期限切れ | 部屋まるごと |
| 期限切れの番号で入室しようとした | 部屋まるごと |
| 期限切れの番号が新しい部屋に使われた | 部屋まるごと（上書き） |

画面を閉じて放置した部屋は、上のいずれかが起きるまでデータが残ります。期限後はルールにより
ホストは会話を読めません。気になる場合はコンソールの「データ」から `rooms` を削除してください。

## セキュリティ上の性質

- 会話を読めるのは、その部屋のホストと、そのゲスト本人だけです（期限内）。
- 部屋番号は4桁なので、番号を推測した第三者が入室することはあり得ます。ホストは名前一覧で相手を確認し、
  URLを送る前に相手の発言で本人確認してください。
- 画面をリロードすると元の部屋には戻れません（ホストも同じ）。
- 通信は暗号化されますが、エンドツーエンド暗号化ではありません。
- Firebase の API キーは公開前提の値です。不正利用が心配な場合は App Check を追加してください。

## 現在の設定
- Firebase: プロジェクト `hnlk-4e0fa`（Spark）。匿名認証、Realtime Database（シンガポール）、承認済みドメイン `nahanada.github.io`。ルールを変えたらコンソールか CLI で公開し直すこと。
- Cloudflare Web Analytics: `nahanada.github.io` の登録を他のサイトと共用（集計はパスで区別）。
- GA4: プロパティ `hanada` のウェブストリーム `hnlk`。共有したURLが送られないよう、**拡張計測機能はオフ**のままにすること。
