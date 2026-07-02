# matsuya-cli

松屋フーズ公式アプリ (`jp.co.matsuyafoods.officialapp` v11.9.2) に対応した非公式 CLI ツールです。

> **注意**: 本ツールは非公式ツールです。公式 API はモバイルアプリからのアクセスを前提とした WAF (Web Application Firewall) による IP 制限が掛かっており、ライブ API 呼び出しは環境によって利用できない場合があります。ローカルテストデータを使った閲覧機能は制限なく使用できます。

---

本ツールは **TypeScript** で実装されており、ビルド後に `matsuya` コマンドとして利用できます。

## インストール

### GitHub Packages から入れる（推奨）

本パッケージは GitHub Packages (`@soralis0912/matsuya-cli`) に公開されています。スコープ付きレジストリを指定してインストールします。

```bash
# プロジェクトの .npmrc に GitHub Packages レジストリを設定
echo "@soralis0912:registry=https://npm.pkg.github.com" >> .npmrc

# GitHub の Personal Access Token (read:packages スコープ) で認証
npm login --scope=@soralis0912 --registry=https://npm.pkg.github.com

# インストール
npm install -g @soralis0912/matsuya-cli
# → matsuya コマンドが使えるようになる
```

### ソースからビルドする

```bash
git clone https://github.com/soralis0912/matsuya-cli.git
cd matsuya-cli
npm install
npm run build      # TypeScript を dist/ にコンパイル
```

グローバルインストール（任意）:

```bash
npm link
# → matsuya コマンドが使えるようになる
```

または直接実行:

```bash
node dist/main.js <command>

# 開発中はウォッチビルドが便利
npm run watch
```

> 以下の例では `matsuya` コマンドを使用します。グローバルインストールしていない場合は `node dist/main.js` に読み替えてください。

---

## コマンド一覧

| コマンド | 説明 |
|---|---|
| `menu` | メニュー表示 |
| `find <キーワード>` | 商品名で検索・在庫店舗を特定 |
| `shops` | 店舗検索 |
| `login` | アカウントログイン |
| `info` | ユーザー情報表示 |
| `orders` | 注文履歴表示 |
| `points` | ポイント履歴表示 |
| `coupons` | クーポン一覧表示 |
| `promotion` | プロモーション情報表示 |
| `api-info` | API エンドポイント一覧 |

---

## 特定の商品がある店舗を調べる

### ローカルデータから検索（WAF 制限なし）

同梱のテストメニューデータ（全ブランド）を使ってキーワード検索できます。

```bash
# 「牛めし」を含む商品を全ブランドから検索
matsuya find 牛めし

# カレーをマイカリー食堂に絞って検索
matsuya find カレー -b mycurry

# 松軒中華食堂でラーメンを探す
matsuya find ラーメン -b matsuken_ch
```

出力例:

```
"牛めし" を含む商品:
────────────────────────────────────────────────────────────

  [matsuya]
    • 牛めし生野菜セット（生玉子）  ¥500(税8%) 店舗コード:292
      カテゴリ: おすすめ・期間限定メニュー
    • うなぎコンボ牛めし  ¥990(税8%) 店舗コード:211
      カテゴリ: おすすめ・期間限定メニュー
    ...

ヒント: --live -s <店舗コード,…> で実際の店舗在庫を確認できます。
        店舗コードは `matsuya shops` コマンドで取得できます。
```

出力の **店舗コード** は、その商品が提供されている店舗を識別する番号です。

---

### ライブ API で実際の店舗在庫を確認する

ライブ API を使うと、現在提供中の商品を実際の店舗コードで絞り込めます。

**手順:**

1. まず `shops` コマンドで対象店舗のコードを確認する
2. `find --live -s` で店舗コードを指定して検索する

```bash
# 1. 店舗一覧を取得（WAF が許可した環境でのみ動作）
matsuya shops --query 渋谷

# 2. 取得した店舗コードで「牛めし」を検索（カンマ区切りで複数指定可）
matsuya find 牛めし --live -s 150,206,442

# 3. 注文タイプを指定する場合（tennai|bento|mobile|delivery）
matsuya find 牛めし --live -s 150,206 -t bento
```

出力例:

```
"牛めし" を提供している店舗 (ライブAPI):
────────────────────────────────────────────────────────────
  店舗コード: 150
    • 牛めし並盛  ¥430(税8%)  [No.100001]
    • 牛めし大盛  ¥530(税8%)  [No.100002]
  店舗コード: 206
    • 牛めし並盛  ¥430(税8%)  [No.100001]
```

> ライブ API は `https://cms.matsuyafoods.co.jp` に対してアクセスします。WAF の制限でアクセスできない場合はローカルデータ検索をお使いください。

---

### 対応ブランド

| ブランド名 | `-b` オプション値 |
|---|---|
| 松屋 | `matsuya` |
| マッスルラーメン / 松のや | `matsunoya` |
| マイカリー食堂 | `mycurry` |
| すし松 | `sushimatsu` |
| 松軒中華食堂 | `matsuken_ch` |

---

## メニュー表示

```bash
# 松屋のメニューを表示（デフォルト）
matsuya menu

# ブランドを指定
matsuya menu -b matsunoya
matsuya menu -b mycurry
matsuya menu -b matsuken_ch

# 画像 URL も表示
matsuya menu --images

# ライブ API を使用（店舗コードが必要）
matsuya menu --live -s 150
matsuya menu --live -s 206 -t delivery
```

---

## 店舗検索

```bash
# キーワードで検索
matsuya shops --query 渋谷

# 現在地付近の店舗を検索（緯度・経度を手動指定）
matsuya shops --lat 35.6812 --lon 139.7671
```

### 緯度・経度の調べ方

Google マップで調べる場合は、目的地を右クリック →「この場所について」で表示される数値をコピーします。

```
例) 35.6812, 139.7671  →  --lat 35.6812 --lon 139.7671
```

ターミナルから取得したい場合は `curl` で IP ジオロケーションを使う方法もあります（精度は市区町村レベル）:

```bash
# IP アドレスから大まかな現在地を取得
curl -s "http://ip-api.com/json?fields=lat,lon,city" | python3 -m json.tool
# → {"lat": 35.689, "lon": 139.692, "city": "Tokyo"}

# そのまま shops コマンドに渡す（bash の場合）
eval "matsuya shops $(curl -s 'http://ip-api.com/json?fields=lat,lon' | python3 -c 'import sys,json; d=json.load(sys.stdin); print(f"--lat {d[\"lat\"]} --lon {d[\"lon\"]}")')"
```

### 近くの店舗で特定の商品を探す

店舗コードを取得してから `find --live` に渡すことで、近隣の特定店舗の在庫を確認できます。

```bash
# 1. 近くの店舗コードを確認
matsuya shops --lat 35.6812 --lon 139.7671

# 2. 取得した店舗コードで商品を検索
matsuya find 牛めし --live -s 150,206,442
```

---

## 認証が必要なコマンド

### ログイン

```bash
matsuya login
# → メールアドレスとパスワードをプロンプトで入力

# または引数で指定
matsuya login -e user@example.com -p yourpassword
```

成功するとログイントークンが表示されます。このトークンを `-T` オプションで渡すと認証済み操作が使えます。

### ユーザー情報

```bash
matsuya info -T <ログイントークン>
```

### 注文履歴

```bash
matsuya orders -T <ログイントークン>
```

### 松弁ポイント履歴

```bash
matsuya points -T <ログイントークン>
```

### クーポン一覧

```bash
# 全体のクーポン
matsuya coupons -T <ログイントークン>

# 店舗指定
matsuya coupons -T <ログイントークン> -s 150
```

---

## API 情報

```bash
matsuya api-info
```

全 API エンドポイント（34件）を一覧表示します。

### 主要エンドポイント

| カテゴリ | エンドポイント |
|---|---|
| 認証 | `POST /matsuya-app/user/login` |
| メニュー取得 | `POST /matsuya-app/menu/getMenus` |
| 店舗検索 | `POST /matsuya-app/shop/getShops` |
| 注文 | `POST /matsuya-app/order/insertOrder` |
| ポイント履歴 | `POST /matsuya-app/user/getPointHistory` |

**Base URL**: `https://cms.matsuyafoods.co.jp`

**共通ヘッダ**:

```http
Content-Type: application/json
User-Agent: MatsuyaApp/11.9.2
loginToken: <token>  # 認証が必要なエンドポイント
```

## リリース / 公開 (GitHub Packages)

`.github/workflows/publish.yml` が GitHub Actions で自動公開を行います。

1. `package.json` の `version` を更新してコミット・プッシュする
2. GitHub 上で該当バージョンの **Release** を作成（`release: published`）
3. ワークフローが `npm ci → npm run build → npm publish` を実行し、`@soralis0912/matsuya-cli` を GitHub Packages に公開する

認証には Actions 組み込みの `GITHUB_TOKEN`（`packages: write` 権限）を使うため、追加のシークレット設定は不要です。手動実行したい場合は Actions タブから `workflow_dispatch` でも起動できます。

> **スコープについて**: GitHub Packages はスコープ付きパッケージ名が必須で、スコープ (`@soralis0912`) はリポジトリのオーナー名と一致している必要があります。フォークや別アカウントで公開する場合は `package.json` の `name` と `publish.yml` の `scope`、`ci`/README のスコープを合わせて変更してください。

---

## 技術情報

- **対象アプリ**: 松屋フーズ公式アプリ `jp.co.matsuyafoods.officialapp`
- **バージョン**: 11.9.2 (versionCode: 300292)
- **アーキテクチャ**: Flutter (Dart) + smart-bdash SDK + Firebase
- **バックエンド**: `https://cms.matsuyafoods.co.jp`
