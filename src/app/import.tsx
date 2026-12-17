import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../components/Text';
import Animated, {
  Easing,
  FadeIn,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { FOX_SIZE, Mascot } from '../components/mascot/Fox';
import { Divider, MonoLabel, PopIn, RoundButton, TextButton as NightTextButton } from '../components/night';
import { Icon } from '../components/Icon';
import { useToast } from '../components/ui/Toast';
import type { Recipe } from '../data/mock';
import { haptics } from '../lib/haptics';
import {
  draftFromFailure,
  draftFromImport,
  EXAMPLE_URL,
  importIsConfigured,
  importPreview,
  importRecipe,
  incompleteFailure,
  INCOMPLETE_MESSAGE,
  isIncompleteRecipe,
  isTikTokLink,
  phoneOembed,
  toRecipe,
  withPhoneDetails,
  type PhoneOembed,
  type ImportFailure,
  type ImportPreview,
  type ImportSuccess,
} from '../lib/importApi';
import { DAILY_CAP_TITLE, dailyCapMessage, isFinished, replaceRough } from '../lib/roughImport';
import { asLink, canImportText } from '../lib/sourceLink';
import { saveImportedPicture } from '../lib/photos';
import { useClipboardHasText } from '../lib/clipboardText';
import { setBackgroundImport } from '../lib/importStatus';
import { showPaywall, useProGate } from '../lib/pro';
import { FREE_LIMITS, useStore } from '../state/store';
import { card as cardLook, night, roles, useTheme, typography, radii } from '../theme';
import { PhotoFrame } from '../components/PhotoFrame';
import { PressableScale } from '../components/ui/PressableScale';
import { Button } from '../components/ui/Button';

type Phase = { name: 'input' } | { name: 'loading' } | { name: 'failed'; failure: ImportFailure };

/** How long one line takes to be crossed off before the next one starts (strike 300 ms + a beat). */
const LINE_MS = 450;

const isLinkText = (value: string) => !!asLink(value) || (/https?:\/\//i.test(value) && value.length < 400);

/** "Import this TikTok?" / "Import this YouTube video?" / "Import this recipe from bbcgoodfood.com?" */
function offerFor(text: string | null) {
  const m = text?.match(/https?:\/\/[^\s]+/i);
  if (!m) return 'Import the link you copied?';
  try {
    const host = new URL(m[0]).hostname.replace(/^www\.|^m\./, '');
    if (/(^|\.)tiktok\.com$/.test(host)) return 'Import this TikTok?';
    if (/(^|\.)youtube\.com$|^youtu\.be$/.test(host)) return 'Import this YouTube video?';
    if (/(^|\.)instagram\.com$/.test(host)) return 'Import this Instagram post?';
    return `Import this recipe from ${host}?`;
  } catch {
    return 'Import the link you copied?';
  }
}

/**
 * Paste or share a link → a few seconds → the finished recipe, ready to cook. The server reads the
 * source and writes the recipe; this screen shows the picture right away while it works, then
 * opens the recipe page. What you pasted is never lost.
 */
export default function ImportScreen() {
  const t = useTheme();
  const toast = useToast();
  const params = useLocalSearchParams<{ url?: string; from?: string; auto?: string }>();
  const fromOnboarding = params.from === 'onboarding';
  const { addRecipe, updateRecipe, countImport, setDraft, importsUsed, findBySource, profile } = useStore();
  const insets = useSafeAreaInsets();
  const inSheet = Platform.OS === 'ios' && !fromOnboarding;
  const sheetTop = inSheet ? 16 : insets.top + 8;
  const { canImport, importsLeft } = useProGate();
  const [input, setInput] = useState(typeof params.url === 'string' ? params.url : '');
  const [phase, setPhase] = useState<Phase>({ name: 'input' });
  const [helpOpen, setHelpOpen] = useState(false);
  // After "Paste recipe text": the box asks for the recipe text itself.
  const [textMode, setTextMode] = useState(false);
  // "Keep browsing": the import goes on after this screen closes, and says when it's done.
  const background = useRef(false);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [stage, setStage] = useState(0);
  // What the to-do lines show: follows `stage` one line at a time, so each line is crossed out
  // before the next one starts.
  const [shown, setShown] = useState(0);
  const shownRef = useRef(0);
  const lastLineAt = useRef(0);
  useEffect(() => {
    shownRef.current = shown;
    if (stage <= shown) return;
    const id = setTimeout(
      () => {
        lastLineAt.current = Date.now();
        haptics.select();
        setShown((s) => Math.min(stage, s + 1));
      },
      Math.max(0, lastLineAt.current + LINE_MS - Date.now()),
    );
    return () => clearTimeout(id);
  }, [stage, shown]);
  // A link on the clipboard: offered as one tap ("Import this TikTok?").
  const [offer, setOffer] = useState<{ label: string; text: string | null } | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      if (!background.current) abort.current?.abort();
    },
    [],
  );

  // Look for a copied link. On iPhone, only whether there is one (reading it would ask for
  // permission): the text is read when the offer is tapped. Elsewhere it can be read right away.
  useEffect(() => {
    if (input.trim() || params.auto === '1') return;
    let alive = true;
    (async () => {
      try {
        if (Platform.OS === 'ios') {
          if (await Clipboard.hasUrlAsync()) alive && setOffer({ label: 'Import the link you copied?', text: null });
          return;
        }
        const text = (await Clipboard.getStringAsync()).trim();
        if (alive && text && isLinkText(text)) setOffer({ label: offerFor(text), text });
      } catch {
        // No clipboard access: the Paste button still works.
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Where to go when this flow is over. */
  const finish = (recipeId?: string) => {
    // Imported in the background: a toast instead of leaving whatever screen you're on.
    if (background.current) {
      setBackgroundImport(false);
      if (recipeId) toast({ message: 'Saved to your recipes', icon: 'bookClosed', action: { label: 'Open', onPress: () => router.push({ pathname: '/recipe/[id]', params: { id: recipeId } }) } });
      return;
    }
    if (fromOnboarding) router.replace({ pathname: '/paywall', params: { source: 'onboarding' } });
    else if (recipeId) router.replace({ pathname: '/recipe/[id]', params: { id: recipeId } });
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  // Already in your recipes (the same link in any form): open it instead of importing it again.
  const openExisting = (id: string) => {
    abort.current?.abort();
    if (background.current) return finish(id);
    toast({ message: 'You already saved this one', icon: 'bookmarkFill' });
    router.replace({ pathname: '/recipe/[id]', params: { id } });
  };

  const openForm = (draft: ReturnType<typeof draftFromImport>) => {
    setDraft(draft);
    if (background.current) {
      setBackgroundImport(false);
      toast({ message: 'Needs a few details', icon: 'edit', action: { label: 'Open', onPress: () => router.push({ pathname: '/recipe/new', params: { draft: '1' } }) } });
      return;
    }
    router.replace({ pathname: '/recipe/new', params: { draft: '1', ...(fromOnboarding ? { next: 'onboarding' } : {}) } });
  };

  // Nothing copied: the Paste button is off.
  const clipboard = useClipboardHasText();
  const paste = async () => {
    try {
      const text = (await Clipboard.getStringAsync()) || (Platform.OS === 'ios' ? await Clipboard.getUrlAsync() : null) || '';
      if (text.trim()) {
        setInput(text.trim());
        haptics.select();
      } else clipboard.empty();
    } catch {
      toast({ message: 'Long-press the box to paste', tone: 'warning' });
    }
  };

  /** `rough`: your copy of this link that was read without the AI. It's replaced, never saved twice. */
  const save = async (result: ImportSuccess, rough?: Recipe) => {
    const recipe = toRecipe(result.recipe, result.source);
    if (result.source.rough) recipe.rough = true;
    // Covers are web links that can expire (TikTok's do within hours): download once and keep the
    // original plus card and thumbnail crops. No picture (none, offline, broken): the recipe is
    // still saved, with the tinted placeholder.
    const picture = rough?.image ? null : await saveImportedPicture(result.recipe.imageUrl);
    recipe.image = picture ? { uri: picture.card } : null;
    if (picture) recipe.importedImage = picture;
    if (rough) updateRecipe(rough.id, replaceRough(rough, recipe));
    const id = rough?.id ?? addRecipe(recipe);
    haptics.success();
    finish(id);
  };

  const run = async (override?: string) => {
    const typed = (override ?? input).trim();
    if (!typed) return;
    // A bare address ("tiktok.com/…") gets its https://.
    const value = asLink(typed) ?? typed;
    if (override !== undefined) setInput(value);
    // "gh" isn't a link or a recipe: stay here (the hint says what to paste), nothing is sent.
    if (!canImportText(value)) return;
    // The keyboard would cover the steps on the loading screen.
    Keyboard.dismiss();
    // The built-in example is free: it never counts towards the free imports.
    const isExample = value === EXAMPLE_URL;
    const already = isLinkText(value) ? findBySource(value) : undefined;
    if (already && isFinished(already)) {
      openExisting(already.id);
      return;
    }
    // Reading a rough copy again is the same recipe: it never costs another free import.
    if (!canImport && !isExample && !already) {
      showPaywall('imports');
      return;
    }
    const isLink = isLinkText(value);
    setOffer(null);
    setPreview(null);
    setPreviewFailed(false);
    setStage(0);
    setShown(0);
    lastLineAt.current = 0;
    setPhase({ name: 'loading' });
    abort.current = new AbortController();
    const signal = abort.current.signal;
    // TikTok often refuses its details to our server but not to the phone: when the server has no
    // picture or creator, the app asks TikTok itself (once per import).
    let phone: Promise<PhoneOembed | null> | null = null;
    const askPhone = (link: string) => (phone ??= phoneOembed(link, signal));
    // The picture and creator come first (a second or two); the recipe follows.
    if (isLink) {
      void importPreview(value, signal).then((p) => {
        if (signal.aborted) return;
        // A share link (vm.tiktok.com/…) is only known once resolved: same check again.
        const saved = p?.sourceUrl ? findBySource(p.sourceUrl) : undefined;
        if (saved && isFinished(saved)) {
          openExisting(saved.id);
          return;
        }
        if (p) setPreview(p);
        setStage((s) => Math.max(s, 1));
        // The ingredients are usually found within a few seconds; the steps take longest.
        setTimeout(() => !signal.aborted && setStage((s) => Math.max(s, 2)), 2500);
        if (isTikTokLink(p?.sourceUrl ?? value) && (!p?.imageUrl || !p.credit?.handle)) {
          void askPhone(p?.sourceUrl ?? value).then((ph) => {
            if (signal.aborted || !ph) return;
            // The thumbnail shows as soon as the phone has it.
            setPreview((cur) => ({
              kind: 'tiktok',
              sourceUrl: cur?.sourceUrl ?? ph.sourceUrl,
              title: cur?.title ?? null,
              imageUrl: cur?.imageUrl ?? ph.imageUrl,
              credit: cur?.credit?.handle ? cur.credit : ph.credit,
            }));
          });
        }
      });
    }
    let res = await importRecipe(isLink ? { url: value } : { text: value }, signal);
    if (res.ok && res.source.kind === 'tiktok' && (!res.recipe.imageUrl || !res.source.credit?.handle)) {
      res = withPhoneDetails(res, await askPhone(res.recipe.sourceUrl ?? value));
    }
    const savedAlready = res.ok ? findBySource(res.recipe.sourceUrl) : undefined;
    // A rough copy that came back rough again: open the one you have.
    if (savedAlready && (isFinished(savedAlready) || (res.ok && res.source.rough))) {
      openExisting(savedAlready.id);
      return;
    }
    // Fewer than 3 ingredients or 2 steps: a failed import. It isn't saved and doesn't use up a free import.
    if (res.ok && isIncompleteRecipe(res.recipe)) res = incompleteFailure(res);
    if (res.ok) {
      if (!isExample && !savedAlready) countImport();
      // Cross off the remaining lines one by one, then open the finished recipe.
      setStage(4);
      await new Promise((r) => setTimeout(r, (4 - shownRef.current) * LINE_MS + 250));
      await save(res, savedAlready);
    } else if (res.code === 'cancelled') {
      setPhase({ name: 'input' });
    } else if (background.current) {
      setBackgroundImport(false);
      haptics.warning();
      toast({ message: res.code === 'daily_cap' ? `${DAILY_CAP_TITLE} ${dailyCapMessage(res.retryAfter)}` : res.code === 'incomplete' ? 'Couldn’t get the full recipe' : 'Import didn’t work. Try again.', tone: 'warning' });
    } else {
      if (__DEV__) console.warn(`[import] failed: ${res.code}: ${res.message}`);
      haptics.warning();
      setPhase({ name: 'failed', failure: res });
    }
  };

  // A link shared to the app or pasted on Home starts reading right away (once).
  const autoStarted = useRef(false);
  useEffect(() => {
    if (params.auto !== '1' || autoStarted.current || !input.trim()) return;
    autoStarted.current = true;
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const takeOffer = async () => {
    try {
      // One read, only now that you tapped Import (each read is one iOS "Allow Paste" question; it
      // used to read twice: as a link, then as text). A copied link is in the text as well.
      const text = offer?.text ?? (await Clipboard.getStringAsync());
      if (text?.trim()) void run(text.trim());
      else setOffer(null);
    } catch {
      setOffer(null);
      toast({ message: 'Long-press the box to paste', tone: 'warning' });
    }
  };

  const failure = phase.name === 'failed' ? phase.failure : null;
  const network = !!failure && ['offline', 'timeout', 'server_error', 'fetch_failed', 'ai_unavailable'].includes(failure.code);
  // Where it's coming from: the preview knows best, the link otherwise.
  const kind = preview?.kind ?? sourceKindOf(input);
  const fromLabel = kind === 'tiktok' ? 'TikTok' : kind === 'youtube' ? 'YouTube' : kind === 'instagram' ? 'Instagram' : 'the web';
  const handle = preview?.credit?.handle ?? null;
  const household = profile.household ?? 4;
  const stages = [kind === 'web' ? 'Reading the page' : 'Reading the caption', 'Finding the ingredients', 'Writing the steps', `Sizing it for ${household} ${household === 1 ? 'person' : 'people'}`];
  const close = () => {
    abort.current?.abort();
    finish();
  };
  // "Keep browsing": the import carries on; when it's done a toast says so (with Open).
  const keepBrowsing = () => {
    background.current = true;
    setBackgroundImport(true);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={inSheet ? insets.top + 12 : 0} style={{ flex: 1, backgroundColor: night.bg }}>
      {/* On the iPhone it's a sheet (swipe down to close), already under the clock. */}
      <View style={[styles.header, { paddingTop: sheetTop }]}>
        <View style={styles.headerSide}>{!fromOnboarding && <RoundButton icon="close" label="Close" onPress={close} size={40} />}</View>
        <View style={styles.headerCenter} pointerEvents="none">
          <MonoLabel numberOfLines={1}>{phase.name === 'input' ? 'Import a recipe' : `Importing from ${fromLabel}`}</MonoLabel>
        </View>
        <View style={[styles.headerSide, { alignItems: 'flex-end' }]}>
          {fromOnboarding && <NightTextButton label="Skip" onPress={() => finish()} style={{ paddingHorizontal: 4 }} />}
        </View>
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]} keyboardShouldPersistTaps="handled">
        {phase.name === 'input' && (
          <Animated.View entering={FadeIn.duration(200)}>
            <Text style={[t.type.hero, { color: t.colors.label }]} accessibilityRole="header">
              {textMode ? 'Paste the recipe' : 'Paste a link'}
            </Text>
            <Text style={[t.type.body, { color: t.colors.label, marginTop: 6, marginBottom: 16 }]}>
              {textMode ? 'The ingredients and the steps, as text.' : fromOnboarding ? 'Got a recipe saved somewhere? A TikTok, a YouTube video or a food blog? It turns into a recipe you can cook from.' : 'TikTok, YouTube, Instagram or any recipe site.'}
            </Text>
            {!importIsConfigured() && input.trim() !== EXAMPLE_URL && (
              <View style={[styles.notice, { backgroundColor: night.tint }]} testID="import-not-configured">
                <Icon name="warning" size={18} color={night.amber} />
                <Text style={[t.type.footnote, { color: t.colors.label, flex: 1 }]}>Import isn’t connected in this build yet, so trying it will show an error. You can still write recipes yourself.</Text>
              </View>
            )}
            {offer && !input.trim() && (
              <View style={[styles.offer, { backgroundColor: night.tint }]} testID="clipboard-offer">
                <Icon name="paste" size={20} color={night.pink} />
                <Text style={[t.type.headline, { color: t.colors.label, flex: 1 }]}>{offer.label}</Text>
                <Button label="Import" size="small" onPress={takeOffer} accessibilityLabel={offer.label} />
              </View>
            )}
            <View style={styles.inputWrap}>
              <TextInput
                maxFontSizeMultiplier={1.3}
                value={input}
                onChangeText={setInput}
                placeholder={textMode ? 'Paste the recipe text here' : 'Paste a link, or the recipe text itself'}
                placeholderTextColor={t.colors.tertiaryLabel}
                multiline
                autoFocus={textMode}
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel={textMode ? 'Recipe text' : 'Link or recipe text'}
                style={[t.type.body, styles.input, { color: t.colors.label }]}
                testID="import-input"
              />
              <View style={styles.inputActions}>
                {input ? <NightTextButton label="Clear" onPress={() => setInput('')} /> : null}
                <PressableScale onPress={paste} disabled={!clipboard.has} accessibilityRole="button" accessibilityLabel="Paste from clipboard" accessibilityState={{ disabled: !clipboard.has }} hitSlop={6} style={[styles.pasteBtn, !clipboard.has && { opacity: 0.4 }]} testID="paste">
                  <Icon name="paste" size={15} color={night.pink} />
                  <Text style={[t.type.subhead, { color: night.pink, ...typography.callout }]}>Paste</Text>
                </PressableScale>
              </View>
            </View>
            <View style={styles.helpRow}>
              {!!input.trim() && !canImportText(input) && (
                <Text style={[t.type.footnote, { color: t.colors.secondaryLabel, flexShrink: 1 }]} testID="import-hint">
                  Paste a link or the full recipe text
                </Text>
              )}
              {/* (Was "We read the caption or the page, never the video itself": TikToks are now read from the video when the caption has no recipe.) */}
              <View style={{ flex: 1 }} />
              <NightTextButton small label={helpOpen ? 'Less' : 'What works?'} onPress={() => setHelpOpen((v) => !v)} style={{ paddingHorizontal: 0 }} />
            </View>
            {helpOpen && (
              <Animated.View entering={FadeIn.duration(180)} style={styles.help} testID="import-help">
                <Text style={[t.type.footnote, { color: t.colors.label, lineHeight: 19 }]}>
                  When something isn’t written there (an amount, the steps, the time), we suggest it and say so on the recipe (estimated amounts are grey), so check it before cooking. The creator is always credited and linked.
                </Text>
              </Animated.View>
            )}
            <Button label="Import recipe" onPress={() => run()} disabled={!canImportText(input)} style={{ marginTop: 18 }} testID="import-run" />
            {importsLeft !== null && importsUsed > 0 && (
              <Text style={[t.type.footnote, { color: t.colors.secondaryLabel, textAlign: 'center', marginTop: 10 }]} testID="imports-left">
                {importsLeft > 0 ? `${importsLeft} of ${FREE_LIMITS.imports} free imports left` : `You’ve used your ${FREE_LIMITS.imports} free imports. Pro imports without limits.`}
              </Text>
            )}
            <NightTextButton label="What’s sent when you import?" small onPress={() => router.push('/privacy')} style={{ marginTop: 10, alignSelf: 'center' }} />
          </Animated.View>
        )}

        {phase.name === 'loading' && (
          <Animated.View entering={FadeIn.duration(200)} accessibilityLiveRegion="polite" testID="import-loading">
            {/* The picture and the credited creator as soon as we have them. */}
            <View style={styles.sourceRow}>
              <PhotoFrame uri={preview?.imageUrl && !previewFailed ? preview.imageUrl : null} radius={14} placeholderColor={night.card} onError={() => setPreviewFailed(true)} style={styles.sourcePhoto} testID={preview?.imageUrl && !previewFailed ? 'loading-thumb' : undefined} />
              <View style={{ flex: 1, minWidth: 0 }}>
                {handle || preview?.credit?.siteName ? (
                  <View testID="loading-credit">
                    <MonoLabel>{`${handle ?? preview?.credit?.siteName} · Credited & linked`}</MonoLabel>
                  </View>
                ) : null}
                <Text style={[t.type.hero, { color: t.colors.label, ...typography.largeTitle, marginTop: 6 }]} numberOfLines={4}>
                  {dishName(preview?.title)}
                </Text>
              </View>
            </View>
            <View style={{ marginTop: 26 }}>
              {stages.map((label, k) => (
                <View key={label}>
                  <Divider />
                  <StageLine label={label} index={k} state={shown > k ? 'done' : shown === k ? 'active' : 'todo'} />
                </View>
              ))}
              <Divider />
            </View>
            <View style={{ marginTop: 26 }}>
              <Mascot pose="studying" size={FOX_SIZE.perch} style={{ alignSelf: 'center' }} testID="import-fox" />
              <Text style={[t.type.body, { color: t.colors.label, textAlign: 'center', marginTop: 12 }, t.noWidows.style]} {...t.noWidows.props}>
                You can keep browsing. We’ll tell you when it’s ready.
              </Text>
            </View>
            <Button kind="secondary" label="Keep browsing" onPress={keepBrowsing} style={{ marginTop: 22 }} testID="keep-browsing" />
          </Animated.View>
        )}

        {failure && (
          <Animated.View entering={FadeIn.duration(200)} testID="import-failed">
            <View style={[styles.failIcon, { backgroundColor: night.tint }]}>
              <Icon name="warning" size={36} color={night.amber} />
            </View>
            <Text style={[t.type.hero, { color: t.colors.label, textAlign: 'center', marginTop: 22 }]} accessibilityRole="header">
              {failureTitle(failure)}
            </Text>
            <Text style={[t.type.body, { color: t.colors.label, textAlign: 'center', marginTop: 8, paddingHorizontal: 8 }, t.noWidows.style]} {...t.noWidows.props} testID="import-error">
              {failureMessage(failure, kind)}
            </Text>
            <View style={{ gap: 12, marginTop: 28 }}>
              {network ? (
                <Button label="Try again" onPress={() => run()} testID="import-retry" />
              ) : failure.code !== 'rate_limited' && failure.code !== 'daily_cap' ? (
                <Button
                  label="Paste recipe text"
                  onPress={() => {
                    setTextMode(true);
                    setInput('');
                    setPhase({ name: 'input' });
                  }}
                  testID="import-paste-text"
                />
              ) : null}
              <Button
                kind="secondary"
                label="Try another link"
                onPress={() => {
                  setTextMode(false);
                  setInput('');
                  setPhase({ name: 'input' });
                }}
                testID="import-another"
              />
              <NightTextButton label="Type it yourself" onPress={() => openForm(draftFromFailure(failure, input))} />
            </View>
          </Animated.View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/**
 * The dish from a video caption: the first line, before any emoji or hashtag, at most ~48
 * characters. "Viral baked feta pasta 🍝 200g feta…" → "Viral baked feta pasta".
 */
function dishName(caption: string | null | undefined) {
  if (!caption) return 'Your new recipe';
  const first = caption.split(/\n|#|\p{Extended_Pictographic}/u)[0].replace(/[\s:,–-]+$/, '').trim();
  if (!first) return 'Your new recipe';
  return first.length > 48 ? `${first.slice(0, 46).trimEnd()}…` : first;
}

/** Which kind of source a link looks like, before the preview says. */
function sourceKindOf(value: string): 'tiktok' | 'youtube' | 'instagram' | 'web' {
  if (/tiktok\.com/i.test(value)) return 'tiktok';
  if (/youtube\.com|youtu\.be/i.test(value)) return 'youtube';
  if (/instagram\.com/i.test(value)) return 'instagram';
  return 'web';
}

function failureTitle(f: ImportFailure) {
  switch (f.code) {
    case 'offline':
      return 'No internet connection.';
    case 'timeout':
    case 'server_error':
    case 'ai_unavailable':
      return 'That didn’t go through.';
    case 'rate_limited':
      return 'That’s the limit for now.';
    case 'daily_cap':
      return DAILY_CAP_TITLE;
    case 'invalid_input':
      return 'Check the link.';
    case 'incomplete':
      return 'Only part of it came through.';
    default:
      return 'Couldn’t import this one.';
  }
}

/**
 * The explanation, always in plain words. The server's own text is only used where it was
 * written for people (a bad link, how long to wait); anything technical ("The AI key on the server
 * is invalid") never reaches the screen. In development it goes to the console instead (see run).
 */
function failureMessage(f: ImportFailure, kind: string) {
  const thing = kind === 'web' ? 'page' : 'video';
  switch (f.code) {
    case 'invalid_input':
    case 'rate_limited':
      return f.message;
    case 'daily_cap':
      return dailyCapMessage(f.retryAfter);
    case 'incomplete':
      return INCOMPLETE_MESSAGE;
    case 'offline':
      return 'Check your connection and try again. Your saved recipes still work.';
    case 'timeout':
    case 'server_error':
    case 'ai_unavailable':
    case 'not_configured':
      return 'We couldn’t read that recipe just now. Try again in a minute, or paste the recipe text.';
    case 'no_text':
      return `This ${thing} doesn’t list its ingredients. Paste the recipe text instead.`;
    case 'not_a_recipe':
      return `There’s no recipe in that ${thing}. Paste the recipe text instead.`;
    case 'blocked':
    case 'fetch_failed':
      return `That ${thing} can’t be opened. Paste the recipe text instead.`;
    default:
      return 'Something went wrong. Try again, or paste the recipe text.';
  }
}

/**
 * One numbered stage: "01 Reading the caption". Done: a green number and a check on the right.
 * Working: a pink number, the label in bold, and a pink dot that pulses on the right. To do: dim.
 * Reduce Motion: no pulse.
 */
function StageLine({ label, index, state }: { label: string; index: number; state: 'todo' | 'active' | 'done' }) {
  const t = useTheme();
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (state === 'active' && !reduceMotion) pulse.set(withRepeat(withTiming(0.35, { duration: 800, easing: Easing.inOut(Easing.sin) }), -1, true));
    else {
      cancelAnimation(pulse);
      pulse.set(1);
    }
  }, [state, reduceMotion, pulse]);
  const dot = useAnimatedStyle(() => ({ opacity: pulse.get() }));
  const numColor = state === 'done' ? night.green : state === 'active' ? night.pink : t.colors.tertiaryLabel;
  return (
    <View style={styles.stage} testID={`stage-${index}`} accessibilityLabel={`${label}${state === 'done' ? ', done' : state === 'active' ? ', working' : ''}`}>
      <Text style={[t.type.mono, { color: numColor, width: 34, ...typography.callout }]}>{String(index + 1).padStart(2, '0')}</Text>
      <Text style={[t.type.item, { flex: 1, color: state === 'todo' ? t.colors.tertiaryLabel : state === 'active' ? t.colors.label : t.colors.secondaryLabel, fontFamily: state === 'active' ? t.fonts.interSemi : t.fonts.inter }]}>{label}</Text>
      {state === 'done' && (
        <PopIn>
          <Icon name="check" size={18} color={night.green} />
        </PopIn>
      )}
      {state === 'active' && (
        <View style={[styles.activeRing, { backgroundColor: night.pinkTint }]}>
          <Animated.View style={[styles.activeDot, { backgroundColor: night.pink }, dot]} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  failIcon: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: 24 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 10 },
  headerSide: { width: 56 },
  headerCenter: { flex: 1, alignItems: 'center' },
  content: { paddingHorizontal: 20, paddingTop: 16, width: '100%', maxWidth: 640, alignSelf: 'center' },
  helpRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 },
  help: { ...cardLook, borderRadius: radii.thumbnail, padding: 12, borderCurve: 'continuous' },
  inputWrap: { ...cardLook, borderRadius: radii.input, padding: 14, borderCurve: 'continuous' },
  input: { minHeight: 120, textAlignVertical: 'top', outlineStyle: 'none' } as never,
  inputActions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 6 },
  pasteBtn: { backgroundColor: roles.surface, borderWidth: 1, borderColor: roles.border, flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: radii.chip },
  notice: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 12, borderRadius: radii.thumbnail, marginBottom: 12 },
  offer: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, paddingLeft: 16, borderRadius: radii.card, marginBottom: 14, borderCurve: 'continuous' },
  sourceRow: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  sourcePhoto: { width: 122, height: 162 },
  stage: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingVertical: 8 },
  activeRing: { width: 22, height: 22, borderRadius: radii.chip, alignItems: 'center', justifyContent: 'center' },
  activeDot: { width: 12, height: 12, borderRadius: radii.chip },
});
