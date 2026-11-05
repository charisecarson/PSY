import re
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np

SR = 32000
TARGET = -22.0
USAGE = 'python3 -I tools/make-cocoon-sounds.py OUT_DIR RAIN.mp3 [STREAM1.mp3 STREAM2.mp3]'


def band(n, lo, hi, rng, slope=0.0):
    X = rng.standard_normal(n // 2 + 1) + 1j * rng.standard_normal(n // 2 + 1)
    f = np.fft.rfftfreq(n, 1 / SR)
    f[0] = f[1]
    H = 1 / np.sqrt(1 + (lo / f) ** 4) / np.sqrt(1 + (f / hi) ** 4) * f ** (-slope)
    x = np.fft.irfft(X * H, n)
    return x / x.std()


def slow(n, lo, hi, rng):
    x = band(n, lo, hi, rng)
    return x


def put(buf, sig, start):
    n = len(buf)
    idx = (start + np.arange(len(sig))) % n
    np.add.at(buf, idx, sig)


def lufs(path):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(path), '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    tail = r[r.rindex('Summary:'):]
    return float(re.search(r'I:\s+(-?[\d.]+) LUFS', tail).group(1)), float(re.search(r'Peak:\s+(-?[\d.]+) dBFS', tail).group(1))


def momentary_max(path):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(path), '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    m = [float(v) for v in re.findall(r'M:\s*(-?[\d.]+)', r)]
    return max(m[8:]) if len(m) > 8 else max(m)


def write_wav(path, st):
    pk = np.abs(st).max()
    if pk > 0.98:
        st = st * (0.98 / pk)
    pcm = (np.clip(st, -1, 1) * 32767).astype('<i2')
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.T.reshape(-1).tobytes() if pcm.shape[0] == 2 else pcm.tobytes())


def master(st, out, tmp, name):
    wav = Path(tmp) / (name + '.wav')
    write_wav(wav, st / np.abs(st).max() * 0.5)
    i, _ = lufs(wav)
    gain = 10 ** ((TARGET - i) / 20)
    st2 = st / np.abs(st).max() * 0.5 * gain
    pk = np.abs(st2).max()
    if pk > 0.89:
        sys.exit(f'{name}: peak {20 * np.log10(pk):.1f} dBFS')
    write_wav(wav, st2)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), '-ar', str(SR), '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '64k', str(Path(out) / (name + '.mp3'))], check=True)
    fin = Path(tmp) / (name + '-chk.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(Path(out) / (name + '.mp3')), str(fin)], check=True)
    i2, p2 = lufs(fin)
    print(f'{name}: {len(st2[0]) / SR:.1f} s, {i2:.1f} LUFS, peak {p2:.1f} dBFS, momentary max {momentary_max(fin):.1f}')


def wrap_dist(t, t0, L):
    return (t - t0) % L


def swell(e, a, tau):
    up = np.sin(np.pi / 2 * np.clip(e / a, 0, 1)) ** 2
    down = np.exp(-np.clip(e - a, 0, None) / tau)
    return up * down


def sea(out, tmp):
    L = 180
    n = L * SR
    t = np.arange(n) / SR
    rng = np.random.default_rng(11)
    periods = []
    while sum(periods) < L:
        periods.append(rng.uniform(8.5, 13.0))
    scale = L / sum(periods)
    times = np.cumsum([0] + [p * scale for p in periods[:-1]])
    amps = rng.uniform(0.75, 1.2, len(times))
    shape = [(30, 250, 0.9, 0.55, 3.2, 4.0, 0.9), (250, 1200, 0.3, 1.0, 2.7, 2.8, 0.8), (1200, 5000, 0.0, 0.7, 2.3, 1.7, 0.6)]
    chans = []
    for c in range(2):
        crng = np.random.default_rng(100 + c)
        ch = np.zeros(n)
        for lo, hi, slope, w, a, tau, floor in shape:
            env = np.full(n, floor)
            for k, t0 in enumerate(times):
                jit = crng.uniform(0.8, 1.2)
                env += amps[k] * crng.uniform(0.9, 1.1) * swell(wrap_dist(t, t0 + 0.35 * c, L), a * jit, tau * jit)
            env *= 10 ** (1.2 * band(n, 0.02, 0.4, crng) / 20)
            ch += w * band(n, lo, hi, crng, slope) * env
        chans.append(ch)
    master(np.array(chans), out, tmp, 'sea-2')


def train(out, tmp):
    L = 180
    n = L * SR
    rng = np.random.default_rng(23)
    dev = band(n, 0.01, 0.15, rng)
    dev = dev / np.abs(dev).max() * 0.035
    offs = [0.0, 0.085, 0.69, 0.775]
    base = [1.0, 0.8, 0.9, 0.7]
    hits = []
    for j in range(L):
        d = dev[int(j * SR)]
        for o, a in zip(offs, base):
            hits.append((j + o + d + rng.uniform(-0.006, 0.006), a * rng.uniform(0.8, 1.15)))
    chans = []
    for c in range(2):
        crng = np.random.default_rng(300 + c)
        rumble = band(n, 35, 220, crng, 0.5) * 10 ** (1.5 * band(n, 0.02, 0.3, crng) / 20)
        roar = 0.5 * band(n, 250, 1400, crng, 0.5) * 10 ** (2.0 * band(n, 0.02, 0.3, crng) / 20)
        hiss = 0.1 * band(n, 1500, 5000, crng)
        ch = rumble + roar + hiss
        tl = int(0.3 * SR)
        tt = np.arange(tl) / SR
        for ht, a in hits:
            th = band(tl, 80, 600, crng) * np.exp(-tt / 0.05)
            ck = 0.35 * band(tl, 800, 3000, crng) * np.exp(-tt / 0.006)
            put(ch, 1.4 * a * (th + ck) * (1 + 0.08 * (c * 2 - 1)), int(ht * SR))
        chans.append(ch)
    master(np.array(chans), out, tmp, 'train-2')


def load_mono(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def storm(out, tmp, rain_path):
    r = load_mono(rain_path)
    r = r / r.std()
    L = len(r) * 3
    rain = np.tile(r, 3)
    n = L
    rng = np.random.default_rng(5)
    gaps = rng.uniform(0.8, 1.2, 4)
    starts = np.cumsum(gaps / gaps.sum() * L) - gaps[0] / gaps.sum() * L + 8 * SR
    best = None
    for rg in (2.4, 1.9, 1.5, 1.2, 0.9):
        chans = []
        for c, shift in enumerate((0, 7 * SR)):
            crng = np.random.default_rng(500 + c)
            ch = np.roll(rain, shift).copy()
            rumble = np.zeros(n)
            for s in starts:
                dl = 16 * SR
                tt = np.arange(dl) / SR
                mod = 1 + 0.3 * band(dl, 0.2, 1.2, crng)
                env = np.sin(np.pi / 2 * np.clip(tt / 1.6, 0, 1)) ** 2 * np.exp(-tt / 5.0) * np.clip(mod, 0.2, None)
                low = band(dl, 40, 300, crng, 0.8)
                mid = 0.5 * band(dl, 300, 900, crng, 0.3) * np.exp(-tt / 3.0)
                put(rumble, (low + mid) * env, int(s) + c * 2 * SR)
            chans.append(ch + rg * rumble)
        st = np.array(chans)
        write_wav(Path(tmp) / 'probe.wav', st / np.abs(st).max() * 0.5)
        i, _ = lufs(Path(tmp) / 'probe.wav')
        m = momentary_max(Path(tmp) / 'probe.wav')
        print(f'storm rumble {rg}: momentary max - integrated = {m - i:.1f} LU')
        if m - i <= 3.5:
            best = st
            break
        best = st
    master(best, out, tmp, 'storm-2')


def river(out, tmp, a, b):
    def load_st(p):
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(p), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
        x = np.frombuffer(raw, dtype=np.float32).astype(np.float64).reshape(-1, 2).T
        return x / x.std()
    xa, xb = load_st(a), load_st(b)
    cf = 5 * SR
    fin = np.sin(np.linspace(0, np.pi / 2, cf)) ** 1
    fout = np.cos(np.linspace(0, np.pi / 2, cf))
    segs = [xa, xb]
    total = sum(s.shape[1] for s in segs) - 2 * cf
    out_sig = np.zeros((2, total))
    pos = 0
    for k, s in enumerate(segs):
        s = s.copy()
        s[:, :cf] *= fin
        s[:, -cf:] *= fout
        idx = (pos + np.arange(s.shape[1])) % total
        np.add.at(out_sig[0], idx, s[0])
        np.add.at(out_sig[1], idx, s[1])
        pos += s.shape[1] - cf
    master(out_sig, out, tmp, 'river-2')


if __name__ == '__main__':
    if len(sys.argv) < 3:
        sys.exit(USAGE)
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        sea(out, tmp)
        train(out, tmp)
        storm(out, tmp, sys.argv[2])
        if len(sys.argv) >= 5:
            river(out, tmp, sys.argv[3], sys.argv[4])
