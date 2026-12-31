/** What a tap on a "set it out" list gives back: a light haptic every time, and a soft success haptic when everything is ticked. No sound. */
export type Feedback = { haptic: 'tap' | 'success' };

export function gatherFeedback(wasOn: boolean, allDone: boolean): Feedback {
  return { haptic: !wasOn && allDone ? 'success' : 'tap' };
}
