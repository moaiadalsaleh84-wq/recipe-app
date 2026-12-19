import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { TabBar } from '../../components/brio/TabBar';
import { useStore } from '../../state/store';
import { color } from '../../theme/brio';

/**
 * Today · Recipes · List · Wall, with our own floating bar (components/brio/TabBar). Cook mode, onboarding and every
 * other page are screens above the tabs, so the bar is never on them.
 */
export default function TabsLayout() {
  const { onboarded } = useStore();

  // First launch: the welcome quiz.
  if (!onboarded) return <Redirect href="/onboarding" />;

  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.paper } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="recipes" />
      <Tabs.Screen name="groceries" />
      <Tabs.Screen name="wall" />
    </Tabs>
  );
}
