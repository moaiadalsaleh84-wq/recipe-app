/**
 * The onboarding answers, in one place: what applies when a question was never touched, what the dinner screen
 * saves, and what restarting forgets. Plain functions, unit-tested in Node.
 */
import { emptyProfile, type Profile } from '../data/onboarding.ts';
import { ideaTime } from './dinnerTime.ts';

export const DEFAULTS = { household: 2, maxMinutes: 45, weekendsLonger: true, dinnerTime: '18:30', nightsPerWeek: 3 };

/** What every screen shows: the saved answer, or the default until there is one. */
export const answersOf = (p: Profile) => ({
  household: p.household ?? DEFAULTS.household,
  maxMinutes: p.maxMinutes ?? DEFAULTS.maxMinutes,
  weekendsLonger: p.weekendsLonger ?? DEFAULTS.weekendsLonger,
  dinnerTime: p.dinnerTime ?? DEFAULTS.dinnerTime,
  nightsPerWeek: p.nightsPerWeek ?? DEFAULTS.nightsPerWeek,
  diets: p.diets,
});

/** Which answers each question screen shows. */
const SHOWN = { household: ['household'], weeknight: ['maxMinutes', 'weekendsLonger'], when: ['dinnerTime', 'nightsPerWeek'] } as const;

/**
 * What a question screen shows but nobody has saved yet (the default it opens on). It is saved the moment the screen
 * appears, so whatever is on screen is what the deal, the week and the reminders use: nothing depends on touching it.
 */
export function shownDefaults(p: Profile, step: string): Partial<Profile> {
  const keys = (SHOWN as Record<string, readonly (keyof ReturnType<typeof answersOf>)[]>)[step] ?? [];
  const shown = answersOf(p);
  const patch: Record<string, unknown> = {};
  for (const k of keys) if ((p as Record<string, unknown>)[k] == null) patch[k] = shown[k];
  return patch as Partial<Profile>;
}

/** The dinner screen saves the time and the nights either way; `wantsIdea` is only about the daily notification. */
export function dinnerPatch(p: Profile, wantsIdea: boolean): Partial<Profile> {
  const { dinnerTime, nightsPerWeek } = answersOf(p);
  return { dinnerTime, nightsPerWeek, reminder: { ...p.reminder, enabled: wantsIdea, time: ideaTime(dinnerTime) } };
}

/** The early yes or not now to the daily idea. Only the notification: dinner's own time is asked later. */
export const ideasPatch = (p: Profile, wantsIdea: boolean): Partial<Profile> => ({ reminder: { ...p.reminder, enabled: wantsIdea, time: ideaTime(answersOf(p).dinnerTime) } });

/** Restarting forgets everything that was answered. Only app settings stay, so a new question is forgotten too. */
export const restartedProfile = (p: Profile): Profile => ({
  ...emptyProfile,
  goals: [],
  diets: [],
  reminder: { ...emptyProfile.reminder },
  sounds: p.sounds,
});

/** The two diet questions: how someone eats, and what they leave out. Stored names first, then what's shown. */
export const HOW_EAT: readonly string[][] = [['Vegetarian'], ['Vegan'], ['Pescatarian'], ['Halal']];
export const AVOID: readonly string[][] = [['No pork'], ['Gluten free', 'Gluten-free'], ['Dairy free', 'Dairy-free'], ['Nut allergy'], ['No shellfish', 'Shellfish'], ['Not too spicy'], ['Low carb']];
export const DIETS = [...HOW_EAT, ...AVOID];
/** "Vegetarian, Dairy-free": the choices of one question, as shown, or "" when none. */
export const picked = (group: readonly string[][], diets: readonly string[]) => group.filter(([id]) => diets.includes(id)).map(([id, label = id]) => label).join(', ');
