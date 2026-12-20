/** MOCK DATA for the pretend video app in the share practice (design-handoff/source/o2.html). */

export const VIDEO = { user: 'mia.makes.dinner', initial: 'M', title: 'Baked feta pasta 🍅', caption: '15 min baked feta pasta, better than the original 🍅' };
export const COUNTS = { likes: '412K', comments: '2,180', saves: '96K' };
export const FRIENDS: [string, string][] = [['Anna', '#B9A58C'], ['Jonas', '#8FA7B9'], ['Mum', '#A6B98F'], ['Lea', '#C09AB4']];

export type Received = { title: string; from: string; ingredients: number; plates: number; steps: number; timerMinutes: number; photo: number };

/** Only for looking at screen 20 on the dev page. The app never shows it as a recipe you received. */
export const SAMPLE_RECEIVED: Omit<Received, 'photo'> = { title: 'Baked feta pasta', from: '@mia.makes.dinner', ingredients: 8, plates: 2, steps: 5, timerMinutes: 25 };
