import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { FitSheet } from '../components/FitSheet';
import { DrawnCheck } from '../components/ui';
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
import { Icon } from '../components/Icon';
import { useToast } from '../components/ui/Toast';
import type { Recipe } from '../data/mock';
import { haptics } from '../lib/haptics';
import { markOf } from '../lib/photoMark';
import { isFirstLinkImport } from '../lib/firstImport';
import { dayKey } from '../lib/firstWeek';
import { withPick } from '../lib/nights';
import { ConfettiBurst } from '../components/ConfettiBurst';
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
import { showDate } from '../lib/showTime';
import { asLink, canImportText } from '../lib/sourceLink';
import { saveImportedPicture, takePhoto } from '../lib/photos';
import { useClipboardHasText } from '../lib/clipboardText';
import { setBackgroundImport } from '../lib/importStatus';
import { showPaywall, useProGate } from '../lib/pro';
import { FREE_LIMITS, useStore } from '../state/store';
import { PhotoFrame } from '../components/PhotoFrame';
import { PressableScale } from '../components/ui/PressableScale';
import { swapSheet } from '../lib/pushOnce';
import { Button, Plate, Pop, Tick } from '../components/brio';
import { useCompact } from '../components/brio/compact';
import { color, type } from '../theme/brio';

type Phase = { name: 'input' } | { name: 'loading' } | { name: 'failed'; failure: ImportFailure } | { name: 'saved'; id: string; /** The first link you ever imported: a short celebration. */ first?: boolean };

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
  const toast = useToast();
  const compact = useCompact();
  const [focused, setFocused] = useState(false);
  const params = useLocalSearchParams<{ url?: string; from?: string; auto?: string }>();
  const fromOnboarding = params.from === 'onboarding';
  const { addRecipe, updateRecipe, countImport, setDraft, findBySource, getRecipe, importsUsed, profile, setProfile } = useStore();
  // Set when this import is the first link they ever imported (see lib/firstImport).
  const celebrate = useRef(false);
  const insets = useSafeAreaInsets();
  const inSheet = Platform.OS === 'ios' && !fromOnboarding;
  const sheetTop = inSheet ? 16 : insets.top + 8;
  const { canImport, importsLeft } = useProGate();
  const [input, setInput] = useState(typeof params.url === 'string' ? params.url : '');
  const [phase, setPhase] = useState<Phase>({ name: 'input' });
  const [helpOpen, setHelpOpen] = useState(false);
  // "Something else": the box, though a link is waiting on the clipboard.
  const [typing, setTyping] = useState(false);
  // After "Paste recipe text": the box asks for the recipe text itself.
  const [textMode, setTextMode] = useState(false);
  // "Keep browsing": the import goes on after this screen closes, and says when it's done.
  const background = useRef(false);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  // What has really happened: 0 nothing yet, 1 the page or video was found, 2 the recipe came back.
  const [stage, setStage] = useState(0);
  const [isLink, setIsLink] = useState(true);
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

  /** Leaving this flow. */
  const finish = () => {
    if (fromOnboarding) router.replace({ pathname: '/paywall', params: { source: 'onboarding' } });
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  const openRecipe = (id: string) => {
    if (inSheet && router.canGoBack()) swapSheet(() => router.push({ pathname: '/recipe/[id]', params: { id } }));
    else router.replace({ pathname: '/recipe/[id]', params: { id } });
  };
  /** The recipe is in: show it. In the background, only say so. */
  const saved = (id: string) => {
    if (!background.current) {
      if (celebrate.current) setProfile({ firstImportSeen: true });
      return setPhase({ name: 'saved', id, first: celebrate.current });
    }
    setBackgroundImport(false);
    toast({ message: 'Saved to your recipes', icon: 'bookClosed', action: { label: 'Open', onPress: () => router.push({ pathname: '/recipe/[id]', params: { id } }) } });
  };

  // Already in your recipes (the same link in any form): open it instead of importing it again.
  const openExisting = (id: string) => {
    abort.current?.abort();
    if (background.current) return saved(id);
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
    // On screen, the Saved moment plays the buzz as the plate lands.
    if (background.current) haptics.success();
    saved(id);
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
      swapSheet(() => showPaywall('imports'));
      return;
    }
    const isLink = isLinkText(value);
    setIsLink(isLink);
    setOffer(null);
    setPreview(null);
    setPreviewFailed(false);
    setStage(0);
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
        if (p) setStage((s) => Math.max(s, 1));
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
      celebrate.current = isFirstLinkImport({ isLink, isExample, alreadySaved: !!savedAlready, fromOnboarding, background: background.current, importsUsed, seen: !!profile.firstImportSeen });
      if (!isExample && !savedAlready) countImport();
      setStage(2);
      await save(res, savedAlready);
    } else if (res.code === 'cancelled') {
      setPhase({ name: 'input' });
    } else if (background.current) {
      setBackgroundImport(false);
      haptics.warning();
      toast({ message: res.code === 'daily_cap' ? `${DAILY_CAP_TITLE} Imports are back later.` : res.code === 'setup' || res.code === 'not_configured' ? 'Importing isn’t working right now.' : res.code === 'incomplete' ? 'Couldn’t get the full recipe' : 'Import didn’t work. Try again.', tone: 'warning' });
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
  // Nothing they paste can get past these two.
  const stuck = !!failure && ['rate_limited', 'daily_cap', 'setup', 'not_configured'].includes(failure.code);
  // Where it's coming from: the preview knows best, the link otherwise.
  const kind = preview?.kind ?? sourceKindOf(input);
  const fromLabel = kind === 'tiktok' ? 'TikTok' : kind === 'youtube' ? 'YouTube' : kind === 'instagram' ? 'Instagram' : 'the web';
  const handle = preview?.credit?.handle ?? null;
  const stages = [...(isLink ? [kind === 'web' ? 'Finding the page' : 'Finding the video'] : []), 'Reading the recipe', 'Saving it'];
  const done = isLink ? stage : Math.max(0, stage - 1);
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

  // The copied link, short: "tiktok.com/@nada_dl/…". On iPhone it isn't read until you tap (no paste question before).
  const copied = offer?.text ? shortLink(offer.text) : null;
  const copiedKind = sourceKindOf(offer?.text ?? '');
  const showInput = !offer || !!input.trim() || typing;

  const title = phase.name === 'loading' ? `From ${fromLabel}` : phase.name === 'saved' ? '' : textMode ? 'Paste the recipe' : 'Save a recipe';
  const header = (
    <View style={[styles.header, { paddingTop: sheetTop }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        {!!title && (
          <Text style={type.l} numberOfLines={1} adjustsFontSizeToFit accessibilityRole="header">
            {title}
          </Text>
        )}
        {phase.name === 'input' && importsLeft !== null && (
          <Text style={[type.footnote, styles.mute]} testID="imports-left">
            {importsLeft > 0 ? `${importsLeft} of ${FREE_LIMITS.imports} free saves left` : `You’ve used your ${FREE_LIMITS.imports} free saves.`}
          </Text>
        )}
      </View>
      {fromOnboarding ? (
        <LinkButton label="Skip" onPress={finish} />
      ) : (
        <Pressable onPress={close} style={styles.close} accessibilityRole="button" accessibilityLabel="Close">
          <Icon name="close" size={16} color={color.ink} weight="bold" />
        </Pressable>
      )}
    </View>
  );

  // A photo of the dish (or the card it's written on), then you type the recipe: nothing reads the photo.
  const fromPhoto = async () => {
    try {
      const uri = await takePhoto();
      if (!uri) return;
      setDraft({ title: '', link: '', photoUrl: uri, category: 'Dinner', minutes: 30, servings: 2, calories: '', protein: '', ingredientsText: '', stepsText: '', tags: [], notice: null, fromImport: false, importedNutrition: null });
      openNew({ draft: '1' });
    } catch {
      toast({ message: 'Couldn’t open the camera', tone: 'warning' });
    }
  };
  const openNew = (p: { draft?: string }) => {
    const params = { ...p, ...(fromOnboarding ? { next: 'onboarding' } : {}) };
    if (inSheet) swapSheet(() => router.push({ pathname: '/recipe/new', params }));
    else router.replace({ pathname: '/recipe/new', params });
  };
  const made = phase.name === 'saved' ? getRecipe(phase.id) : undefined;
  const first = phase.name === 'saved' && !!phase.first;
  const planTonight = (id: string) => {
    setProfile({ picks: withPick(profile.picks, dayKey(new Date()), id) });
    haptics.success();
    toast({ message: 'Planned for tonight', icon: 'bookClosed' });
    finish();
  };
  const estimated = !!made && (Object.values(made.estimated ?? {}).some(Boolean) || made.ingredients.some((i) => i.estimated) || !!made.stepMeta?.some((m) => m.estimated));

  return (
    <FitSheet header={header} contentStyle={styles.content} testID="import-sheet">
        {phase.name === 'input' && (
          <Animated.View entering={FadeIn.duration(200)}>
            {fromOnboarding && <Text style={[type.body, { marginBottom: 16 }]}>Got a recipe saved somewhere? A TikTok, a YouTube video or a food blog? It turns into a recipe you can cook from.</Text>}
            {!importIsConfigured() && input.trim() !== EXAMPLE_URL && (
              <View style={styles.notice} testID="import-not-configured">
                <Icon name="warning" size={18} color={color.ink} />
                <Text style={[type.footnote, { flex: 1 }]}>Import isn’t connected in this build yet, so trying it will show an error. You can still write recipes yourself.</Text>
              </View>
            )}
            {/* A link on the clipboard: one big tap imports it. */}
            {offer && !input.trim() && (
              <PressableScale onPress={takeOffer} haptic="medium" accessibilityRole="button" accessibilityLabel={copied ? `Paste and import ${copied}` : offer.label} style={styles.offer} testID="clipboard-offer">
                <View style={styles.offerIcon}>
                  <SourceMark kind={copiedKind} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={type.bodyBold} numberOfLines={1}>
                    {copied ? `Paste ${copied}` : 'Paste the link you copied'}
                  </Text>
                  <Text style={[type.footnote, styles.mute]}>One tap imports it</Text>
                </View>
                <Icon name="arrowRight" size={18} color={color.ink} />
              </PressableScale>
            )}
            {showInput ? (
              <>
                <View style={[styles.inputWrap, focused && styles.inputFocused]}>
                  <TextInput
                    maxFontSizeMultiplier={1.3}
                    value={input}
                    onChangeText={setInput}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    placeholder={textMode ? 'Paste the recipe text here' : 'Paste a link, or the recipe text'}
                    placeholderTextColor={color.ink3}
                    multiline
                    autoFocus={textMode || typing}
                    autoCapitalize="none"
                    autoCorrect={false}
                    accessibilityLabel={textMode ? 'Recipe text' : 'Link or recipe text'}
                    style={styles.input}
                    testID="import-input"
                  />
                  <View style={styles.inputActions}>
                    {input ? <LinkButton label="Clear" onPress={() => setInput('')} /> : null}
                    <Pressable onPress={paste} disabled={!clipboard.has} style={[styles.paste, !clipboard.has && { opacity: 0.35 }]} accessibilityRole="button" accessibilityState={{ disabled: !clipboard.has }} accessibilityLabel="Paste from clipboard" testID="paste">
                      <Icon name="paste" size={15} color={color.paper} />
                      <Text style={styles.pasteText}>Paste</Text>
                    </Pressable>
                  </View>
                </View>
                {!!input.trim() && !canImportText(input) && (
                  <Text style={[type.footnote, styles.mute, { marginTop: 8 }]} testID="import-hint">
                    Paste a link or the full recipe text
                  </Text>
                )}
                {!!input.trim() && <Button label="Save recipe" onPress={() => run()} disabled={!canImportText(input)} style={{ marginTop: 12 }} testID="import-run" />}
              </>
            ) : (
              <LinkButton label="Something else" onPress={() => setTyping(true)} testID="import-type" />
            )}
            {!textMode && (
              <View style={styles.cards}>
                <SaveCard icon="camera" title="Take a photo" note="Then type the recipe" onPress={() => void fromPhoto()} testID="save-photo" />
                <SaveCard icon="edit" title="Write it yourself" note="Start from blank" onPress={() => openNew({})} testID="save-write" />
              </View>
            )}
            {/* The small print, at the bottom. */}
            <View style={styles.links}>
              <LinkButton small label="What works?" onPress={() => setHelpOpen((v) => !v)} />
              <LinkButton small label="What’s sent?" onPress={() => router.push('/privacy')} />
            </View>
            {helpOpen && (
              <Animated.View entering={FadeIn.duration(180)} style={styles.help} testID="import-help">
                <Text style={[type.footnote, styles.mute]}>
                  TikTok, YouTube, Instagram or any recipe site, or the recipe text itself. When something isn’t written there (an amount, the steps, the time), we suggest it and say so on the recipe, so check it before cooking. The creator is always credited and linked.
                </Text>
              </Animated.View>
            )}
          </Animated.View>
        )}

        {phase.name === 'loading' && (
          <Animated.View entering={FadeIn.duration(200)} accessibilityLiveRegion="polite" testID="import-loading">
            <View style={styles.loadingHead}>
              {preview?.imageUrl && !previewFailed ? <PhotoFrame uri={preview.imageUrl} radius={32} onError={() => setPreviewFailed(true)} style={styles.thumb} testID="loading-thumb" /> : null}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={type.s} numberOfLines={2}>
                  {dishName(preview?.title)}
                </Text>
                {handle || preview?.credit?.siteName ? (
                  <Text style={[type.footnote, styles.mute]} numberOfLines={2} testID="loading-credit">{`${handle ?? preview?.credit?.siteName} · Credited and linked`}</Text>
                ) : null}
              </View>
            </View>
            {/* Each line ticks only when that has really happened. */}
            <View style={{ marginTop: 16 }}>
              {stages.map((label, k) => (
                <StageLine key={label} label={label} index={k} state={done > k ? 'done' : done === k ? 'active' : 'todo'} />
              ))}
            </View>
            <Text style={[type.footnote, styles.mute, { marginTop: 8 }]}>A video can take up to a minute.</Text>
            <Button kind="outline" label="Keep browsing" onPress={keepBrowsing} style={{ marginTop: 16 }} testID="keep-browsing" />
          </Animated.View>
        )}

        {made && (
          <Animated.View entering={FadeIn.duration(250)} style={styles.saved} testID="import-saved">
            {first && <ConfettiBurst count={30} />}
            {/* The plate drops in with one small bounce, and the Saved buzz lands with it. */}
            <Pop from={0.85} drop={40} haptic="success">
              <Plate source={made.image || undefined} name={made.title} mark={markOf(made)} size={compact ? 150 : 190} big />
            </Pop>
            <View style={styles.badge}>
              <Tick size={14} color={color.basilText} />
              <Text style={styles.badgeText}>{first ? 'Saved. Now let’s actually cook it.' : 'Saved to your recipes'}</Text>
            </View>
            <Text style={[type.l, styles.center]} numberOfLines={3} accessibilityRole="header">
              {made.title}
            </Text>
            {!!made.creatorHandle && <Text style={[type.callout, styles.mute]}>{`by ${made.creatorHandle}`}</Text>}
            <Text style={[type.callout, styles.mute, styles.center]}>{`${made.ingredients.length} ingredients · ${made.steps.length} steps · ${made.minutes} min`}</Text>
            {estimated && <Text style={[type.footnote, styles.mute, styles.center]}>Some of it is our estimate. Check it before you cook.</Text>}
            <View style={styles.actions}>
              {fromOnboarding ? (
                <Button label="Continue" onPress={finish} testID="saved-continue" />
              ) : first ? (
                <>
                  <Button label="Plan it for tonight" onPress={() => planTonight(made.id)} testID="saved-plan-tonight" />
                  <Button kind="outline" label="See the recipe" onPress={() => openRecipe(made.id)} testID="saved-open" />
                </>
              ) : (
                <>
                  <Button label="See the recipe" onPress={() => openRecipe(made.id)} testID="saved-open" />
                  <Button kind="outline" label="Plan it" onPress={() => swapSheet(() => router.push({ pathname: '/plan-picker', params: { recipe: made.id } }))} testID="saved-plan" />
                </>
              )}
            </View>
          </Animated.View>
        )}

        {failure && (
          <Animated.View entering={FadeIn.duration(200)} testID="import-failed">
            <Text style={type.m} accessibilityRole="header">
              {failureTitle(failure)}
            </Text>
            <Text style={[type.body, { marginTop: 8 }]} testID="import-error">
              {failureMessage(failure, kind)}
            </Text>
            <View style={{ gap: 12, marginTop: 24 }}>
              {network && <Button label="Try again" onPress={() => run()} testID="import-retry" />}
              <Button kind={network ? 'outline' : 'black'} label="Type it yourself" onPress={() => openForm(draftFromFailure(failure, input))} testID="import-type-it" />
              {!network && !stuck && (
                <Button
                  kind="outline"
                  label="Paste recipe text"
                  onPress={() => {
                    setTextMode(true);
                    setInput('');
                    setPhase({ name: 'input' });
                  }}
                  testID="import-paste-text"
                />
              )}
              <LinkButton
                label="Try another link"
                onPress={() => {
                  setTextMode(false);
                  setInput('');
                  setPhase({ name: 'input' });
                }}
                testID="import-another"
              />
            </View>
          </Animated.View>
        )}
    </FitSheet>
  );
}

function LinkButton({ label, onPress, small, testID }: { label: string; onPress: () => void; small?: boolean; testID?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.link} testID={testID}>
      <Text style={[styles.linkText, small && { fontSize: 13, color: color.ink2 }]}>{label}</Text>
    </Pressable>
  );
}

function SaveCard({ icon, title, note, onPress, testID }: { icon: 'camera' | 'edit'; title: string; note: string; onPress: () => void; testID: string }) {
  return (
    <View style={{ flex: 1 }}>
    <PressableScale onPress={onPress} haptic="tap" accessibilityRole="button" accessibilityLabel={`${title}. ${note}`} style={styles.card} testID={testID}>
      <Icon name={icon} size={22} color={color.ink} />
      <View>
        <Text style={type.bodyBold}>{title}</Text>
        <Text style={[type.footnote, styles.mute]}>{note}</Text>
      </View>
    </PressableScale>
    </View>
  );
}

/** "https://www.tiktok.com/@nada_dl/video/123?x" → "tiktok.com/@nada_dl/…". */
function shortLink(text: string) {
  const m = text.match(/https?:\/\/[^\s]+/i);
  if (!m) return null;
  try {
    const u = new URL(m[0]);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    const first = u.pathname.split('/').filter(Boolean)[0];
    return first ? `${host}/${first.length > 18 ? `${first.slice(0, 16)}…` : first}/…` : host;
  } catch {
    return null;
  }
}

/** The source's own mark: TikTok, YouTube or Instagram, else a globe. */
function SourceMark({ kind }: { kind: 'tiktok' | 'youtube' | 'instagram' | 'web' }) {
  return kind === 'web' ? <Icon name="sourceWeb" size={20} color={color.ink} /> : <FontAwesome6 name={kind} brand size={20} color={color.ink} />;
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
    case 'setup':
    case 'not_configured':
      return 'Importing isn’t working right now.';
    case 'rate_limited':
      return 'That’s the limit for now.';
    case 'daily_cap':
      return DAILY_CAP_TITLE;
    case 'invalid_input':
      return 'Check the link.';
    case 'incomplete':
      return 'Only part of it came through.';
    default:
      return 'Sorry, we couldn’t read that one.';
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
      return dailyCapMessage(f.retryAfter, new Date(), showDate);
    case 'incomplete':
      return INCOMPLETE_MESSAGE;
    case 'offline':
      return 'Check your connection and try again. Your saved recipes still work.';
    case 'timeout':
    case 'server_error':
    case 'ai_unavailable':
      return 'We couldn’t read that recipe just now. Try again.';
    case 'setup':
    case 'not_configured':
      return 'It’s on our side, not your link. You can type this one.';
    case 'no_text':
      return `This ${thing} doesn’t list its ingredients. You can type it, or paste the recipe text.`;
    case 'not_a_recipe':
      return `We couldn’t find a recipe in that ${thing}. You can type it, or paste the recipe text.`;
    case 'blocked':
    case 'fetch_failed':
      return `We couldn’t open that ${thing}. You can type it, or paste the recipe text.`;
    default:
      return 'Something went wrong. Try again, or paste the recipe text.';
  }
}

/** One step: a circle that fills and ticks when done; the one working now pulses. Reduce Motion: no pulse. */
function StageLine({ label, index, state }: { label: string; index: number; state: 'todo' | 'active' | 'done' }) {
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
  return (
    <View style={styles.stage} testID={`stage-${index}`} accessibilityLabel={`${label}${state === 'done' ? ', done' : state === 'active' ? ', working' : ''}`}>
      <View style={[styles.stageMark, state === 'done' ? { backgroundColor: color.basil, borderColor: color.basil } : { borderColor: state === 'active' ? color.ink : color.line }]}>
        {state === 'done' ? <DrawnCheck size={14} color={color.paper} /> : state === 'active' ? <Animated.View style={[styles.activeDot, dot]} /> : null}
      </View>
      <Text style={[state === 'active' ? type.bodyBold : type.body, { flex: 1, color: state === 'todo' ? color.ink3 : color.ink }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 12 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center' },
  content: { paddingTop: 4, paddingHorizontal: 16 },
  mute: { color: color.ink2 },
  center: { textAlign: 'center' },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginTop: 8 },
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'center', paddingHorizontal: 8 },
  linkText: { fontSize: 15, fontWeight: '600', color: color.ink, textDecorationLine: 'underline' },
  help: { paddingTop: 4 },
  inputWrap: { borderRadius: 24, backgroundColor: color.fill, borderWidth: 2, borderColor: color.fill, padding: 10, paddingLeft: 14, borderCurve: 'continuous', gap: 8 },
  inputFocused: { borderColor: color.ink },
  input: { ...type.body, color: color.ink, minHeight: 64, maxHeight: 200, textAlignVertical: 'top', outlineStyle: 'none' } as never,
  inputActions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8 },
  paste: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 18, borderRadius: 20, backgroundColor: color.ink },
  pasteText: { fontSize: 15, fontWeight: '600', color: color.paper },
  cards: { flexDirection: 'row', gap: 10, marginTop: 12 },
  card: { minHeight: 112, padding: 14, borderRadius: 20, borderWidth: 1.5, borderColor: color.line, justifyContent: 'space-between', gap: 12 },
  notice: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', padding: 12, borderRadius: 16, backgroundColor: color.fill, marginBottom: 12 },
  offer: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, paddingHorizontal: 14, borderRadius: 20, borderWidth: 2, borderColor: color.ink, marginBottom: 12 },
  offerIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: color.fill },
  loadingHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  thumb: { width: 64, height: 64 },
  stage: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  stageMark: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  activeDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: color.ink },
  saved: { alignItems: 'center', gap: 8, paddingTop: 8 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 14, borderRadius: 16, backgroundColor: color.basilSoft, marginTop: 14 },
  badgeText: { fontSize: 14, fontWeight: '600', color: color.basilText },
  actions: { alignSelf: 'stretch', gap: 12, marginTop: 12 },
});
