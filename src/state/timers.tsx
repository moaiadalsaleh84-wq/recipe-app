/**
 * Cook Mode timers for the whole app. They live here (not in the Cook Mode screen) so they keep
 * going when you leave Cook Mode, and they're saved so they survive the app being closed.
 *
 * - The countdown on screen ticks only while the app is open (iOS pauses JavaScript otherwise).
 * - Outside the app, a scheduled notification and the Live Activity take over (timerAlerts.ts).
 * - The first timer asks, through Biscuit, whether it may send notifications.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, usePathname } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../components/Text';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { PressableScale } from '../components/ui/PressableScale';
import { Button } from '../components/ui';
import { useAlarm } from '../lib/alarm';
import * as engine from '../lib/cookTimers';
import { haptics } from '../lib/haptics';
import { applyAlerts, backgroundSupport, listen, notificationPermission, reconnect, requestNotificationPermission, type TimerControl } from '../lib/timerAlerts';
import { planAlerts } from '../lib/timerPlan';
import { radii, roles, useTheme, scrim } from '../theme';

const STORAGE_KEY = 'pantry-pop-timers-v1';
const ASKED_KEY = 'pantry-pop-notifications-asked';

type TimersApi = {
  timers: engine.CookTimer[];
  /** Ticks while the app is open, so countdowns re-render. */
  now: number;
  start: (input: engine.StartInput) => void;
  pause: (id: string) => void;
  resume: (id: string) => void;
  restart: (id: string) => void;
  /** Adds `seconds` ("+1 min"). */
  addTime: (id: string, seconds: number) => void;
  /** Back to the full length, not running. */
  reset: (id: string) => void;
  /** Stops a ringing timer or cancels a running one. */
  stop: (id: string) => void;
  /** Leaving Cook mode: forgets this recipe's timers that aren't counting. */
  clearIdle: (recipeId: string) => void;
};

const TimersContext = createContext<TimersApi | null>(null);

export function useTimers() {
  const ctx = useContext(TimersContext);
  if (!ctx) throw new Error('useTimers must be used inside <TimersProvider>');
  return ctx;
}

export function TimersProvider({ children }: { children: ReactNode }) {
  const alarm = useAlarm();
  const [timers, setTimers] = useState<engine.CookTimer[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [active, setActive] = useState(AppState.currentState === 'active');
  const [askOpen, setAskOpen] = useState(false);
  const [support] = useState(backgroundSupport);
  const sent = useRef<engine.CookTimer[]>([]);

  /* ---------- load, save ---------- */
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        const restored = engine.prune(engine.restore(raw ? JSON.parse(raw) : [], Date.now()), Date.now());
        sent.current = restored; // their notifications are already scheduled from last time
        setTimers(restored);
        reconnect(restored);
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(timers)).catch(() => {});
  }, [timers, loaded]);

  /* ---------- outside the app: notifications + Live Activity ---------- */
  useEffect(() => {
    if (!loaded) return;
    const ops = planAlerts(sent.current, timers);
    sent.current = timers;
    applyAlerts(ops, { buddyName: 'Brio', doneLine: 'Come take a look!' });
  }, [timers, loaded]);

  /* ---------- the clock: only while the app is open ---------- */
  const latest = useRef(timers);
  useEffect(() => {
    latest.current = timers;
  }, [timers]);

  /**
   * Moves the timers to the current time; rings for any that just finished. Runs every 250ms but
   * only re-renders when a shown second changes. Always worked out from each timer's end time.
   */
  const shown = useRef('');
  const check = useCallback(() => {
    const t = Date.now();
    const key = latest.current.map((tm) => `${tm.id}:${tm.status}:${engine.secondsLeft(tm, t)}`).join('|');
    if (key !== shown.current) {
      shown.current = key;
      setNow(t);
    }
    const { list, finished } = engine.tick(latest.current, t);
    if (!finished.length) return;
    latest.current = list;
    setTimers(list);
    if (finished.some((f) => f.ring)) alarm.start();
  }, [alarm]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      setActive(s === 'active');
      // Back in the app: check right away instead of waiting for the next tick.
      if (s === 'active') check();
    });
    return () => sub.remove();
  }, [check]);

  const anyRunning = timers.some((t) => t.status === 'running');
  useEffect(() => {
    if (!active || !anyRunning) return;
    const id = setInterval(check, 250);
    return () => clearInterval(id);
  }, [active, anyRunning, check]);

  // No ringing timer left: quiet.
  const ringing = timers.filter((t) => t.status === 'ringing');
  useEffect(() => {
    if (!ringing.length) alarm.stop();
  }, [ringing.length, alarm]);

  /* ---------- actions ---------- */
  const start = useCallback(
    (input: engine.StartInput) => {
      alarm.stop();
      // The end time is set right away, before anything that waits (notifications are scheduled
      // afterwards). The clock moves to now as well, so the screen never draws the new timer
      // against an old time (that was the "20:03" bug).
      const at = Date.now();
      setNow(at);
      setTimers((l) => engine.start(l, input, at));
      if (!support.notifications) return;
      // First timer ever: the cat asks before iOS does.
      AsyncStorage.getItem(ASKED_KEY)
        .then(async (asked) => {
          if (asked) return;
          if ((await notificationPermission()) === 'undetermined') setAskOpen(true);
        })
        .catch(() => {});
    },
    [alarm, support.notifications],
  );
  const pause = useCallback((id: string) => {
    const at = Date.now();
    setNow(at);
    setTimers((l) => engine.pause(l, id, at));
  }, []);
  const resume = useCallback((id: string) => {
    const at = Date.now();
    setNow(at);
    setTimers((l) => engine.resume(l, id, at));
  }, []);
  /** Back to the full length, not running. */
  const reset = useCallback(
    (id: string) => {
      alarm.stop();
      setTimers((l) => engine.reset(l, id));
    },
    [alarm],
  );
  const restart = useCallback(
    (id: string) => {
      alarm.stop();
      setTimers((l) => engine.restart(l, id, Date.now()));
    },
    [alarm],
  );
  const addTime = useCallback(
    (id: string, seconds: number) => {
      alarm.stop();
      const at = Date.now();
      setNow(at);
      setTimers((l) => engine.addTime(l, id, seconds, at));
    },
    [alarm],
  );
  const stop = useCallback(
    (id: string) => {
      // Silent the moment Stop is tapped, unless another timer is ringing too.
      if (!latest.current.some((t) => t.id !== id && t.status === 'ringing')) alarm.stop();
      setTimers((l) => engine.stop(l, id));
    },
    [alarm],
  );
  const clearIdle = useCallback(
    (recipeId: string) => {
      alarm.stop(); // at once: leaving Cook mode is never noisy
      setTimers((l) => engine.clearIdle(l, recipeId));
    },
    [alarm],
  );

  // Notification taps open Cook Mode; Lock Screen buttons pause, resume or stop.
  const path = usePathname();
  const at = useRef(path);
  useEffect(() => {
    at.current = path;
  }, [path]);
  const controls = useRef({ pause, resume, stop });
  useEffect(() => {
    controls.current = { pause, resume, stop };
  }, [pause, resume, stop]);
  useEffect(
    () =>
      listen({
        onOpenRecipe: (recipeId) => {
          // Already cooking it: nothing to open.
          if (at.current !== `/cook/${recipeId}`) router.push({ pathname: '/cook/[id]', params: { id: recipeId } });
        },
        onControl: (c: TimerControl) => controls.current[c.action](c.timerId),
      }),
    [],
  );

  const answerAsk = async (allow: boolean) => {
    setAskOpen(false);
    await AsyncStorage.setItem(ASKED_KEY, '1').catch(() => {});
    if (allow) await requestNotificationPermission();
  };

  const value = useMemo<TimersApi>(() => ({ timers, now, start, pause, resume, restart, addTime, reset, stop, clearIdle }), [timers, now, start, pause, resume, restart, addTime, reset, stop, clearIdle]);

  return (
    <TimersContext.Provider value={value}>
      {children}
      <RingingBanner timers={ringing} onStop={stop} />
      <AskNotifications open={askOpen} onAnswer={answerAsk} />
    </TimersContext.Provider>
  );
}

/** "Time's up" with a Stop button. On any screen except Cook Mode, which has its own cards and shows this only for timers it has no card for. */
export function RingingBanner({ timers, onStop, inCook = false }: { timers: engine.CookTimer[]; onStop: (id: string) => void; inCook?: boolean }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const first = timers[0];
  if (!first || (!inCook && path.startsWith('/cook/'))) return null;
  return (
    // In Cook mode it sits under the header, so the close button stays free.
    <Animated.View entering={FadeInUp.duration(220)} exiting={FadeOutUp.duration(180)} style={[styles.bannerPos, { top: inCook ? Math.max(insets.top, 12) + 62 : insets.top + 8 }]} accessibilityRole="alert" testID="global-timer-done">
      <View style={[styles.banner, { backgroundColor: t.c.ink }]}>
        <PressableScale onPress={() => router.push({ pathname: '/cook/[id]', params: { id: first.recipeId } })} style={styles.bannerMain} accessibilityLabel={`Time’s up: ${first.label}, ${first.recipeTitle}. Open Cook Mode`}>
          <Icon name="timer" size={20} color={t.c.surface} weight="bold" />
          <View style={{ flex: 1 }}>
            <Text style={[t.type.headline, { color: t.c.surface }]}>Time’s up: {first.label}</Text>
            <Text style={[t.type.footnote, { color: t.c.surface }]}>
              {first.recipeTitle} · Step {first.step}
            </Text>
          </View>
        </PressableScale>
        <PressableScale onPress={() => onStop(first.id)} accessibilityLabel="Stop alarm" style={styles.stopBtn}>
          <Text style={[t.type.headline, { color: t.c.ink }]}>Stop</Text>
        </PressableScale>
      </View>
    </Animated.View>
  );
}

/** Why notifications help, before iOS asks. */
export function AskNotifications({ open, onAnswer }: { open: boolean; onAnswer: (allow: boolean) => void }) {
  const t = useTheme();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => onAnswer(false)}>
      <View style={[styles.scrim, { backgroundColor: scrim }]}>
        {/* A tap outside is "Not now". */}
        <Pressable style={StyleSheet.absoluteFill} onPress={() => onAnswer(false)} accessibilityLabel="Not now" testID="ask-outside" />
          <View style={[styles.sheet, t.box]} testID="ask-notifications">
            <Text style={[t.type.title2, { color: t.c.ink, textAlign: 'center' }]} accessibilityRole="header">
              Ring when the timer’s done?
            </Text>
            <Text style={[t.type.body, { color: t.c.ink2, textAlign: 'center' }]}>You’ll hear it even when your phone is locked. Only used for timers.</Text>
            <Button label="Allow notifications" icon="timer" onPress={() => { haptics.select(); onAnswer(true); }} style={{ marginTop: 16 }} />
            <Button label="Not now" kind="plain" onPress={() => onAnswer(false)} accessibilityLabel="Not now, keep the timer in the app" />
            <Text style={[t.type.footnote, { color: t.c.ink2, textAlign: 'center' }]}>You can change this anytime in Settings → Notifications.</Text>
          </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bannerPos: { position: 'absolute', left: 12, right: 12, zIndex: 1000 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radii.card, paddingLeft: 16, paddingRight: 8, minHeight: 60, borderCurve: 'continuous' },
  bannerMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  stopBtn: { minHeight: 44, minWidth: 76, paddingHorizontal: 16, borderRadius: radii.full, backgroundColor: roles.surface, alignItems: 'center', justifyContent: 'center' },
  scrim: { flex: 1, justifyContent: 'center', padding: 20 },
  sheet: { width: '100%', maxWidth: 440, alignSelf: 'center', borderRadius: radii.card, padding: 20, gap: 8, borderCurve: 'continuous' },
});
