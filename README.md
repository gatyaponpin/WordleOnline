# WordleBattle

1vs1 でオンライン対戦ができる、Wordle 風の文字読み合いゲーム。

## ゲームルール

1. ホストがルームコードを発行し、相手に伝える
2. ゲストがコードを入力して参加
3. **ホストがお題を 1 つ自由入力**（例：食べ物／都市／ポケモン）
4. 両プレイヤーが、お題に沿った **1〜5 文字のワード**を非公開で入力
5. 交互ターンで **1 文字を選択**
6. 選んだ文字が **自分または相手のワードに含まれていれば、含む側のマスで公開**
7. 先に全文字が公開されたプレイヤーが **負け**
8. 両者の全文字が同時に公開されたら引き分け

### ポイント

- 自分のワードにある文字を選ぶと、自分が不利になります
- 選んだ文字が誰のワードにも無かった場合、ターンだけ消費します
- 同じ文字は 2 回使えません（使用済み一覧あり）

## ディレクトリ構成

```
WordleBattle/
├── server/              # Node.js + Socket.io（ルーム・状態管理）
│   ├── index.js
│   ├── package.json
│   ├── Dockerfile
│   └── socketHandlers/
│       ├── roomStore.js # 状態管理の中核
│       ├── room.js      # ルーム関連イベント
│       └── game.js      # ゲーム関連イベント
├── client/              # Vue3 + Vite
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── main.js
│       ├── App.vue
│       ├── socket.js
│       ├── store.js
│       ├── style.css
│       ├── router/
│       ├── pages/       # Home / Setup / Game
│       └── components/  # PlayerBoard
└── docker-compose.yml   # サーバーのみコンテナ化
```

## ローカル起動

WSL（Ubuntu）で動かす前提です。Windows 側の `npm.exe` を直接呼ぶと UNC パスで失敗するため、必ず WSL 側 `nvm` 経由で実行してください。

### 1. サーバー起動

```bash
cd server
npm install
npm start
# → WordleBattle Socket.io サーバー起動: port 3000
```

### 2. クライアント起動

別タブで：

```bash
cd client
npm install
npm run dev
# → http://localhost:5173 で Vite dev server が起動
```

### 3. 2 プレイヤーでテスト

- ブラウザで `http://localhost:5173` を 2 窓開く（**同じブラウザだと socket が共有されるので、必ず別ブラウザか別シークレット窓で**）
- 片方で「ルームを作成」→ ルームコードを控える
- もう片方で「参加する」→ そのコードを入力
- お題入力 → ワード入力 → 対戦開始

## Docker でサーバー起動

```bash
docker compose up --build
```

クライアントは別途 `npm run dev` または静的ビルドしたものをどこかに配信してください（デフォルトは `http://localhost:3000` の Socket.io を見に行きます）。

## 環境変数

### クライアント

- `VITE_SOCKET_URL`（省略時 `http://localhost:3000`）: Socket.io サーバー URL

`.env.production` などに設定してビルドしてください。

### サーバー

- `PORT`（省略時 `3000`）: HTTP ポート

## Socket.io イベント仕様（参考）

**クライアント → サーバー**

| event | payload | 説明 |
| --- | --- | --- |
| `create-room` | `{ name }` | ルーム作成 |
| `join-room` | `{ roomId, name }` | ルーム参加 |
| `leave-room` | — | 退出 |
| `set-theme` | `{ theme }` | お題設定（ホストのみ） |
| `submit-word` | `{ word }` | ワード登録 |
| `pick-letter` | `{ letter }` | 1 文字選択（自分のターンのみ） |
| `rematch` | — | 再戦希望 |

**サーバー → クライアント**

| event | payload | 説明 |
| --- | --- | --- |
| `room-created` | `{ roomId }` | 作成成功 |
| `room-joined` | `{ roomId }` | 参加成功 |
| `room-state` | 状態オブジェクト | ルーム状態のブロードキャスト（毎回フル送信、宛先ごとに自分のワードのみ可視化） |
| `room-error` | `{ message }` | エラー |

## 既知の制約

- プレイヤー ID は socket.id を利用するため、ページ再読み込みは退出扱いとなる
- 文字マッチは厳密一致（ひらがな・カタカナ・全角/半角は別文字扱い）
- ルーム情報はインメモリ保持のため、サーバー再起動で消える
