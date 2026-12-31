// 使う文字だけをフォントから抜き出し、3D 押し出し用のアウトラインとして保存する。
// 使い方: node scripts/glyphs.mjs [追加したい文字]
import fs from 'node:fs';
import opentype from 'opentype.js';

const SEKKI = '小寒大寒立春雨水啓蟄春分清明穀雨立夏小満芒種夏至小暑大暑立秋処暑白露秋分寒露霜降立冬小雪大雪冬至';
const KANA = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽぁぃぅぇぉっゃゅょ';
const CHARS = '0123456789謹賀新年令和元旦一二三四五六七八九十月日の入り' + SEKKI + KANA + (process.argv[2] ?? '');
const file = 'node_modules/@expo-google-fonts/shippori-mincho/800ExtraBold/ShipporiMincho_800ExtraBold.ttf';
const buf = fs.readFileSync(file);
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const r = (v) => Math.round((v / font.unitsPerEm) * 1e4) / 1e4;

const out = {};
for (const ch of new Set(CHARS)) {
  const g = font.charToGlyph(ch);
  if (!g || g.index === 0) throw new Error(`フォントに無い文字: ${ch}`);
  const cmds = g.path.commands.map((c) => {
    if (c.type === 'M' || c.type === 'L') return [c.type, r(c.x), r(c.y)];
    if (c.type === 'Q') return ['Q', r(c.x1), r(c.y1), r(c.x), r(c.y)];
    if (c.type === 'C') return ['C', r(c.x1), r(c.y1), r(c.x2), r(c.y2), r(c.x), r(c.y)];
    return ['Z'];
  });
  out[ch] = { w: r(g.advanceWidth), p: cmds };
}
fs.writeFileSync('src/core/glyphs.json', JSON.stringify(out));
console.log(Object.keys(out).length, 'glyphs');
