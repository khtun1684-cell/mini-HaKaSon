# NearLink

共通の趣味から近くの人とつながる、Next.js App Router + TypeScript のアプリです。Cloudflare Workers 上では OpenNext、データ保存に D1 + Drizzle ORM、プロフィール画像に R2 を使います。

## ローカル開発

```bash
npm ci
npm run db:migrate:local
npm run dev
```

`http://localhost:3000` を開き、新規登録して使います。ローカルDBは Wrangler の `.wrangler/state` 以下に作られます。デモ用ユーザーは本番・ローカルどちらにも自動投入しません。

## Cloudflare の初期設定

Cloudflare にログイン後、D1 と画像用R2バケットを作成します。

```bash
npx wrangler login
npx wrangler d1 create nearlink-db
npx wrangler r2 bucket create nearlink-profile-images
```

D1作成時に表示されるUUIDを `wrangler.jsonc` の `d1_databases[0].database_id` に設定し、初回Migrationを適用します。

```bash
npm run db:migrate:remote
```

`database_id` は公開IDで、API token等のSecretはリポジトリに置かず、Cloudflare/WranglerのログインまたはSecret管理を使います。ローカルの `.dev.vars` と `.env*` はGit対象外です。

## Build と Deploy

```bash
npm run cf:build
npx wrangler deploy
```

`cf:build` はNext.jsをCloudflare Workers用にビルドするだけです。`wrangler deploy` は生成済みWorkerをCloudflareへ送信・公開します。両方を一度に行う場合は `npm run cf:deploy` を使います。GitHub連携でCloudflareが自動デプロイする場合は、Cloudflare側でOpenNext用のビルド・デプロイ設定を使います。

## 実装されている機能

- セッションCookie認証、登録・ログイン・ログアウト
- D1に保存するプロフィール、趣味、マッチング履歴、メッセージ、既読状態
- 双方向いいねによるマッチ成立、共通趣味スコア
- 位置情報への明示同意、座標の約1km単位丸め、概算距離だけの表示
- R2への画像アップロード（PNG/JPEG/WebP、最大2MB）

Cloudflare Workers の認証状態、D1のUUID、R2バケット作成を確認してからリモートMigrationとデプロイを行ってください。

パスワードはランダムsalt付きPBKDF2-HMAC-SHA256（600,000回）で保存します。Workers FreeのHTTPリクエストはCPU時間が10msまでなので、Cloudflare上で認証がCPU制限に達する場合があります。その場合はハッシュ回数を下げず、Workers PaidのCPU枠または外部認証サービスを選んでください。
