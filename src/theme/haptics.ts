/**
 * The haptics map from the redesign brief, by role. Each role plays one of the app's haptics
 * (src/lib/haptics.ts, which also stops two from firing on top of each other):
 *   selection   tabs, chips, checkboxes, steppers, pager page change
 *   light       button press-in, heart
 *   medium      shuffle, drag-drop into the plan
 *   success     import done, timer done, recipe cooked, last grocery item checked
 *   warning     errors only
 */
import { haptics } from '../lib/haptics';

export const feel = {
  selection: haptics.select,
  light: haptics.tap,
  medium: haptics.medium,
  success: haptics.success,
  warning: haptics.warning,
} as const;
