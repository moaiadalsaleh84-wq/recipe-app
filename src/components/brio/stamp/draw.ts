/**
 * Draws a stamp into a PNG with Skia (design-handoff/source/kit.js, stamp()): a pressure fade, rough edges and small
 * gaps. Only loaded through engine.ts, because on the web Skia must be downloaded first.
 */
import { BlendMode, ColorChannel, PaintStyle, Skia, StrokeCap, StrokeJoin, TileMode, type SkCanvas, type SkPaint, type SkTypeface } from '@shopify/react-native-skia';
import { Asset } from 'expo-asset';
import { Platform } from 'react-native';
import { stampLook } from '../../../lib/stampSeed';
import { fontFiles } from '../../../theme/brio';
import type { StampSpec } from './spec';

type Faces = { heavy: SkTypeface; bold: SkTypeface };

async function face(module: number) {
  const asset = await Asset.fromModule(module).downloadAsync();
  const typeface = Skia.Typeface.MakeFreeTypeFaceFromData(await Skia.Data.fromURI(asset.localUri ?? asset.uri));
  if (!typeface) throw new Error('Stamp font could not be read');
  return typeface;
}

const fill = (color: string) => {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setColor(Skia.Color(color));
  return p;
};
const stroke = (color: string, width: number) => {
  const p = fill(color);
  p.setStyle(PaintStyle.Stroke);
  p.setStrokeWidth(width);
  return p;
};

/** The letters of a line with their widths. */
function glyphs(text: string, typeface: SkTypeface, size: number) {
  const font = Skia.Font(typeface, size);
  const chars = [...text];
  const widths = chars.map((c) => font.getGlyphWidths(font.getGlyphIDs(c))[0] ?? 0);
  return { font, chars, widths, width: widths.reduce((a, b) => a + b, 0) };
}

/** A line centred on the stamp, shrunk if it would hit the inner ring. */
function word(canvas: SkCanvas, text: string, y: number, typeface: SkTypeface, size: number, paint: SkPaint, max = 112) {
  let g = glyphs(text, typeface, size);
  if (g.width > max) g = glyphs(text, typeface, (size * max) / g.width);
  let x = 100 - g.width / 2;
  g.chars.forEach((c, i) => {
    canvas.drawText(c, x, y, paint, g.font);
    x += g.widths[i];
  });
}

function star(canvas: SkCanvas, x: number, y: number, outer: number, inner: number, points: number, paint: SkPaint) {
  const path = Skia.PathBuilder.Make();
  for (let i = 0; i < points * 2; i++) {
    const a = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 ? inner : outer;
    if (i) path.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
    else path.moveTo(x + r * Math.cos(a), y + r * Math.sin(a));
  }
  path.close();
  canvas.drawPath(path.build(), paint);
}

/** ✓ ♥ ★ aren't in Bricolage, so they're drawn. */
function symbol(canvas: SkCanvas, day: string, color: string) {
  if (day === '★') return star(canvas, 100, 100, 46, 20, 5, fill(color)), true;
  if (day === '✓') {
    const line = stroke(color, 20);
    line.setStrokeCap(StrokeCap.Round);
    line.setStrokeJoin(StrokeJoin.Round);
    const tick = Skia.Path.MakeFromSVGString('M60 102L88 130L142 74');
    if (tick) canvas.drawPath(tick, line);
    return true;
  }
  if (day === '♥') {
    const heart = Skia.Path.MakeFromSVGString('M100 138C60 112 52 90 62 76C74 60 94 66 100 82C106 66 126 60 138 76C148 90 140 112 100 138Z');
    if (heart) canvas.drawPath(heart, fill(color));
    return true;
  }
  return false;
}

/** The words around the edge, twice, spaced to close the circle exactly. A long name shrinks, then loses its repeat. */
function ringText(canvas: SkCanvas, ring: string, typeface: SkTypeface, color: string) {
  const RADIUS = 78;
  const AROUND = 2 * Math.PI * RADIUS;
  const STAR = 32;
  const TRACK = 2.2;
  const measure = (text: string, size: number) => {
    const g = glyphs(text, typeface, size);
    return { ...g, width: g.width + TRACK * g.chars.length };
  };
  let size = 19;
  let text = ring;
  let g = measure(text, size);
  // Two times round, or three for a short word.
  let repeats = Math.min(3, Math.max(2, Math.floor(AROUND / (g.width + STAR))));
  const room = () => AROUND / repeats - STAR;
  while (g.width > room() && size > 14) g = measure(text, --size);
  if (g.width > room()) {
    repeats = 1;
    while (g.width > room() && text.length > 4) {
      text = text.slice(0, -1);
      g = measure(`${text}…`, size);
    }
  }
  // Spread the letters into the spare room (up to a point), so the gaps at the stars stay small.
  const extra = Math.min(1.2, Math.max(0, (room() - g.width) / g.chars.length));
  const track = TRACK + extra;
  const gap = AROUND / repeats - g.width - extra * g.chars.length;
  const paint = fill(color);
  // Puts the pen on the circle `s` points along it from 9 o'clock, upright towards the outside.
  const at = (s: number, draw: () => void) => {
    const a = Math.PI + s / RADIUS;
    canvas.save();
    canvas.translate(100 + RADIUS * Math.cos(a), 100 + RADIUS * Math.sin(a));
    canvas.rotate((a * 180) / Math.PI + 90, 0, 0);
    draw();
    canvas.restore();
  };
  let s = 0;
  for (let i = 0; i < repeats; i++) {
    g.chars.forEach((c, j) => {
      const w = g.widths[j];
      at(s + w / 2, () => canvas.drawText(c, -w / 2, 0, paint, g.font));
      s += w + track;
    });
    at(s + gap / 2, () => star(canvas, 0, -6, 8, 3.5, 6, paint));
    s += gap;
  }
}

function art(canvas: SkCanvas, { kind, day, month, ring, color }: StampSpec, { heavy, bold }: Faces) {
  const ink = fill(color);
  const white = fill('#FFFFFF');
  if (kind === 'date') {
    canvas.drawCircle(100, 100, 93, stroke(color, 8));
    canvas.drawCircle(100, 100, 63, stroke(color, 3));
    ringText(canvas, ring, bold, color);
    if (!symbol(canvas, day, color)) word(canvas, day, month ? 113 : 124, heavy, month ? 64 : 72, ink);
    word(canvas, month, 142, bold, 22, ink);
    return;
  }
  if (kind === 'solid') {
    canvas.drawCircle(100, 100, 96, ink);
    canvas.drawCircle(100, 100, 80, stroke('#FFFFFF', 5));
    if (!symbol(canvas, day, '#FFFFFF')) word(canvas, day, month ? 112 : 130, heavy, month ? 70 : 96, white, 140);
    word(canvas, month, 146, bold, 26, white);
    return;
  }
  // star and fav: a scalloped edge.
  const edge = Skia.PathBuilder.Make();
  for (let i = 0; i <= 18 * 8; i++) {
    const a = (i / (18 * 8)) * Math.PI * 2;
    const r = 90 + 6 * Math.cos(a * 18);
    if (i) edge.lineTo(100 + r * Math.cos(a), 100 + r * Math.sin(a));
    else edge.moveTo(100 + r * Math.cos(a), 100 + r * Math.sin(a));
  }
  edge.close();
  canvas.drawPath(edge.build(), ink);
  canvas.drawCircle(100, 100, 70, stroke('#FFFFFF', 3.5));
  if (!symbol(canvas, day, '#FFFFFF')) word(canvas, day, kind === 'star' ? 96 : 98, heavy, kind === 'star' ? 40 : 34, white, 120);
  word(canvas, month, 128, bold, 22, white, 120);
}

/** `px` pixels square, as a data URI. */
function draw(spec: StampSpec, px: number, faces: Faces) {
  const look = stampLook(spec.seed, spec.kind);
  // The web gets a plain memory surface: every offscreen one would take another WebGL context, and browsers allow few.
  const surface = (Platform.OS !== 'web' && Skia.Surface.MakeOffscreen(px, px)) || Skia.Surface.Make(px, px);
  if (!surface) throw new Error('No surface for a stamp');
  const canvas = surface.getCanvas();
  canvas.scale(px / 200, px / 200);
  canvas.rotate(look.angle, 100, 100);
  if (spec.backing) canvas.drawCircle(100, 100, 99, fill('#FFFFFF'));
  const all = Skia.XYWHRect(-20, -20, 240, 240);

  canvas.saveLayer();
  // Rough edges: the ink is pushed around by soft noise.
  const warp = Skia.Paint();
  const noise = Skia.ImageFilter.MakeShader(Skia.Shader.MakeFractalNoise(0.035, 0.035, 2, look.warpSeed, 0, 0));
  warp.setImageFilter(Skia.ImageFilter.MakeDisplacementMap(ColorChannel.R, ColorChannel.G, 4.5, noise));
  canvas.saveLayer(warp);
  art(canvas, spec, faces);
  canvas.restore();
  // Small gaps: fine noise eats holes in the ink.
  const holes = Skia.Paint();
  holes.setShader(Skia.Shader.MakeFractalNoise(0.85, 0.85, 1, look.speckSeed, 0, 0));
  holes.setColorFilter(Skia.ColorFilter.MakeMatrix([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -3, 2.7]));
  holes.setBlendMode(BlendMode.DstIn);
  canvas.drawRect(all, holes);
  // Pressure: fainter away from where the hand pushed.
  const fade = Skia.Paint();
  fade.setShader(
    Skia.Shader.MakeRadialGradient(
      { x: look.centerX * 200, y: look.centerY * 200 },
      180,
      [Skia.Color('rgba(0,0,0,1)'), Skia.Color('rgba(0,0,0,1)'), Skia.Color(`rgba(0,0,0,${1 - look.fade})`)],
      [0, 0.65, 1],
      TileMode.Clamp
    )
  );
  fade.setBlendMode(BlendMode.DstIn);
  canvas.drawRect(all, fade);
  canvas.restore();

  surface.flush();
  const snapshot = surface.makeImageSnapshot();
  const uri = `data:image/png;base64,${(snapshot.makeNonTextureImage() ?? snapshot).encodeToBase64()}`;
  snapshot.dispose();
  surface.dispose();
  return uri;
}

export async function createPainter() {
  const [heavy, bold] = await Promise.all([face(fontFiles['BrioDisplay-ExtraBold']), face(fontFiles['BrioDisplay-Bold'])]);
  return (spec: StampSpec, px: number) => draw(spec, px, { heavy, bold });
}
