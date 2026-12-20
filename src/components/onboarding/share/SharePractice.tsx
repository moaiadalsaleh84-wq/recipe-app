/**
 * Onboarding 13–20: setting up Brio in the iPhone's share sheet. 13 explains, 14–18 practise on a pretend video
 * app, 19 waits for a real recipe and 20 shows it. Nothing can arrive yet (there is no share extension), so 20
 * only appears when `received` is given; 19 never makes one up.
 */
import { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';
import type { Received } from '../../../data/sharePractice';
import { haptics } from '../../../lib/haptics';
import { Fit } from '../Fit';
import { Practice } from './Practice';
import { Intro, RealSave, FirstSave } from './Screens';

export function SharePractice({ received, onBack, onDone }: { received?: Received; onBack: () => void; onDone: () => void }) {
  /** 0 = screen 13, 1–5 = the practice, 6 = screen 19. */
  const [at, setAt] = useState(0);
  const go = (to: number) => {
    haptics.select();
    setAt(to);
  };
  const back = () => (at === 0 ? onBack() : go(at - 1));

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => sub.remove();
  });

  if (received) return <FirstSave recipe={received} onBack={onBack} onContinue={onDone} />;
  if (at === 0) return <Intro onBack={onBack} onLater={onDone} onStart={() => go(1)} />;
  if (at === 6) return <RealSave onBack={back} onLater={onDone} />;
  return (
    <Fit>
      <Practice step={at} onNext={() => go(at + 1)} onSkip={onDone} />
    </Fit>
  );
}
