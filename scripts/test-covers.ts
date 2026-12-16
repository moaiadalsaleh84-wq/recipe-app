/**
 * Before/after pictures for the cover check (lib/cover.ts + cleanCrop), without deploying anything.
 *   node scripts/test-covers.ts out.html            asks Gemini (GEMINI_API_KEY in the git-ignored .env)
 *   node scripts/test-covers.ts out.html looks.json uses boxes from a file instead: { "<video id>": CoverLook }
 * Covers are downloaded now and only end up in the html file: don't commit it (they're the creators' pictures).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { centerCrop, cleanCrop, foodCrop, type CoverLook, type Rect } from '../src/lib/crop.ts';
import { geminiCoverReader } from '../supabase/functions/import-recipe/lib/cover.ts';
import { previewSource } from '../supabase/functions/import-recipe/lib/sources.ts';

const VIDEOS = `aflavorfulbite/7701314628961307917 aflavorfulbite/7566237194558491917 ibrahemalkhodair/7581789055701077256 hava2332/7707951288163585313
cookwithshaaa/7608312019460033814 _nada_dl/7667237538360266017 _nada_dl/7539623912917749014
arimonika/7051395586091945262 brunchwithbabs/7192691887189364010 chefpriyanka/7074452307911675182 cookingwithamyy/6938042772439993605 cookiterica/7026130737577364782 feelgoodfoodie/6980145562108693766 feelgoodfoodie/7054731705097260335 healthyishfoods/7052103376833695022 kellyscleankitchen/7083629094985927982 lizmoody/6812001182744120581 lowcarbstateofmind/7064686202498239790 matthewinthekitchen/6867218747673890053 mealsandmunchies/7247251591701564718`.split(/\s+/);
const MORE = process.env.COVERS?.split(',') ?? [];

const [, , out = 'covers.html', looksFile] = process.argv;
const key = (() => {
  try {
    return readFileSync('.env', 'utf8').match(/^GEMINI_API_KEY=["']?([^"'\s]+)/m)?.[1] ?? '';
  } catch {
    return '';
  }
})();
const looks = looksFile ? (JSON.parse(readFileSync(looksFile, 'utf8')) as Record<string, CoverLook>) : null;
if (!looks && !key) {
  console.error('No GEMINI_API_KEY in .env.');
  process.exit(1);
}
const reader = looks ? null : geminiCoverReader(key);

/** Width and height from a JPEG's own header. */
function sizeOf(b: Buffer): [number, number] {
  for (let i = 2; i < b.length; ) {
    const marker = b[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error('not a JPEG');
}
const part = (cls: string, r: Rect, W: number, H: number, shown: number) =>
  `<div class="${cls}" style="width:${shown}px;height:${Math.round((shown * r.height) / r.width)}px;overflow:hidden;position:relative;border-radius:14px"><i style="width:${(W * shown) / r.width}px;height:${(H * shown) / r.width}px;left:${(-r.originX * shown) / r.width}px;top:${(-r.originY * shown) / r.width}px"></i></div>`;

const rows: string[] = [];
const styles: string[] = [];
for (const v of [...VIDEOS, ...MORE]) {
  const [user, id] = v.split('/');
  try {
    const p = await previewSource(`https://www.tiktok.com/@${user}/video/${id}`);
    const jpg = Buffer.from(await (await fetch(p!.imageUrl!)).arrayBuffer());
    const [W, H] = sizeOf(jpg);
    const t = Date.now();
    const look = looks ? looks[id] : await reader!(jpg.toString('base64'));
    const ms = Date.now() - t;
    const usual = [foodCrop(W, H), centerCrop(W, H, 4 / 3)];
    const clean = [cleanCrop(W, H, 4 / 5, look, usual[0]), cleanCrop(W, H, 4 / 3, look, usual[1])];
    const boxes = ([['#e5484d', look.text], ['#22b36b', look.food ? [look.food] : []], ['#3b82f6', [...look.faces, ...look.hands]]] as const).flatMap(([c, l]) => l.map((b) => `<u style="border-color:${c};left:${b.x * 100}%;top:${b.y * 100}%;width:${b.w * 100}%;height:${b.h * 100}%"></u>`)).join('');
    const changed = clean.some(Boolean);
    const n = `c${rows.length}`;
    styles.push(`.${n} i{background-image:url(data:image/jpeg;base64,${jpg.toString('base64')})}`);
    rows.push(`<section class="${n}"><h2>${rows.length + 1}. @${user} <em>${changed ? 'Changed' : 'Kept as it was'}${looks ? '' : ` · ${(ms / 1000).toFixed(1)} s`}</em></h2><div class="r">
<div><b>Cover</b><div style="position:relative;width:124px;height:${Math.round((124 * H) / W)}px"><i style="inset:0;width:100%;height:100%"></i>${boxes}</div></div>
<div><b>Before</b>${part('p', usual[0], W, H, 176)}</div><div><b>After</b>${part('p', clean[0] ?? usual[0], W, H, 176)}</div>
<div><b>Before, recipe page</b>${part('p', usual[1], W, H, 250)}</div><div><b>After, recipe page</b>${part('p', clean[1] ?? usual[1], W, H, 250)}</div></div></section>`);
    console.log(user, id, `text ${look.text.length}`, look.food ? 'dish' : 'no dish', `card: ${clean[0] ? `${clean[0].width}x${clean[0].height}` : 'same'}`, `page: ${clean[1] ? `${clean[1].width}x${clean[1].height}` : 'same'}`, looks ? '' : `${ms} ms`);
  } catch (e) {
    console.log(user, id, 'failed:', String(e).slice(0, 100));
  }
}
writeFileSync(out, `<!doctype html><meta charset="utf-8"><title>Covers: before and after</title><style>body{font:16px -apple-system,sans-serif;background:#f7f2ec;color:#1f1a17;margin:24px auto;max-width:1120px;padding:0 16px}h2{font-size:18px;margin:28px 0 8px}em{font-style:normal;color:#6e645d;font-weight:500;margin-left:8px}.r{display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start}b{display:block;font-size:14px;margin-bottom:6px}i{position:absolute;display:block;background-size:100% 100%}u{position:absolute;border:2px solid;box-sizing:border-box}${styles.join('')}</style><h1>Recipe photos: before and after</h1><p>${looks ? 'First run with stand-ins: the text was found by the Mac, the dishes were marked by eye. This shows the cropping, not how well Gemini finds things.' : 'Found by Gemini.'} Red: added text. Green: the dish. Blue: faces and hands.</p>${rows.join('')}`);
console.log(`${rows.length} covers → ${out}`);
