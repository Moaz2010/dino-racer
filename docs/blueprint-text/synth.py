# Offline port of dino-racer src/gameplay/sound.js SYNTH recipes -> 16-bit mono WAVs (our own sounds, no downloads).
# Usage: python synth.py <outdir>
import sys, os, math, wave
import numpy as np

SR = 44100
rng = np.random.default_rng(7)

class Mix:
    def __init__(self): self.buf = np.zeros(SR * 3)
    def add(self, sig, delay):
        i = int(delay * SR)
        n = min(len(sig), len(self.buf) - i)
        self.buf[i:i + n] += sig[:n]

def env(dur, vol, attack):
    n = int((dur + 0.05) * SR)
    t = np.arange(n) / SR
    g = np.empty(n)
    a = t < attack
    g[a] = 0.0001 * (vol / 0.0001) ** (t[a] / attack)
    b = ~a
    tt = np.clip((t[b] - attack) / max(dur - attack, 1e-4), 0, 1)
    g[b] = vol * (0.0001 / vol) ** tt
    g[t > dur] = 0.0
    return g

def ramp(f0, f1, dur, n):
    t = np.arange(n) / SR
    if f1 is None: return np.full(n, float(f0))
    return f0 * (f1 / f0) ** np.clip(t / dur, 0, 1)

def biquad(x, kind, freqs, q):
    y = np.zeros_like(x)
    x1 = x2 = y1 = y2 = 0.0
    const = np.ndim(freqs) == 0
    def coef(f):
        f = min(max(f, 10.0), SR * 0.45)
        w = 2 * math.pi * f / SR
        al = math.sin(w) / (2 * q)
        c = math.cos(w)
        if kind == 'lowpass': b0, b1, b2 = (1 - c) / 2, 1 - c, (1 - c) / 2
        elif kind == 'highpass': b0, b1, b2 = (1 + c) / 2, -(1 + c), (1 + c) / 2
        else: b0, b1, b2 = al, 0.0, -al
        a0, a1, a2 = 1 + al, -2 * c, 1 - al
        return b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0
    cf = coef(float(freqs)) if const else None
    for i in range(len(x)):
        if not const and (i % 32 == 0): cf = coef(freqs[i])
        b0, b1, b2, a1, a2 = cf
        xi = x[i]
        yi = b0 * xi + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
        x2, x1, y2, y1 = x1, xi, y1, yi
        y[i] = yi
    return y

def tone(m, freq, dur, type='sine', end=None, vol=0.2, delay=0, attack=0.005, lp=None):
    n = int((dur + 0.05) * SR)
    f = ramp(freq, end, dur, n)
    ph = 2 * math.pi * np.cumsum(f) / SR
    if type == 'sine': s = np.sin(ph)
    elif type == 'square': s = np.sign(np.sin(ph))
    elif type == 'triangle': s = 2 / math.pi * np.arcsin(np.sin(ph))
    else: s = 2 * ((ph / (2 * math.pi)) % 1.0) - 1
    s = s * env(dur, vol, attack)
    if lp: s = biquad(s, 'lowpass', lp, 0.707)
    m.add(s, delay)

def noise(m, dur, type='lowpass', freq=1000, end=None, q=1, vol=0.2, delay=0, attack=0.005):
    n = int((dur + 0.05) * SR)
    x = rng.uniform(-1, 1, n)
    fr = ramp(freq, end, dur, n) if end else freq
    s = biquad(x, type, fr, q if type == 'bandpass' else max(q, 0.707))
    m.add(s * env(dur, vol, attack), delay)

v = 0.12
R = {}
def r(name):
    def deco(fn): R[name] = fn; return fn
    return deco

@r('menu')
def _(m): tone(m, 880, 0.07, type='triangle', vol=v * 1.2)
@r('tick')
def _(m): tone(m, 1320, 0.05, type='square', vol=v * 0.5, lp=3000)
@r('countdown')
def _(m):
    tone(m, 392, 0.32, type='square', vol=v * 1.1, lp=2400); tone(m, 784, 0.2, type='triangle', vol=v * 0.8)
    noise(m, 0.08, type='highpass', freq=4000, vol=v * 0.5)
@r('go')
def _(m):
    for f, d in [(523, 0), (659, 0.02), (784, 0.04), (1046, 0.06)]: tone(m, f, 0.7, type='square', vol=v * 0.55, delay=d, lp=3200)
    noise(m, 0.5, type='bandpass', freq=600, end=5000, q=0.8, vol=v * 1.2); tone(m, 110, 0.35, end=55, vol=v * 2)
@r('lap')
def _(m): tone(m, 660, 0.2, type='triangle', end=990, vol=v)
@r('finish')
def _(m):
    for i, f in enumerate([523, 659, 784, 1046, 1318]): tone(m, f, 0.5, type='square', vol=v * 0.6, delay=i * 0.07, lp=3500)
    for f in [1046, 1318, 1568]: tone(m, f, 1.2, type='triangle', vol=v * 0.5, delay=0.38)
    noise(m, 0.9, type='highpass', freq=6000, vol=v * 0.35, delay=0.35)
@r('win')
def _(m):
    for i, f in enumerate([392, 523, 659, 784]): tone(m, f, 0.35, type='square', vol=v * 0.6, delay=i * 0.12, lp=3000)
    for f in [523, 659, 784, 1046]: tone(m, f, 1.6, type='triangle', vol=v * 0.45, delay=0.5)
@r('item')
def _(m):
    for i, f in enumerate([988, 1319, 1760]): tone(m, f, 0.16, type='triangle', vol=v * 0.9, delay=i * 0.05)
@r('egg_throw')
def _(m):
    noise(m, 0.22, type='bandpass', freq=500, end=2500, q=2, vol=v * 1.2); tone(m, 260, 0.18, type='triangle', end=520, vol=v * 0.8)
@r('explosion')
def _(m):
    noise(m, 0.7, type='lowpass', freq=2200, end=90, vol=v * 3); tone(m, 130, 0.5, end=35, vol=v * 3)
@r('hit')
def _(m):
    tone(m, 320, 0.2, type='square', end=90, vol=v * 1.1, lp=1800); noise(m, 0.06, type='highpass', freq=2500, vol=v)
    for i, f in enumerate([1568, 1976]): tone(m, f, 0.12, vol=v * 0.4, delay=0.08 + i * 0.06)
@r('swipe')
def _(m): noise(m, 0.22, type='bandpass', freq=3000, end=500, q=1.5, vol=v * 1.8)
@r('roar')
def _(m):
    tone(m, 95, 0.75, type='sawtooth', end=60, vol=v * 2, attack=0.03, lp=700)
    tone(m, 142, 0.7, type='sawtooth', end=88, vol=v, attack=0.03, lp=900)
    noise(m, 0.7, type='lowpass', freq=900, end=300, vol=v * 1.4, attack=0.04)
@r('boost')
def _(m):
    tone(m, 180, 0.45, type='sawtooth', end=720, vol=v * 0.9, lp=2200); noise(m, 0.45, type='bandpass', freq=400, end=4000, q=1, vol=v * 1.3)
@r('drift_boost')
def _(m):
    tone(m, 330, 0.25, type='square', end=880, vol=v * 0.6, lp=2500); noise(m, 0.3, type='bandpass', freq=800, end=4000, vol=v)
@r('stunt')
def _(m): tone(m, 700, 0.22, type='triangle', end=1250, vol=v)
@r('land')
def _(m): tone(m, 95, 0.12, end=45, vol=v * 2)
@r('bump')
def _(m):
    noise(m, 0.09, type='lowpass', freq=600, vol=v * 2); tone(m, 150, 0.1, end=70, vol=v * 1.6)
@r('shove')
def _(m):
    noise(m, 0.2, type='bandpass', freq=700, end=2600, q=1.2, vol=v * 1.6); tone(m, 170, 0.14, end=60, vol=v * 2, delay=0.04)
@r('fall')
def _(m):
    noise(m, 0.8, type='highpass', freq=2500, end=6000, vol=v * 1.4); tone(m, 520, 0.55, type='triangle', end=110, vol=v * 0.9)
@r('respawn')
def _(m):
    for i, f in enumerate([523, 784, 1046]): tone(m, f, 0.14, vol=v * 0.8, delay=i * 0.04)
@r('out')
def _(m):
    tone(m, 440, 0.28, type='square', end=330, vol=v * 0.9, lp=1600); tone(m, 330, 0.55, type='square', end=160, vol=v * 0.9, delay=0.28, lp=1200)
    noise(m, 0.5, type='lowpass', freq=1500, end=80, vol=v * 2); tone(m, 90, 0.4, end=35, vol=v * 2.5)
@r('place')
def _(m):
    tone(m, 180, 0.22, end=60, vol=v * 2.4); noise(m, 0.18, type='lowpass', freq=1400, end=200, vol=v * 1.6)
    tone(m, 660, 0.12, type='triangle', vol=v * 0.6, delay=0.06)
@r('rumble')  # lava loop, 2 s seamless enough with fade
def _(m):
    n = SR * 2; x = rng.uniform(-1, 1, n); s = biquad(x, 'lowpass', 160, 0.707); m.add(s * 0.5, 0)

GAIN = {'menu': 0.45, 'tick': 0.35, 'bump': 0.6, 'item': 0.7, 'land': 0.6, 'stunt': 0.6, 'respawn': 0.6, 'lap': 0.6, 'rumble': 0.5}

def render(name, outdir):
    m = Mix(); R[name](m)
    s = m.buf
    nz = np.nonzero(np.abs(s) > 1e-4)[0]
    s = s[:nz[-1] + 1 + int(0.02 * SR)] if len(nz) else s[:SR // 10]
    s = np.tanh(1.2 * s / (np.max(np.abs(s)) + 1e-9)) / math.tanh(1.2) * 0.85 * GAIN.get(name, 1.0)
    fade = min(len(s), int(0.01 * SR)); s[-fade:] *= np.linspace(1, 0, fade)
    with wave.open(os.path.join(outdir, 'SFX_%s.wav' % name), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((s * 32767).astype('<i2').tobytes())
    return len(s) / SR

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for k in R: print(k, round(render(k, out), 2))
