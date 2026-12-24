# デリバリー大作戦 スマホ版

[デリバリー大作戦 ～クリスマスまでにプレゼントを入手して届けよう～](https://github.com/Skylim777/Mission-Delivery) を、スマートフォンのブラウザ向けに作り直した版です。物語、マップ、敵、音楽は元のゲームと同じで、画面の割りつけと操作をスマホ用に変えています。

| タイトル | 町 | バトル |
|---|---|---|
| ![タイトル](docs/title.png) | ![町](docs/town.png) | ![バトル](docs/battle.png) |

![横持ち](docs/wide.png)

## 遊びかた

公開したページをスマホのブラウザ（iPhone の Safari、Android の Chrome）で開きます。縦持ちでも横持ちでも遊べ、途中で向きを変えてもかまいません。

| 操作 | 方法 |
|---|---|
| 移動 | 左のスティック。大きく倒すとダッシュ |
| 話す・調べる | 右の丸いボタン、または画面をタップ |
| 会話を進める | 画面をタップ。長押しで早送り |
| 選択肢・コマンド | 並んだボタンをタップ |
| 敵をねらう | 敵を直接タップ、または名前のボタン |
| ジャスト攻撃 | 縮む輪が白い輪に重なった瞬間に画面をタップ |

- **ホーム画面に追加**すると、アプリのように全画面で開きます。iPhone は共有ボタンから「ホーム画面に追加」、Android はブラウザのメニューから追加します。
- https で公開したページを一度開けば、次からは電波がなくても遊べます。
- 場面が変わるたびと、ほかのアプリに切りかえたときに自動でセーブします。セーブは端末のブラウザの中に残り、元のゲームとは別です。

## 元のゲームとのちがい

| ファイル | 内容 |
|---|---|
| `js/touch.js` | スマホ専用。画面の割りつけ、スティック、選択肢ボタン、名前入力、全画面 |
| `js/core.js` `js/ui.js` `js/field.js` `js/battle.js` `js/main.js` | 画面の広さを端末に合わせ、選択肢をボタンに渡すように変更 |
| `js/maps.js` `js/story.js` | 操作説明のせりふと、電車の窓の幅だけ変更 |
| `js/audio.js` `js/people.js` `js/enemies.js` `js/scenery.js` `js/movies.js` | 元のゲームと同じ |
| `manifest.webmanifest` `sw.js` `icons/` | ホーム画面への追加とオフライン対応 |

## 開発

外部ライブラリは使っていません。

```sh
node tools/build.mjs                                  # 変更したら必ず実行（sw.js を更新し、端末に新しい版を届ける）
node tools/build.mjs --single game.html               # 1ファイル版も書き出す
node tools/make-icons.mjs                             # アイコンを作り直す（要 playwright）
node test/touch.mjs                                   # 指の操作とオフラインの確認（要 playwright）
node test/playthrough.mjs --seed 1 --size 390x844     # 自動プレイヤーでエンディングまで通す（要 playwright）
```

## ライセンス表記

フォントは [DotGothic16](https://github.com/fontworks-fonts/DotGothic16)（SIL Open Font License 1.1、`assets/DotGothic16-OFL.txt`）を同梱しています。
