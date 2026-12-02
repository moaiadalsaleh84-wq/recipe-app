import { useEffect } from 'react';
import { foxNameOf } from '../../data/onboarding';
import { useStats } from '../../state/stats';
import { useStore } from '../../state/store';
import { setFoxVars } from './lineBank';

/** Keeps the fox's name, yours and the streak known to every line he says (taps included). */
export function FoxVarsSync() {
  const { profile } = useStore();
  const { streak } = useStats();
  const fox = foxNameOf(profile);
  const you = profile.name.trim().split(/\s+/)[0] || undefined;
  useEffect(() => setFoxVars({ fox, you, streak }), [fox, you, streak]);
  return null;
}
