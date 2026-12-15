# Oyundaki bütün sesler burada sentezlenir (hazır ses dosyası kullanılmaz).
# Yeniden üretmek için: python3 scripts/sounds.py
import math, os, random, struct, wave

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

def music():
    events = []
    beat = 0.5
    # La minör: Am - F - C - E, müzik kutusu gibi kırık akorlar
    for bar, chord in enumerate([(0, 3, 7), (-4, 0, 3), (-9, -5, -2), (-5, -1, 2)]):
        at = bar * 8 * beat
        events.append((at, tone(note(chord[0] - 12), 3.9, 0.35, 0.7, attack=0.4, partials=SOFT)))
        for i, step in enumerate((0, 1, 2, 1, 0, 2, 1, 2)):
            events.append((at + i * beat, tone(note(chord[step] + (12 if i % 4 == 2 else 0), 440), 1.4, 0.22, 3.2, partials=((1, 1.0), (3, 0.12)))))
    return looped(32 * beat, events)

def night_air():
    events = [(0, wind(12, 0.9))]
    for k in range(24):  # cırcır böcekleri
        at = k * 0.5 + (0.07 if k % 3 == 0 else 0)
        for j in range(3):
            events.append((at + j * 0.055, tone(4300 if k % 5 else 3900, 0.035, 0.05, 20, attack=0.006)))
    for at in (2.3, 8.1):  # baykuş
        events.append((at, tone(390, 0.35, 0.22, 3, attack=0.08, to=370, partials=SOFT)))
        events.append((at + 0.5, tone(330, 0.8, 0.26, 2.2, attack=0.1, to=300, partials=SOFT)))
    return looped(12, events)

def day_air():
    events = [(0, wind(12, 0.5))]
    for at, base in ((0.8, 2600), (2.9, 3300), (3.3, 3300), (5.4, 2200), (7.9, 2900), (9.6, 3500), (10.0, 3100)):
        for j in range(3):  # kuş cıvıltısı
            events.append((at + j * 0.11, tone(base, 0.08, 0.14, 14, attack=0.01, to=base * (1.25 if j % 2 else 0.85))))
    return looped(12, events)

SOUNDS.update({'music': (music(), 0.45), 'ambient_night': (night_air(), 0.4), 'ambient_day': (day_air(), 0.35)})

os.makedirs(OUT, exist_ok=True)
for name, (samples, peak) in SOUNDS.items():
    save(name, samples, peak)
print(len(SOUNDS), 'ses üretildi')
