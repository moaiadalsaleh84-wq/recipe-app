import { View } from 'react-native';
import { useTheme } from '../../../theme';

/** Cookbook tab: your own recipes (imported, favorites, cooked). Built in part 6 of the redesign. */
export default function CookbookScreen() {
  const t = useTheme();
  return <View style={{ flex: 1, backgroundColor: t.colors.background }} />;
}
