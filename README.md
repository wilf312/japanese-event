# japanese-event

日本の季節・行事の「切り替わり」を描く、10〜15 秒の 3D アニメーション集です(three.js)。

| シーン | 内容 | 長さ |
| --- | --- | --- |
| `new-year` | 年末年始 2026(午)→ 2027(未)。除夜の鐘の 108 打目から金色の波が広がり、夜が元日の朝に変わる | 14 秒 |
| `shokan` | 二十四節気・小寒。冬至の宵、つららの一滴から湖が凍り、寒の朝になる | 10 秒 |

完成動画: [`renders/new-year-2027.mp4`](renders/new-year-2027.mp4)、[`renders/shokan-2027.mp4`](renders/shokan-2027.mp4)

## 使い方

```bash
npm install
```

```bash
npm run dev
```

`http://localhost:5173/new-year`、`http://localhost:5173/shokan` で再生できます(再生・シーク・音・全画面)。

```bash
npm run render -- new-year
```

`dist/new-year.mp4`(1920×1080 / 30fps)を書き出します。Playwright の Chromium と ffmpeg が必要です。縦長は `--size 1080x1920`、静止画だけなら `--stills 1,5.5,12`、GPU があるマシンでは `--gl default` を付けます。

## 構成

- `src/core/` 共通部分
  - `world.js` 「切り替わりの波」。波の内側と外側で、色・光・空・霧をまとめて切り替える
  - `player.js` / `post.js` 再生と仕上げ、`synth.js` 音の合成、`geo.js` / `ease.js` 形と動きの道具
- `src/scenes/<名前>/` シーンごとの中身。`index.js` が `meta`・`audio()`・`create()` を公開し、`update(t)` だけで絵が決まる
- `src/stages/lakeside/` 二十四節気で共通の舞台「湖畔の里」
  - `terms.js` 節気ごとの空・光・氷などの値。`land.js` 富士・湖・木・家などの景色
  - `stage.js` 組み立てと題字。どの節気も同じ構図(`HOME`)で始まり同じ構図で終わるので、続けて再生すると一本につながる
- `scripts/` ビルド、書き出し、文字のアウトライン抽出

シーンを増やすときは `src/scenes/<名前>/` に `index.js` と `page.json` を置きます。新しい文字を使う場合は `npm run glyphs -- "使う文字"` を実行します。

文字は [しっぽり明朝](https://github.com/fontdasu/ShipporiMincho)(SIL Open Font License 1.1)のアウトラインを使っています。
