import { router, useLocalSearchParams } from 'expo-router';
import { Fit } from '../components/onboarding/Fit';
import { SharePractice } from '../components/onboarding/share/SharePractice';
import { TextCap } from '../components/Text';
import { recipePhotos } from '../data/recipePhotos';
import { SAMPLE_RECEIVED } from '../data/sharePractice';

/**
 * Dev tool: onboarding 13–20 while they're switched off. Same guard as /dev-brio. `?step=first` shows screen 20
 * with a sample recipe.
 */
export default function DevShare() {
  const { step } = useLocalSearchParams<{ step?: string }>();
  if (!__DEV__ && process.env.EXPO_PUBLIC_DEV_ROUTES !== '1') return null;
  const sample = step === 'first' ? { ...SAMPLE_RECEIVED, photo: recipePhotos['pepper-feta-penne'].card } : undefined;
  return (
    <TextCap.Provider value={1}>
      <Fit>
        <SharePractice received={sample} onBack={() => router.back()} onDone={() => router.back()} />
      </Fit>
    </TextCap.Provider>
  );
}
