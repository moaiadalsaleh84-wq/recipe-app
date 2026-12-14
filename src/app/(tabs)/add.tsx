import { Redirect } from 'expo-router';

/**
 * The tab bar's ＋ Import "tab". The tab bar never opens it (it opens /import instead, see
 * (tabs)/_layout.tsx); reached any other way, it goes straight to Import.
 */
export default function AddTab() {
  return <Redirect href="/import" />;
}
