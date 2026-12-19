# NearLink

共通の趣味から近くの人とつながる、Next.js App Router + TypeScript のアプリです。Cloudflare Workers 上では OpenNext、データ保存とプロフィール画像に D1 + Drizzle ORM を使います。

## ローカル開発

```bash
npm ci
npm run db:migrate:local
npm run dev
```

`http://localhost:3000` を開き、新規登録して使います。ローカルDBは Wrangler の `.wrangler/state` 以下に作られます。デモ用ユーザーは本番・ローカルどちらにも自動投入しません。

## Cloudflare の初期設定

Cloudflare にログイン後、D1 データベースを作成します。プロフィール画像も D1 に保存するため、R2 の有効化は不要です。

```bash
npx wrangler login
npx wrangler d1 create nearlink-db
```

D1作成時に表示されるUUIDを `wrangler.jsonc` の `d1_databases[0].database_id` に設定し、初回Migrationを適用します。

```bash
npm run db:migrate:remote
```

`database_id` は公開IDで、API token等のSecretはリポジトリに置かず、Cloudflare/WranglerのログインまたはSecret管理を使います。ローカルの `.dev.vars` と `.env*` はGit対象外です。

## Build と Deploy

```bash
npm run build
npx wrangler deploy
```

`npm run build` は OpenNext が Next.js アプリを Cloudflare Workers 用にビルドします。`npx wrangler deploy` は生成済み Worker を Cloudflare へ送信・公開します。Cloudflare Workers Builds でも Build command に `npm run build`、Deploy command に `npx wrangler deploy` を指定します。

## 実装されている機能

- セッションCookie認証、登録・ログイン・ログアウト
- D1に保存するプロフィール、趣味、マッチング履歴、メッセージ、既読状態
- 双方向いいねによるマッチ成立、共通趣味スコア
- 位置情報への明示同意、座標の約1km単位丸め、概算距離だけの表示
- D1へのプロフィール画像アップロード（PNG/JPEG/WebP、最大1.5MB）

Cloudflare Workers の認証状態と D1 の UUID を確認してからリモート migration とデプロイを行ってください。

パスワードはランダムsalt付きPBKDF2-HMAC-SHA256（600,000回）で保存します。Workers FreeのHTTPリクエストはCPU時間が10msまでなので、Cloudflare上で認証がCPU制限に達する場合があります。その場合はハッシュ回数を下げず、Workers PaidのCPU枠または外部認証サービスを選んでください。
