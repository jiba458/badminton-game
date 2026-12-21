"""Generate high-quality procedural WAV sound effects for 3D Badminton Simulator."""
import math
import os
import random
import shutil
import struct
import wave

SAMPLE_RATE = 44100
_BASE_DIR = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(_BASE_DIR, "audio")
PUBLIC_AUDIO_DIR = os.path.join(os.path.dirname(_BASE_DIR), "游戏本体", "public", "assets", "audio")


def save_wav(filename: str, samples: list[float]):
    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(PUBLIC_AUDIO_DIR, exist_ok=True)
    peak = max((abs(s) for s in samples), default=1.0)
    scale = 0.92 / peak if peak > 0.92 else 1.0
    data = bytearray()
    for s in samples:
        v = max(-1.0, min(1.0, s * scale))
        data.extend(struct.pack("<h", int(v * 32767)))

    path = os.path.join(OUT_DIR, filename)
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(data)

    shutil.copy2(path, os.path.join(PUBLIC_AUDIO_DIR, filename))
    print(f"Generated {filename} ({len(samples)/SAMPLE_RATE:.2f}s)")


def lowpass(samples: list[float], cutoff_hz: float) -> list[float]:
    rc = 1.0 / (2.0 * math.pi * cutoff_hz)
    dt = 1.0 / SAMPLE_RATE
    alpha = dt / (rc + dt)
    out = []
    prev = 0.0
    for x in samples:
        prev = prev + alpha * (x - prev)
        out.append(prev)
    return out


def highpass(samples: list[float], cutoff_hz: float) -> list[float]:
    rc = 1.0 / (2.0 * math.pi * cutoff_hz)
    dt = 1.0 / SAMPLE_RATE
    alpha = rc / (rc + dt)
    out = []
    prev_y = 0.0
    prev_x = 0.0
    for x in samples:
        y = alpha * (prev_y + x - prev_x)
        out.append(y)
        prev_y = y
        prev_x = x
    return out


def add_room_reverb(samples: list[float], wet: float = 0.22) -> list[float]:
    delays_ms = [17, 29, 43, 61, 89]
    decays = [0.45, 0.35, 0.25, 0.18, 0.12]
    extra = int(0.18 * SAMPLE_RATE)
    out = samples + [0.0] * extra
    for d_ms, decay in zip(delays_ms, decays):
        d = int(d_ms * SAMPLE_RATE / 1000)
        for i in range(len(samples)):
            out[i + d] += samples[i] * decay * wet
    return out


def gen_hit_smash():
    dur = 0.26
    n = int(dur * SAMPLE_RATE)
    rng = random.Random(101)
    raw = []
    for i in range(n):
        t = i / SAMPLE_RATE
        # Sharp air/string transient crack
        noise = (rng.random() * 2 - 1) * math.exp(-t * 85.0) * 1.15
        # Taut badminton string ring (pitch drops quickly under tension)
        f_string = 760.0 + 480.0 * math.exp(-t * 48.0)
        string_ping = math.sin(2 * math.pi * f_string * t) * math.exp(-t * 36.0) * 0.72
        # Harmonic overtone
        overtone = math.sin(2 * math.pi * (f_string * 2.18) * t) * math.exp(-t * 58.0) * 0.38
        # Cork body punch
        cork = math.sin(2 * math.pi * (210.0 + 90.0 * math.exp(-t * 60.0)) * t) * math.exp(-t * 42.0) * 0.65
        # Slight saturation for explosive smash punch
        val = math.tanh((noise + string_ping + overtone + cork) * 1.45)
        raw.append(val)
    return add_room_reverb(raw, wet=0.28)


def gen_hit_clear():
    dur = 0.20
    n = int(dur * SAMPLE_RATE)
    rng = random.Random(202)
    raw = []
    for i in range(n):
        t = i / SAMPLE_RATE
        noise = (rng.random() * 2 - 1) * math.exp(-t * 110.0) * 0.75
        f_string = 690.0 + 260.0 * math.exp(-t * 55.0)
        string_ping = math.sin(2 * math.pi * f_string * t) * math.exp(-t * 40.0) * 0.7
        overtone = math.sin(2 * math.pi * (f_string * 1.92) * t) * math.exp(-t * 65.0) * 0.28
        cork = math.sin(2 * math.pi * 230.0 * t) * math.exp(-t * 50.0) * 0.45
        raw.append(math.tanh((noise + string_ping + overtone + cork) * 1.15))
    return add_room_reverb(raw, wet=0.22)


def gen_hit_drop():
    dur = 0.14
    n = int(dur * SAMPLE_RATE)
    rng = random.Random(303)
    raw = []
    for i in range(n):
        t = i / SAMPLE_RATE
        noise = (rng.random() * 2 - 1) * math.exp(-t * 140.0) * 0.4
        ping = math.sin(2 * math.pi * 560.0 * t) * math.exp(-t * 55.0) * 0.55
        cork = math.sin(2 * math.pi * 290.0 * t) * math.exp(-t * 68.0) * 0.35
        raw.append((noise + ping + cork) * 0.7)
    return add_room_reverb(raw, wet=0.14)


def gen_hit_frame():
    dur = 0.16
    n = int(dur * SAMPLE_RATE)
    rng = random.Random(404)
    raw = []
    for i in range(n):
        t = i / SAMPLE_RATE
        clack = (rng.random() * 2 - 1) * math.exp(-t * 95.0) * 0.55
        wood1 = math.sin(2 * math.pi * 410.0 * t) * math.exp(-t * 52.0) * 0.5
        wood2 = math.sin(2 * math.pi * 920.0 * t) * math.exp(-t * 70.0) * 0.3
        raw.append(clack + wood1 + wood2)
    return lowpass(add_room_reverb(raw, wet=0.15), 2400.0)


def gen_net_touch():
    dur = 0.18
    n = int(dur * SAMPLE_RATE)
    rng = random.Random(505)
    raw = [(rng.random() * 2 - 1) * math.exp(-(i / SAMPLE_RATE) * 32.0) for i in range(n)]
    filtered = lowpass(highpass(raw, 280.0), 1400.0)
    for i in range(n):
        t = i / SAMPLE_RATE
        filtered[i] += math.sin(2 * math.pi * 135.0 * t) * math.exp(-t * 35.0) * 0.25
    return filtered


def gen_floor_bounce():
    dur = 0.12
    n = int(dur * SAMPLE_RATE)
    rng = random.Random(606)
    raw = []
    for i in range(n):
        t = i / SAMPLE_RATE
        thump = math.sin(2 * math.pi * (160.0 * math.exp(-t * 15.0) + 70.0) * t) * math.exp(-t * 48.0) * 0.75
        tap = (rng.random() * 2 - 1) * math.exp(-t * 130.0) * 0.35
        raw.append(thump + tap)
    return lowpass(raw, 1800.0)


def gen_shoe_squeak():
    dur = 0.17
    n = int(dur * SAMPLE_RATE)
    raw = []
    phase = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        env = math.sin(math.pi * (t / dur)) ** 1.6
        freq = 2750.0 + 750.0 * math.sin(t * 24.0) - 450.0 * (t / dur)
        phase += 2 * math.pi * freq / SAMPLE_RATE
        s = (math.sin(phase) * 0.7 + math.sin(phase * 2.02) * 0.2) * env * 0.45
        raw.append(s)
    return add_room_reverb(raw, wet=0.18)


def gen_whistle():
    dur = 0.34
    n = int(dur * SAMPLE_RATE)
    raw = []
    phase = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        attack = min(1.0, t / 0.025)
        release = min(1.0, max(0.0, (dur - t) / 0.06))
        trill = 0.85 + 0.15 * math.sin(2 * math.pi * 34.0 * t)
        freq = 2850.0 + 85.0 * math.sin(2 * math.pi * 34.0 * t)
        phase += 2 * math.pi * freq / SAMPLE_RATE
        raw.append(math.sin(phase) * attack * release * trill * 0.65)
    return add_room_reverb(raw, wet=0.25)


def gen_applause():
    dur = 1.15
    n = int(dur * SAMPLE_RATE)
    rng = random.Random(909)
    buf = [0.0] * n
    # Layer 45 randomized claps with crowd wash
    for _ in range(55):
        start = int(rng.uniform(0.0, 0.72) * SAMPLE_RATE)
        clap_len = int(0.035 * SAMPLE_RATE)
        amp = rng.uniform(0.12, 0.32)
        for j in range(clap_len):
            if start + j < n:
                t = j / SAMPLE_RATE
                buf[start + j] += (rng.random() * 2 - 1) * math.exp(-t * 95.0) * amp
    # Smooth crowd swell envelope
    for i in range(n):
        t = i / SAMPLE_RATE
        env = min(1.0, t / 0.18) * min(1.0, max(0.0, (dur - t) / 0.42))
        buf[i] = (buf[i] + (rng.random() * 2 - 1) * 0.06) * env
    return lowpass(highpass(buf, 420.0), 4200.0)


if __name__ == "__main__":
    save_wav("hit_smash.wav", gen_hit_smash())
    save_wav("hit_clear.wav", gen_hit_clear())
    save_wav("hit_drop.wav", gen_hit_drop())
    save_wav("hit_frame.wav", gen_hit_frame())
    save_wav("net_touch.wav", gen_net_touch())
    save_wav("floor_bounce.wav", gen_floor_bounce())
    save_wav("shoe_squeak.wav", gen_shoe_squeak())
    save_wav("whistle.wav", gen_whistle())
    save_wav("applause.wav", gen_applause())
    print("All badminton audio assets generated!")
