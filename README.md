# japanese-event

日本の季節・行事の「切り替わり」を描く、10〜15 秒の 3D アニメーション集です(three.js)。

| シーン | 内容 | 長さ |
| --- | --- | --- |
| `new-year` | 年末年始 2026(午)→ 2027(未)。除夜の鐘の 108 打目から金色の波が広がり、夜が元日の朝に変わる | 14 秒 |

完成動画: [`renders/new-year-2027.mp4`](renders/new-year-2027.mp4)

## 使い方

```bash
npm install
```

```bash
npm run dev
```

`http://localhost:5173/new-year` で再生できます(再生・シーク・音・全画面)。

```bash
npm run render -- new-year
```

`dist/new-year.mp4`(1920×1080 / 30fps)を書き出します。Playwright の Chromium と ffmpeg が必要です。縦長は `--size 1080x1920`、静止画だけなら `--stills 1,5.5,12`、GPU があるマシンでは `--gl default` を付けます。

## 構成

- `src/core/` 共通部分
  - `world.js` 「切り替わりの波」。波の内側と外側で、色・光・空・霧をまとめて切り替える
  - `player.js` / `post.js` 再生と仕上げ、`synth.js` 音の合成、`geo.js` / `ease.js` 形と動きの道具
- `src/scenes/<名前>/` シーンごとの中身。`index.js` が `meta`・`audio()`・`create()` を公開し、`update(t)` だけで絵が決まる
- `scripts/` ビルド、書き出し、文字のアウトライン抽出

シーンを増やすときは `src/scenes/<名前>/` に `index.js` と `page.json` を置きます。新しい文字を使う場合は `npm run glyphs -- "使う文字"` を実行します。

文字は [しっぽり明朝](https://github.com/fontdasu/ShipporiMincho)(SIL Open Font License 1.1)のアウトラインを使っています。
