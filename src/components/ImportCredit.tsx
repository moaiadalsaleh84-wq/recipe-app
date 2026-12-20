/**
 * The credit on recipes this user imported from a link: the sticker and camera button on the
 * picture, the "Recipe by" row under the title, and the one-time hint pointing at it.
 *
 * Imported credits and pictures only ever appear on the importer's own recipes: never on built-in
 * recipes, marketing screens, notifications or the paywall. The credit is always shown.
 */
import { IconButton } from './ui/IconButton';
import { ActionSheetIOS, Linking, Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useReducedMotion } from 'react-native-reanimated';
import type { Recipe } from '../data/mock';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { tikTokHandle } from '../lib/importApi';
import { savedTimes } from '../lib/socialProof';
import { pickPhoto, takePhoto } from '../lib/photos';
import { duration } from '../motion';
import { radii, roles, useTheme } from '../theme';
import { Icon } from './Icon';
import { Chip } from './ui/Chip';
import { SOURCES } from './ui/RecipeCard';
import { PressableScale } from './ui/PressableScale';
import { Text } from './Text';
import { useToast } from './ui/Toast';

/** True for a recipe this user imported from TikTok, YouTube or a website. */
export const isImported = (r: Recipe) => r.source === 'tiktok' || r.source === 'youtube' || r.source === 'instagram' || r.source === 'web';

/** Opens a link: TikTok and YouTube links open their app when it's installed, otherwise the browser. */
export function useOpenLink() {
  const toast = useToast();
  return (url: string | undefined) => {
    if (!url) return;
    Linking.openURL(url).catch(() => toast({ message: 'Couldn’t open the link', tone: 'warning' }));
  };
}

/** Asks for the user's own photo: camera or library on iPhone; the library elsewhere. */
export function chooseOwnPhoto(): Promise<string | null> {
  if (Platform.OS !== 'ios') return pickPhoto();
  return new Promise((resolve, reject) => {
    ActionSheetIOS.showActionSheetWithOptions({ options: ['Take a photo', 'Choose from library', 'Cancel'], cancelButtonIndex: 2, title: 'Use my own photo' }, (i) => {
      if (i === 0) takePhoto().then(resolve, reject);
      else if (i === 1) pickPhoto().then(resolve, reject);
      else resolve(null);
    });
  });
}

/**
 * On the imported picture: where it's from (bottom-left, on dark glass; not on
 * the user's own photo) and a
 * camera button to use your own photo instead (bottom-right, 44pt).
 */
export function ImportedPhotoOverlay({ recipe, onOwnPhoto, ownPhoto }: { recipe: Recipe; /** Shows a camera button for your own photo (the recipe page has it in its ⋯ menu instead). */ onOwnPhoto?: () => void; /** The user's own photo is showing: it isn't from the source, so no sticker. */ ownPhoto: boolean }) {
  return (
    <>
      {!!recipe.imageCreditText && !ownPhoto && (
        <View style={styles.stickerSpot} pointerEvents="none" testID="source-sticker">
          <Chip label={recipe.imageCreditText} onPhoto style={{ maxWidth: '100%' }} />
        </View>
      )}
      {onOwnPhoto && (
        <View style={styles.cameraSpot}>
          <IconButton icon="camera" label="Use my own photo" hint="Opens the camera or your photo library" onPress={onOwnPhoto} testID="own-photo" />
        </View>
      )}
    </>
  );
}

/**
 * "Recipe by @handle" with the creator's first letter in a circle (never a scraped profile
 * picture) and a "Watch" chip. Tapping anywhere opens the original video or page.
 */
export function RecipeByRow({ recipe, onPress }: { recipe: Recipe; onPress: () => void }) {
  const mark = recipe.source ? SOURCES[recipe.source] : undefined;
  const saved = savedTimes(recipe.discover?.saves);
  const t = useTheme();
  // Only a real creator name ("@crispykitchen", a site's name): never "From TikTok", never empty.
  // A TikTok link carries the handle itself (tiktok.com/@name/video/…).
  const name = recipe.creatorHandle?.trim() || (recipe.source === 'tiktok' ? tikTokHandle(recipe.sourceUrl) : null) || null;
  const video = recipe.source === 'tiktok' || recipe.source === 'youtube' || recipe.source === 'instagram';
  const action = video ? 'Watch' : 'Open';
  // One line: "Recipe by @name · Watch ›" (redesign 03). No name found: just "Watch the original ›".
  return (
    <View>
    <PressableScale
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={name ? `Recipe by ${name}. ${video ? 'Watch the original video' : 'Open the original page'}` : video ? 'Watch the original video' : 'Open the original page'}
      style={styles.byRow}
      testID="recipe-by"
    >
      {/* The name truncates; "· Watch" always stays visible. */}
      {name && mark ? mark.logo ? <FontAwesome6 name={mark.logo} brand size={14} color={t.c.ink} /> : <Icon name="sourceWeb" size={14} color={t.c.ink} weight="bold" /> : null}
      {name ? (
        <>
          <Text style={[t.type.callout, { color: t.c.ink2, flexShrink: 1 }]} numberOfLines={1}>
            {'Recipe by '}
            <Text style={{ color: t.c.ink, ...t.fonts.semibold }} testID="creator-handle">
              {name}
            </Text>
          </Text>
          <Text style={[t.type.callout, { color: t.c.ink2, flexShrink: 0 }]}>{` · ${action}`}</Text>
        </>
      ) : (
        <Text style={[t.type.callout, { color: t.c.ink2, flexShrink: 1 }]} numberOfLines={1}>{`${action} the original`}</Text>
      )}
      <Icon name="chevronRight" size={12} color={t.c.ink2} />
    </PressableScale>
    {saved ? <Text style={[t.type.footnote, { color: t.c.ink2 }]} testID="recipe-saves">{saved}</Text> : null}
    </View>
  );
}

/** The one-time hint above the "Recipe by" row. */
export function ImportHint({ onClose, video }: { onClose: () => void; video: boolean }) {
  const t = useTheme();
  const reduceMotion = useReducedMotion();
  return (
    <Animated.View entering={FadeIn.duration(reduceMotion ? duration.fast : duration.base)} exiting={FadeOut.duration(duration.fast)} style={styles.hintWrap} testID="import-hint" accessibilityLiveRegion="polite">
      <View style={[styles.hint, { backgroundColor: t.c.ink }]}>
        <Text style={[t.type.callout, { color: roles.surface, flex: 1, ...t.fonts.semibold }]}>{video ? 'Tap to watch the original video' : 'Tap to open the original recipe'}</Text>
        <PressableScale onPress={onClose} hitSlop={8} accessibilityLabel="Close hint" style={styles.hintClose}>
          <Icon name="close" size={13} color={roles.surface} weight="bold" />
        </PressableScale>
      </View>
      {/* The pointer, toward the row below. */}
      <View style={[styles.hintTip, { borderTopColor: t.c.ink }]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Up to the camera button (44 wide + 12 + a 12 gap), so "From @name on TikTok" fits.
  stickerSpot: { position: 'absolute', left: 12, bottom: 12, right: 68, alignItems: 'flex-start' },
  cameraSpot: { position: 'absolute', right: 12, bottom: 12 },
  byRow: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, maxWidth: '100%', paddingHorizontal: 12, borderRadius: 16, backgroundColor: '#F2F0EB', alignSelf: 'flex-start' },
  hintWrap: { marginTop: 12, alignSelf: 'flex-start', maxWidth: 300 },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: radii.small, paddingLeft: 16, paddingRight: 8, paddingVertical: 8, minHeight: 44 },
  hintClose: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  hintTip: { marginLeft: 24, width: 0, height: 0, borderLeftWidth: 8, borderRightWidth: 8, borderTopWidth: 8, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
});
