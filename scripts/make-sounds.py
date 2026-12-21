#!/usr/bin/env python3
"""
Makes every sound in assets/sounds from plain maths (sine waves and soft noise), so there is no licence to worry about.
Run:  python3 scripts/make-sounds.py
Soft, low, short and warm: a wooden tap, a muted marimba, a mellow bell. Nothing above about 1.2 kHz is loud, the loudest
peak is about 0.5 of full scale, and every sound fades in over 4 ms so nothing clicks.
"""
import math, random, struct, wave, os

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'sounds')
random.seed(7)


def silence(sec):
    return [0.0] * int(SR * sec)


def mix(into, part, at):
    start = int(SR * at)
    need = start + len(part) - len(into)
    if need > 0:
        into.extend([0.0] * need)
    for i, v in enumerate(part):
        into[start + i] += v


def lowpass(x, cutoff):
    a = 1 - math.exp(-2 * math.pi * cutoff / SR)
    y, out = 0.0, []
    for v in x:
        y += a * (v - y)
        out.append(y)
    return out


def tone(freq, sec, tau, partials, gain=1.0):
    """A struck note: partials are (ratio, level, decay multiplier). It dies away by itself (tau = seconds)."""
    n = int(SR * sec)
    out = []
    for i in range(n):
        t = i / SR
        v = 0.0
        for ratio, level, dec in partials:
            v += level * math.sin(2 * math.pi * freq * ratio * t) * math.exp(-t / (tau * dec))
        out.append(v * gain)
    return out


def finish(x, peak, fade_out=0.02):
    m = max(abs(v) for v in x) or 1
    k = peak / m
    n_in, n_out = int(SR * 0.004), int(SR * fade_out)
    y = [v * k for v in x]
    for i in range(min(n_in, len(y))):
        y[i] *= i / n_in
    for i in range(min(n_out, len(y))):
        y[-1 - i] *= i / n_out
    return y


def save(name, x):
    path = os.path.join(OUT, name)
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, v)) * 32767)) for v in x))
    print(f'{name}: {len(x) / SR:.2f} s, peak {max(abs(v) for v in x):.2f}')


# A wooden tap: a low "tok" (body ~300 Hz) with a hint of a higher knock, gone in about 90 ms.
def wood(freq=300, loud=0.5, sec=0.16):
    body = tone(freq, sec, 0.022, [(1, 1.0, 1.0), (2.4, 0.28, 0.5), (3.9, 0.08, 0.3)])
    knock = [random.uniform(-1, 1) * math.exp(-(i / SR) / 0.003) for i in range(int(SR * sec))]
    knock = lowpass(knock, 900)
    x = [b + 0.25 * k for b, k in zip(body, knock)]
    return finish(lowpass(x, 1800), loud, 0.03)


# A muted marimba note: fundamental plus the bar's 4th-ish partial, soft and short.
def marimba(freq, tau=0.28, sec=0.9):
    return tone(freq, sec, tau, [(1, 1.0, 1.0), (3.98, 0.16, 0.25), (9.2, 0.03, 0.1)])


# A mellow bell: a sine with a soft octave and a faint bell partial, slower to fade.
def bell(freq, tau=0.55, sec=1.6):
    return tone(freq, sec, tau, [(1, 1.0, 1.0), (2.0, 0.22, 0.6), (2.76, 0.07, 0.35), (5.4, 0.02, 0.15)])


# tick: ticking something off (a soft wooden tap)
save('tick.wav', wood(300, 0.42, 0.14))

# success: a finished list or recipe (two gentle low notes, G3 then C4)
x = silence(0)
mix(x, marimba(196.0, 0.3, 0.9), 0.0)
mix(x, marimba(261.63, 0.38, 1.0), 0.16)
save('success.wav', finish(lowpass(x, 2200), 0.5, 0.15))

# celebrate: the whole list done (muted marimba arpeggio, C4 E4 G4)
x = silence(0)
for i, f in enumerate([261.63, 329.63, 392.0]):
    mix(x, marimba(f, 0.3, 0.9), 0.14 * i)
save('celebrate.wav', finish(lowpass(x, 2400), 0.5, 0.15))

# stamp: a low, dry thump as the stamp lands (no ring, no beep)
body = tone(105, 0.3, 0.05, [(1, 1.0, 1.0), (2.0, 0.35, 0.6), (3.1, 0.1, 0.3)])
thud = [random.uniform(-1, 1) * math.exp(-(i / SR) / 0.006) for i in range(int(SR * 0.3))]
x = [b + 0.3 * t for b, t in zip(body, lowpass(thud, 600))]
save('stamp.wav', finish(lowpass(x, 1200), 0.6, 0.06))


# A warm marimba note (wooden bar): a round, soft attack (about 7 ms, eased), the bar's fundamental, its strong 4th-ish
# partial (a clear "wood" ring that carries over kitchen noise) and a little 10th, each dying at its own speed.
def bar(freq, tau=0.34, sec=1.0):
    n = int(SR * sec)
    out = []
    att = int(SR * 0.007)
    for i in range(n):
        t = i / SR
        v = (math.sin(2 * math.pi * freq * t) * math.exp(-t / tau)
             + 0.42 * math.sin(2 * math.pi * freq * 3.98 * t) * math.exp(-t / (tau * 0.38))
             + 0.10 * math.sin(2 * math.pi * freq * 9.2 * t) * math.exp(-t / (tau * 0.12)))
        if i < att:
            v *= 0.5 - 0.5 * math.cos(math.pi * i / att)  # round attack, no click
        out.append(v)
    return out


# A soft bell over the marimba: a sine with an octave and a twelfth, a gentle 18 ms attack and a long, smooth tail.
def soft_bell(freq, tau=0.6, sec=1.4):
    n = int(SR * sec)
    att = int(SR * 0.018)
    out = []
    for i in range(n):
        t = i / SR
        v = (math.sin(2 * math.pi * freq * t) * math.exp(-t / tau)
             + 0.30 * math.sin(2 * math.pi * freq * 2.0 * t) * math.exp(-t / (tau * 0.6))
             + 0.08 * math.sin(2 * math.pi * freq * 3.0 * t) * math.exp(-t / (tau * 0.35)))
        if i < att:
            v *= 0.5 - 0.5 * math.cos(math.pi * i / att)
        out.append(v)
    return out


# The timer alarm phrase, about 2.8 s: marimba climbing G4 C5 E5 G5, then higher and stronger C5 E5 G5 C6, the bell
# joining on the top notes. Pitched where a phone's small speaker is loud; nothing shrill above the top C.
ALARM_LOOP = 2.8
G4, C5, E5, G5, C6 = 392.0, 523.25, 659.25, 783.99, 1046.5


def alarm_phrase():
    x = silence(0)
    for start, notes, gain in [(0.0, [G4, C5, E5, G5], 0.8), (1.1, [C5, E5, G5, C6], 1.0)]:
        for i, f in enumerate(notes):
            at = start + 0.17 * i
            last = i == len(notes) - 1
            mix(x, [v * gain for v in bar(f, 0.42 if last else 0.26, 1.2 if last else 0.7)], at)
            mix(x, [v * gain * (0.55 if last else 0.22) for v in soft_bell(f, 0.6 if last else 0.3, 1.0 if last else 0.6)], at)
    x = lowpass(x, 5200)[:int(SR * ALARM_LOOP)]
    return x + silence(max(0, ALARM_LOOP - len(x) / SR))


# Gently rounds the peaks so the whole phrase can play louder without clipping or turning harsh.
def fuller(x, drive=1.7):
    m = max(abs(v) for v in x)
    return [math.tanh(drive * v / m) for v in x]


# timer-chime: looped in the app while a timer rings.
save('timer-chime.wav', finish(fuller(alarm_phrase()), 0.95, 0.12))

# timer-alarm: the timer notification's sound when the app is closed (iOS plays the whole file): the phrase four times.
save('timer-alarm.wav', finish(fuller(alarm_phrase() * 4), 0.95, 0.2))
