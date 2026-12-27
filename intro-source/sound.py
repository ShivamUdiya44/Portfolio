"""Synthesises the intro soundtrack (no samples, so nothing to license).

python sound.py OUT.wav      needs numpy
"""
import sys
import wave

import numpy as np

SR, DUR, FPS = 48000, 7.0, 30
N = int(SR * DUR)
t = np.arange(N) / SR
rng = np.random.default_rng(3)
mix = np.zeros((N, 2))


def band(sig, lo, hi):
    """Smooth band-pass in the frequency domain."""
    f = np.fft.rfftfreq(len(sig), 1 / SR)
    g = 1 / (1 + (lo / np.maximum(f, 1e-3)) ** 4) / (1 + (f / hi) ** 4)
    return np.fft.irfft(np.fft.rfft(sig) * g, len(sig))


def add(sig, start, gain, pan=0.0):
    i = int(start * SR)
    sig = sig[: N - i]
    left, right = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    mix[i:i + len(sig)] += np.stack([sig * left, sig * right], 1) * gain


def norm(sig):
    return sig / np.max(np.abs(sig))


def whoosh(frame, length, pan, gain, lo=180, hi=2400):
    n = int(length * SR)
    x = np.linspace(0, 1, n)
    add(norm(band(rng.standard_normal(n), lo, hi) * np.sin(np.pi * x ** 0.7) ** 2), frame / FPS, gain, pan)


def hit(frame, gain, ring=1.0):
    n = int(1.9 * SR)
    x = np.arange(n) / SR
    sub = np.sin(2 * np.pi * (44 * x + 9 * (1 - np.exp(-x * 14)))) * np.exp(-x * 3.2)
    metal = sum(np.sin(2 * np.pi * f * x + i) * np.exp(-x * d) / (i + 1.5)
                for i, (f, d) in enumerate(((311, 3.0), (523, 3.8), (847, 5), (1377, 7), (2210, 9))))
    add(norm(sub + 0.16 * ring * metal) * np.minimum(1, x * 400), frame / FPS, gain)


# low rumble under everything
drone = norm(band(rng.standard_normal(N), 28, 95)) * 0.6 + 0.4 * np.sin(2 * np.pi * 41 * t)
add(drone * np.minimum(1, t / 0.9) * np.clip((6.9 - t) / 0.9, 0, 1), 0, 0.22)

# light frames switching on
for f in (2, 5, 8, 11, 32, 61, 63, 65, 188, 190):
    n = int(0.09 * SR)
    x = np.arange(n) / SR
    add(norm(band(rng.standard_normal(n), 900, 5200) * np.exp(-x * 60)), f / FPS, 0.10, rng.uniform(-0.5, 0.5))

hit(8, 0.42, 0.5)                    # IIT Kharagpur
hit(37, 0.85)                        # name
whoosh(60, 0.7, 0.0, 0.34)           # name parts
whoosh(74, 0.55, 0.6, 0.32)          # CampusKart
whoosh(104, 0.55, -0.6, 0.32)        # Teachers Consultancy
whoosh(133, 0.55, 0.6, 0.32)         # ChatRoom
whoosh(156, 0.65, -0.4, 0.3)         # skills gather from both sides
whoosh(159, 0.6, 0.4, 0.3)
hit(171, 0.8)                        # photo

mix *= np.clip((DUR - t) / 0.25, 0, 1)[:, None]
mix = np.tanh(mix * 1.15)
mix *= 0.8 / np.max(np.abs(mix))
with wave.open(sys.argv[1], "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
