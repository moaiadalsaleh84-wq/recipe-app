import { DiscoverGrid } from '../../../components/discover/DiscoverGrid';
import { DiscoverReels } from '../../../components/discover/DiscoverReels';
import { useStoreSelector } from '../../../state/store';

/** Discover: the full-screen feed, or the older grid of cards (Settings → Discover). */
export default function ExploreScreen() {
  const grid = useStoreSelector((s) => s.profile.discover === 'grid');
  return grid ? <DiscoverGrid /> : <DiscoverReels />;
}
