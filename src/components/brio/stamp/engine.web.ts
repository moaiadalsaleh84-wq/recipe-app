import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';

/**
 * The browser (only used for testing) has to download Skia before anything may touch it. It needs
 * public/canvaskit.wasm: run `npx setup-skia-web` once.
 */
export const loadPainter = async () => {
  await LoadSkiaWeb({ locateFile: (file: string) => `/${file}` });
  return (await import('./draw')).createPainter();
};
