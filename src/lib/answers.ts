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

/** The dinner screen saves the time and the nights either way; `wantsIdea` is only about the daily notification. */
export function dinnerPatch(p: Profile, wantsIdea: boolean): Partial<Profile> {
  const { dinnerTime, nightsPerWeek } = answersOf(p);
  return { dinnerTime, nightsPerWeek, reminder: { ...p.reminder, enabled: wantsIdea, time: ideaTime(dinnerTime) } };
}

/** Restarting forgets everything that was answered. Only app settings stay, so a new question is forgotten too. */
export const restartedProfile = (p: Profile): Profile => ({
  ...emptyProfile,
  goals: [],
  diets: [],
  reminder: { ...emptyProfile.reminder },
  sounds: p.sounds,
  foxName: p.foxName,
  streakSaver: p.streakSaver,
});
