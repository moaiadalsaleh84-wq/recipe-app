/** What a tap on a "set it out" list gives back: always a light haptic; the tick sound only when ticking on; when everything is ticked, just a soft success haptic (no sound). */
export type Feedback = { haptic: 'tap' | 'success'; sound: 'tick' | null };

export function gatherFeedback(wasOn: boolean, allDone: boolean): Feedback {
  if (wasOn) return { haptic: 'tap', sound: null };
  return allDone ? { haptic: 'success', sound: null } : { haptic: 'tap', sound: 'tick' };
}
