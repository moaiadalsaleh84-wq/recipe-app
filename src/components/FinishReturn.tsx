import { router } from 'expo-router';
import { useEffect } from 'react';
import { handFinish, readFinish } from '../state/finishReturn';

/** The app was closed while the camera was open on "Dinner's served": open that screen again. Renders nothing. */
export function FinishReturn() {
  useEffect(() => {
    void readFinish().then((r) => {
      if (!r) return;
      handFinish(r);
      router.push({ pathname: '/cook/[id]', params: { id: r.recipeId, servings: String(r.servings), finish: '1' } });
    });
  }, []);
  return null;
}
