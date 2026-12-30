/**
 * The order of the welcome quiz. After "Your first week" comes "Here's tonight": tonight's real pick, shown before
 * any ask for money. With no real pick for tonight that step is left out (nothing is made up), and then the quiz
 * goes straight on. The step after the last is null: the quiz is over (a Pro member has no paywall).
 */
export const STEPS = ['hello', 'where', 'ideas', 'count', 'cooked', 'insight', 'blockers', 'answer', 'household', 'diet', 'weeknight', 'when', 'name', 'share', 'deal', 'week', 'tonight', 'paywall'] as const;
export type Step = (typeof STEPS)[number];

/** The steps in order. `share`: the share practice is on. `tonight`: there is a real pick for tonight. `pro`: no paywall. */
export function stepsFor({ share, tonight, pro = false }: { share: boolean; tonight: boolean; pro?: boolean }): Step[] {
  return STEPS.filter((s) => (s !== 'share' || share) && (s !== 'tonight' || tonight) && (s !== 'paywall' || !pro));
}

/** The step after this one, or null at the end. */
export function stepAfter(order: readonly Step[], step: Step): Step | null {
  return order[order.indexOf(step) + 1] ?? null;
}

/** Where a saved step resumes: a step that is left out now goes to the one before it, 'tonight' (which is not saved) to the week. */
export function resumeAt(saved: string | null | undefined, order: readonly Step[]): Step {
  if (saved === 'share') return 'deal';
  if (saved === 'tonight') return 'week';
  return order.includes(saved as Step) ? (saved as Step) : 'hello';
}
