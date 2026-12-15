# Oyundaki bütün sesler burada sentezlenir (hazır ses dosyası kullanılmaz).
# Yeniden üretmek için: python3 scripts/sounds.py
import math, os, random, struct, subprocess, wave

RATE = 22050
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'sounds')
random.seed(7)

def silence(sec):
    return [0.0] * int(sec * RATE)

def tone(freq, sec, vol=0.5, decay=4.0, attack=0.005, to=None, partials=((1, 1.0),)):
    """Çan/zil benzeri, üstel sönümlenen ses. `to` verilirse perde kayar."""
    out, phase = [], 0.0
    n = int(sec * RATE)
    for i in range(n):
        t = i / RATE
        f = freq if to is None else freq + (to - freq) * i / n
        phase += 2 * math.pi * f / RATE
        env = min(1.0, t / attack) * math.exp(-decay * t) * min(1.0, (n - i) / 200)
        out.append(vol * env * sum(a * math.sin(phase * m) for m, a in partials) / sum(a for _, a in partials))
    return out

def noise(sec, vol=0.5, decay=8.0, smooth=0.5, attack=0.002):
    """Süzülmüş gürültü: smooth büyüdükçe ses boğuklaşır."""
    out, low = [], 0.0
    n = int(sec * RATE)
    for i in range(n):
        t = i / RATE
        low += (random.uniform(-1, 1) - low) * (1 - smooth)
        out.append(vol * min(1.0, t / attack) * math.exp(-decay * t) * min(1.0, (n - i) / 200) * low)
    return out

def mix(*layers):
    """(başlangıç saniyesi, örnekler) çiftlerini üst üste bindirir."""
    size = max(int(at * RATE) + len(s) for at, s in layers)
    out = [0.0] * size
    for at, s in layers:
        start = int(at * RATE)
        for i, v in enumerate(s):
            out[start + i] += v
    return out

def save(name, samples, peak):
    top = max(abs(v) for v in samples) or 1.0
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(RATE)
        f.writeframes(b''.join(struct.pack('<h', int(v / top * peak * 32767)) for v in samples))

BELL = ((1, 1.0), (2.01, 0.45), (2.98, 0.2), (4.2, 0.1))
SOFT = ((1, 1.0), (2, 0.2))

SOUNDS = {
    # Tahta üstünde yumuşak bir tık
    'tap': (mix((0, tone(740, 0.09, decay=45, attack=0.001, partials=((1, 1.0), (3.9, 0.28)))), (0, noise(0.012, 0.25, 320, 0.6))), 0.3),
    # Seçim: iki kısa cam notası
    'select': (mix((0, tone(659.3, 0.16, decay=22, partials=SOFT)), (0.07, tone(987.8, 0.3, decay=12, partials=BELL))), 0.34),
    # Gece: derin çan ve rüzgâr
    'night': (mix((0, tone(146.8, 2.2, 0.7, 1.6, partials=BELL)), (0.55, tone(110, 1.9, 0.6, 1.7, partials=BELL)),
                  (0, noise(2.4, 0.35, 1.0, 0.97, attack=0.6))), 0.6),
    # Sabah: yükselen üç nota
    'morning': (mix(*[(i * 0.16, tone(f, 0.9, 0.5, 4.5, partials=BELL)) for i, f in enumerate((523.3, 659.3, 784.0))]), 0.55),
    'vote': (mix((0, tone(180, 0.25, 0.8, 18, to=90)), (0.14, tone(170, 0.3, 0.8, 16, to=85)), (0, noise(0.05, 0.6, 60, 0.6))), 0.65),
    'death': (mix((0, tone(220, 1.1, 0.7, 2.8, to=65, partials=SOFT)), (0.05, noise(0.35, 0.8, 12, 0.9))), 0.7),
    'stab': (mix((0, noise(0.18, 0.9, 16, 0.05, attack=0.05)), (0.12, tone(150, 0.25, 0.9, 16, to=60))), 0.65),
    'heal': (mix(*[(i * 0.09, tone(f, 0.6, 0.4, 5.5, partials=SOFT)) for i, f in enumerate((587.3, 740, 880, 1174.7, 1480))]), 0.5),
    'shield': (mix((0, tone(880, 0.8, 0.5, 6, partials=((1, 1.0), (1.48, 0.7), (2.66, 0.5)))), (0, noise(0.06, 0.6, 50, 0.1))), 0.55),
    # Tahta kapak: ağır bir çarpma ve gıcırtı
    'trap': (mix((0, noise(0.12, 1.0, 26, 0.8)), (0, tone(118, 0.35, 1.0, 14, to=55)), (0.03, noise(0.05, 0.5, 60, 0.35)),
                 (0.16, tone(205, 0.6, 0.22, 4.5, attack=0.08, to=150, partials=((1, 1.0), (1.51, 0.7), (2.27, 0.45))))), 0.75),
    # İdamdan önce hızlanıp yükselen davul
    'drum': (mix(*[(t, mix((0, tone(92, 0.22, v, 18, attack=0.002, to=62)), (0, noise(0.04, v * 0.35, 80, 0.9))))
                   for t, v in [(2.2 * (1 - (1 - i / 17) ** 1.7), 0.35 + 0.65 * i / 17) for i in range(18)]]), 0.62),
    # Ağır, uzun çan
    'toll': (mix((0, tone(196, 2.8, 0.9, 1.5, partials=BELL)), (0.02, tone(98, 2.8, 0.6, 1.3, partials=SOFT))), 0.6),
    'boom': (mix((0, noise(1.4, 1.0, 3.2, 0.93)), (0, tone(90, 1.0, 1.0, 4, to=30)), (0, noise(0.15, 0.8, 25, 0.3))), 0.9),
    'shot': (mix((0, noise(0.12, 1.0, 30, 0.1)), (0, tone(200, 0.2, 0.8, 20, to=60)), (0.1, noise(0.5, 0.25, 7, 0.85))), 0.8),
    'win': (mix(*[(i * 0.14, tone(f, 0.5 if i < 3 else 1.3, 0.5, 3.5 if i < 3 else 2.2, partials=BELL))
                  for i, f in enumerate((392, 523.3, 659.3, 784))]), 0.6),
    'lose': (mix(*[(i * 0.28, tone(f, 0.9, 0.55, 2.6, partials=SOFT)) for i, f in enumerate((392, 349.2, 311.1, 261.6))]), 0.55),
    # Yarasa sürüsü: hızlanıp çoğalan kanat çırpışları ve ince çığlıklar
    'wings': (mix(*[(1.2 * (i / 26) ** 0.8, noise(0.05, 0.25 + 0.6 * i / 26, 55, 0.55)) for i in range(26)],
                  *[(t, tone(2900, 0.09, 0.22, 30, to=3900)) for t in (0.2, 0.55, 0.7, 1.0)],
                  (0, tone(70, 1.4, 0.5, 1.4, attack=0.5, partials=SOFT))), 0.6),
    # Isırık: keskin bir hamle, ardından iki kalp atışı
    'bite': (mix((0, noise(0.22, 0.9, 14, 0.15, attack=0.08)), (0.2, noise(0.06, 1.0, 55, 0.6)), (0.2, tone(320, 0.3, 0.7, 14, to=70)),
                 *[(t, tone(58, 0.2, 1.0, 20, attack=0.004)) for t in (0.55, 0.8)]), 0.8),
}

# ---- Döngüler: baştan sona kesintisiz tekrar eder ----

def looped(sec, events):
    """Süreyi aşan kuyruklar başa sarılır; döngü dikişsiz olur."""
    size = int(sec * RATE)
    out = [0.0] * size
    for at, samples in events:
        start = int(at * RATE)
        for i, v in enumerate(samples):
            out[(start + i) % size] += v
    return out

def wind(sec, vol):
    """Yavaşça kabarıp inen rüzgâr; iki ucu aynı seviyede."""
    low, out = 0.0, []
    n = int(sec * RATE)
    for i in range(n):
        low += (random.uniform(-1, 1) - low) * 0.025
        out.append(vol * low * (0.7 + 0.3 * math.sin(2 * math.pi * 2 * i / n)))
    return out

def note(semi, base=220.0):
    return base * 2 ** (semi / 12)

# Müzik parçaları dakikalar sürer ve ortam sesiyle farklı boydadır: ikisi birlikte aynı yere çok geç döner.
# Hepsi La minörde; bölümler sırayla değişir, ezgiler her bölümde yeniden kurulur.
MUSIC_BOX = ((1, 1.0), (3, 0.12))
CELLO = ((1, 1.0), (2, 0.5), (3, 0.28), (4, 0.12))
CHOIR = ((1, 1.0), (1.004, 0.9), (2, 0.25), (3.01, 0.08))
AM, F, C, E, DM, G, BDIM = (0, 3, 7), (-4, 0, 3), (-9, -5, -2), (-5, -1, 2), (-7, -4, 0), (-2, 2, 5), (2, 5, 8)
SCALE = (0, 2, 3, 5, 7, 8, 11, 12, 14, 15)

def swell(semi, sec, vol, partials, base=220.0):
    """Yavaşça doğup sönen uzun nota."""
    return tone(note(semi, base), sec, vol, 0.35, attack=sec * 0.35, partials=partials)

def arp(chord, beat, vol, order, high=False):
    return [(i * beat, tone(note(chord[step] + (12 if high and i % 4 == 2 else 0), 440), 1.5, vol, 3.0, partials=MUSIC_BOX))
            for i, step in enumerate(order)]

def melody(rng, chord, beats, beat, vol):
    """Akorun üzerinde seyrek, ağır bir ezgi; güçlü vuruşta akor sesi, aralarda komşu nota."""
    out, t, last = [], 0, chord[0]
    while t < beats:
        length = rng.choice((2, 2, 3, 4))
        near = [x for x in SCALE if 0 < abs(x - last) <= 4]
        last = rng.choice(chord) if t % 4 == 0 else rng.choice(near or list(chord))
        if rng.random() < 0.78:
            out.append((t * beat, tone(note(last, 440), length * beat * 1.8, vol, 1.9, attack=0.03, partials=BELL)))
        t += length
    return out

def bar_of(style, chord, rng, beat, beats=8):
    """Bir ölçü: `style` o bölümde hangi sazların çaldığını söyler."""
    length = beats * beat
    out = [(0, swell(chord[0] - 12, length * 1.25, 0.3 if 'low' in style else 0.18, CELLO if 'low' in style else SOFT))]
    if 'pad' in style:
        out += [(0, swell(x, length * 1.2, 0.09, CHOIR)) for x in chord]
    if 'box' in style:
        order = rng.choice(((0, 1, 2, 1, 0, 2, 1, 2), (0, 2, 1, 2, 0, 1, 2, 1), (2, 1, 0, 1, 2, 1, 0, 1)))
        out += arp(chord, beat, 0.17, order, high=rng.random() < 0.5)
    if 'melody' in style:
        out += melody(rng, chord, beats, beat, 0.15)
    if 'heart' in style:
        for k in range(0, beats, 4):
            out += [(k * beat, tone(55, 0.35, 0.5, 11, attack=0.01)), (k * beat + 0.33, tone(50, 0.4, 0.36, 10, attack=0.01))]
    if 'toll' in style and rng.random() < 0.6:
        out.append((rng.choice((2, 4, 6)) * beat, tone(note(chord[0], 110), 3.5, 0.16, 1.1, partials=BELL)))
    if 'high' in style:
        out.append((rng.choice((1, 3, 5)) * beat, swell(rng.choice(chord) + 24, 2.6, 0.035, ((1, 1.0), (1.008, 1.0)))))
    return out

def score(seed, beat, sections):
    """sections: [(sazlar, [akorlar])]. Sondan taşan sesler başa sarılır, döngü dikişsizdir."""
    rng = random.Random(seed)
    events, at = [], 0.0
    for style, chords in sections:
        for chord in chords:
            events += [(at + t, samples) for t, samples in bar_of(style, chord, rng, beat)]
            at += 8 * beat
    return looped(at, events)

def menu_music():
    # Bilinen müzik kutusu açılışı, sonra koro, çello ve ezgiyle çeşitlenir (~2 dk).
    return score(11, 0.5, [
        ('box', [AM, F, C, E]), ('box melody', [AM, F, DM, E]), ('pad melody low', [F, G, AM, AM]),
        ('box pad', [DM, AM, E, AM]), ('melody toll low', [AM, BDIM, E, E]), ('box high', [F, C, DM, E]),
        ('pad box melody', [AM, F, C, E]), ('low toll high', [AM, DM]),
    ])

def day_music():
    # Gündüz: açık ve ağır, altında tedirginlik (~2 dk).
    return score(23, 0.55, [
        ('pad', [AM, F]), ('melody', [C, G, AM, E]), ('box', [DM, AM, F, E]), ('pad melody', [F, C, DM, AM]),
        ('low melody', [AM, BDIM, E, AM]), ('high pad', [F, E]), ('box melody', [C, G, F, E]), ('pad toll', [DM, E, AM, AM]),
    ])

def night_music():
    # Gece: çello, kalp atışı, uzak çan; ezgi seyrek (~2,5 dk).
    return score(37, 0.62, [
        ('low', [AM, AM]), ('low high', [F, E]), ('low melody toll', [AM, DM, BDIM, E]), ('low heart', [AM, AM, F, E]),
        ('pad high', [DM, BDIM]), ('low melody', [F, DM, E, E]), ('low heart toll high', [AM, BDIM, AM, E]),
        ('pad low melody', [AM, F, DM, E]), ('low', [AM, AM]),
    ])

def night_air():
    rng = random.Random(5)
    events = [(0, wind(47, 0.8))]
    at = 1.0
    while at < 46:  # cırcır böcekleri: öbek öbek, arada susar
        for k in range(rng.randint(3, 9)):
            pitch = rng.choice((3900, 4300))
            events += [(at + k * 0.5 + j * 0.055, tone(pitch, 0.035, 0.035, 20, attack=0.006)) for j in range(3)]
        at += rng.uniform(3.5, 8.0)
    for at in (7.3, 29.6):  # baykuş
        events.append((at, tone(390, 0.35, 0.18, 3, attack=0.08, to=370, partials=SOFT)))
        events.append((at + 0.5, tone(330, 0.8, 0.2, 2.2, attack=0.1, to=300, partials=SOFT)))
    return looped(47, events)

def day_air():
    events = [(0, wind(53, 0.6))]
    # Kuşlar seyrek ve kısık: dakikada birkaç kez.
    for at, base in ((6.2, 2600), (23.7, 3200), (41.1, 2300)):
        for j in range(2):
            events.append((at + j * 0.13, tone(base, 0.08, 0.05, 14, attack=0.015, to=base * (1.2 if j else 0.88))))
    return looped(53, events)

LOOPS = {
    'music': (menu_music(), 0.45), 'music_day': (day_music(), 0.4), 'music_night': (night_music(), 0.42),
    'ambient_night': (night_air(), 0.3), 'ambient_day': (day_air(), 0.2),
}

os.makedirs(OUT, exist_ok=True)
for name, (samples, peak) in SOUNDS.items():
    save(name, samples, peak)
for name, (samples, peak) in LOOPS.items():
    save(name, samples, peak)
    # Uzun döngüler yer kaplamasın diye AAC olarak saklanır (ffmpeg gerekir).
    wav = os.path.join(OUT, name + '.wav')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-c:a', 'aac', '-b:a', '96k', os.path.join(OUT, name + '.m4a')], check=True)
    os.remove(wav)
print(len(SOUNDS), 'ses ve', len(LOOPS), 'döngü üretildi')
