/**
 * A tiny signal for "the fox should react": anything can call `foxReact('hop')` (a move) or
 * `foxReact('playful')` (a pose for a moment), and every visible fox with `reacts` responds.
 *   hop    a little jump (you ticked an ingredient)
 *   nod    two small nods (a cooking step done)
 *   cheer  a jump in his fist-pump pose (a timer finished)
 *   wow    a quick happy pose swap
 */
import type { FoxReaction } from './controller';
import type { FoxArtPose as FoxPose } from './foxImages';

export type FoxSignal = FoxPose | FoxReaction;
type Listener = (signal: FoxSignal) => void;
const listeners = new Set<Listener>();

export function foxReact(signal: FoxSignal) {
  listeners.forEach((l) => l(signal));
}

export function onFoxReact(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const isMove = (s: FoxSignal): s is FoxReaction => s === 'hop' || s === 'nod' || s === 'cheer' || s === 'wow';
