/**
 * Each stamp is drawn once, kept as an image and reused, so a Wall with many stamps is only showing pictures.
 * Stamps are drawn one per turn, so the screen keeps answering while many are waiting.
 */
import { loadPainter } from './engine';
import type { StampSpec } from './spec';

/** Far more than a month of dinners; the oldest go first. */
const LIMIT = 300;
const images = new Map<string, string>();
type Job = { spec: StampSpec; px: number; waiting: ((uri: string) => void)[] };
const queue = new Map<string, Job>();
let painter: ReturnType<typeof loadPainter> | null = null;
let busy = false;

export const stampKey = (s: StampSpec, px: number) => JSON.stringify([s.kind, s.seed, s.day, s.month, s.ring, s.color, s.backing, px]);
export const cachedStamp = (key: string) => images.get(key);

/** Calls `done` with the image once it's drawn. Returns a function that stops waiting. */
export function requestStamp(spec: StampSpec, px: number, done: (uri: string) => void) {
  const key = stampKey(spec, px);
  const ready = images.get(key);
  if (ready) {
    done(ready);
    return () => {};
  }
  const job = queue.get(key) ?? { spec, px, waiting: [] };
  job.waiting.push(done);
  queue.set(key, job);
  void work();
  return () => {
    job.waiting = job.waiting.filter((w) => w !== done);
    // Scrolled away before its turn: don't draw it.
    if (!job.waiting.length && queue.get(key) === job) queue.delete(key);
  };
}

async function work() {
  if (busy) return;
  busy = true;
  try {
    painter ??= loadPainter();
    const paint = await painter;
    for (;;) {
      const next = queue.entries().next().value;
      if (!next) break;
      const [key, job] = next;
      queue.delete(key);
      try {
        const uri = paint(job.spec, job.px);
        images.set(key, uri);
        if (images.size > LIMIT) images.delete(images.keys().next().value!);
        job.waiting.forEach((w) => w(uri));
      } catch (e) {
        console.warn('Stamp not drawn', e);
      }
      await new Promise((r) => setTimeout(r, 0));
    }
  } catch (e) {
    // Skia or the fonts didn't load: try again with the next stamp.
    painter = null;
    console.warn('Stamps unavailable', e);
  } finally {
    busy = false;
  }
}
