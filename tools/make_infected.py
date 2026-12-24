"""Build the infected voice reels from the bundled CC0 material.

infected_1 holds the calls, breaths and contacts every breed shares. breed_1 holds
what only one breed makes, and what any of them sounds like dying.

Needs NumPy and one of:
    python tools/make_infected.py [infected] [breed]     ffmpeg with libvorbis and libmp3lame on the path
    blender -b --factory-startup --python tools/make_infected.py -- [infected] [breed]
Blender carries both codecs. Name a reel to write only that one. Run build.py afterwards.
"""
import json
import os
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np

try:
    import aud
except ImportError:
    aud = None

ROOT = Path(__file__).resolve().parents[1] / "sounds"
FF = os.environ.get("FFMPEG", "ffmpeg")
SR = 32000
RAW = ["-f", "f32le", "-ar", str(SR), "-ac", "1"]
rng = np.random.default_rng(1607)
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
WANT = [a for a in ARGS if a in ("infected", "breed")] or ["infected", "breed"]


@lru_cache(None)
def take(k):
    kind = dict(g="zgroan", p="zpain", f="flesh", s="step")[k[0]]
    path = ROOT / (kind + "_" + k[1:] + ".ogg")
    if aud is None:
        return np.frombuffer(subprocess.check_output([FF, "-loglevel", "error", "-i", path, *RAW, "-"]), "<f4")
    sound = aud.Sound.file(str(path))
    x = sound.data().astype(np.float64).mean(axis=1)
    # Band-limited resampling: keep the part of the spectrum the reel's rate can hold.
    n = round(len(x) * SR / sound.specs[0])
    full, kept = np.fft.rfft(x), np.zeros(n // 2 + 1, complex)
    m = min(len(full), len(kept))
    kept[:m] = full[:m]
    return np.fft.irfft(kept, n) * (n / len(x))


def shape(x, lo, hi):
    f = np.fft.rfftfreq(len(x), 1 / SR)
    band = 1 / np.sqrt((1 + (lo / (1 + f))**6) * (1 + (f / hi)**6))
    return np.fft.irfft(np.fft.rfft(x) * band, len(x))


def env(x, points):
    return x * np.interp(np.linspace(0, 1, len(x)), *zip(*points))


def layer(k, offset, rate, level, delay=0, lo=65, hi=6500, end=None, reverse=False, attack=.022):
    # A sampled throat can crack in pitch independently of the chest and breath.
    t = np.arange(round(length * SR)) / SR - delay
    u = np.maximum(t, 0) / max(.01, length - delay)
    x = take(k)
    if reverse:
        x = x[::-1]
    pos = (offset + t * (rate + .5 * ((end or rate) - rate) * u) + .0017 * np.sin(33*t)) * SR
    y = np.interp(pos, np.arange(len(x)), x, left=0, right=0)
    y = shape(y, lo, hi)
    return y * level * np.clip(t / attack, 0, 1)


def air(freq, hi, points):
    n = round(length * SR)
    y = shape(rng.standard_normal(n), freq, hi)
    return env(y / np.std(y), points)


def click(offset, level, rate=1, k="f3"):
    return layer(k, 0, rate, level, offset, 450, 6500, attack=.002)


reel, index = [], {}
cursor = 0


def add(name, y, attack=.012, tail=.09):
    global cursor
    t = np.arange(len(y)) / SR
    y = shape(y, 46, 10800)
    y *= np.minimum(1, t / attack) * np.minimum(1, (length - t) / tail)**1.65
    # Match the strongest 50 ms of each take, preserving transient headroom.
    crest = max(np.std(y[i:i+1600]) for i in range(0, len(y)-1599, 400))
    y = 0.93 * np.tanh(y * (.237 / crest))
    pad = np.zeros(round(.075 * SR))
    reel.extend([pad, y, pad])
    index.setdefault(name, []).append([round((cursor + len(pad)) / SR, 5), length])
    cursor += 2 * len(pad) + len(y)


# Sharp two-part intakes. Leave a real break between the wet click and the breath.
for i, length in enumerate([.56, .72, .49]):
    hiss = air(620+i*170, 3400+i*500, [(0,0),(.09,.027),(.21,.004),(.49,.026),(.8,.032),(1,0)])
    chest = layer("g7", .16+i*.3, .56, .91, .06, 120, 1500, 1.09, True)
    chest = env(chest, [(0,0),(.12,.59),(.25,.18),(.51,.99),(.72,.69),(.8,.88),(1,0)])
    chest += layer(['g2','g4','g1'][i], [.62,.52,.79][i], .53, .48, .08, 175, 930, .81, True)
    add("inhale", hiss + chest + click(.018, .33, .88+i*.18, "f5") + click(.104, .2, 1.23))

# Voiced exhalations through a damaged throat, with irregular catches in the airflow.
for i, length in enumerate([1.52, 1.23, 1.74, 1.36]):
    grain = layer("g7", .18*i, .73+i*.08, .66, 0, 180, 5500, .52)
    breath = layer(["g1","g3","g2","g4"][i], [.26,.03,.06,1.21][i], [.81,.84,.77,.71][i], 1, .04, 64, 2300, .58)
    stutter = [(0,0),(.12,.74),(.25,.3),(.31,.86),(.46,.97),(.51,.23),(.58,.9),(.86,.63),(1,.08)]
    add("rasp", env(grain+breath, stutter) + click(.11, .32, .83, "f6"), .056, .22)

# A cracked falsetto riding on a much lower throat. Strike calls start at commitment.
for i, length in enumerate([.62, .71, .53, .76]):
    top = layer(["p8","p7","g6","p2"][i], [.12,.014,.65,.03][i], [.8,.65,.78,.69][i], .76, .024, 170, 5800, .53)
    low = layer(["g3","g4","g7","g5"][i], [.12,.08,.02,.012][i], 1.06, 1.05, .007, 72, 1650, .63)
    add("snarl", top + low + click(.036,.46,.7,"f7") + layer("g7",1.4,.96,.45,.15,530,5900), .009, .125)

for i, length in enumerate([.92, 1.08, .82]):
    base = layer("g3", .44*i, 1.02, .96, 0, 85, 2400, .78)
    cry = layer(["p6","g6","g8"][i], [.19,.43,.15][i], [.89,.76,.87][i], .98, .042, 330, 4500, [.91,.59,1.08][i])
    add("shriek", base + cry + layer("g7",.24,.95,.6,.06,240,6900,1.19), .019, .19)

for i, length in enumerate([1.17, 1.42, 1.04]):
    throat = layer(["g3","g2","g1"][i], [.065,.05,.32][i], .68, 1.24, 0, 54, 1790, .49)
    rasp = layer("g7",.13+i*.57,.53,.68,.074,165,4000,.86)
    add("bellow", throat + rasp + layer("g4",1.12,.77,.8,.08,65,520,.54), .035, .21)

for i, length in enumerate([.61, .84, .58]):
    # A saliva rattle underneath irregular, accelerating dental clicks.
    wet = layer("p5",.0,.49,.29,.01,360,2650,.77) + layer('g3',.16+i*.2,.66,.66,.06,89,1210,.42)
    for j, delay in enumerate([[.02,.19,.274,.34],[.024,.133,.39,.58,.649],[.01,.07,.165,.34]][i]):
        wet += click(delay,1.25-.12*j,1.12+.07*j,"f"+str(2+(i+j)%6))
    add("rattle", wet + layer("g7",.05+i*.53,.66,.52,.034,290,3800), .008)

for i, length in enumerate([.39,.48,.34]):
    y = layer("s"+str(i+1),0,.48+i*.06,.8,.007,67,1760,attack=.002)
    y += air(230+i*75,1950,[(0,0),(.14,.029),(.26,.006),(.35,.024),(.82,.008),(1,0)])
    y += layer("s"+str(5-i),0,.55,.39,.086+i*.022,230,2350,attack=.003)
    add("scuff",y,.004,.064)

for i, length in enumerate([.23,.29,.256]):
    t = np.arange(round(length*SR))/SR
    body = np.sin(2*np.pi*(49*t+.99*(1-np.exp(-t*52)))) * .142*np.exp(-t*19)
    y = layer("s"+str(i+1),0,.67+.08*i,.97,.004,62,4000,attack=.003)
    add("tread",body+y+layer("s"+str(5-i),0,.54,.31,.046,180,2400,attack=.003),.003,.048)

# A broken, close-miked exhalation. Keep consonants, suppress musical vowels.
for i, length in enumerate([.48,.61,.53,.68]):
    gasp = layer(["p1","p8","p4","g7"][i], [.0,.08,.012,.54][i], .68, .86, .006, 105, 2450, .49, attack=.005)
    flutter = layer("g7",.39*i,.89,.73,.025,235,4900,.57)
    spit = click(.015,.55,.82,"f7") + click(.11+i*.033,.32,.88,"f6")
    shape_air = [(0,0),(.08,.037),(.21,.055),(.46,.005),(.53,.029),(.79,.021),(1,0)]
    add("choke", gasp + flutter + spit + air(1190,3800,shape_air), .005,.11)


def write(name):
    global reel, index, cursor
    print(name, sum(map(len, index.values())), "takes,", round(cursor/SR,2), "seconds",
          "" if name in WANT else "(not written)")
    if name in WANT:
        pcm = np.concatenate(reel).astype("<f4")
        for ext, args in (("ogg",["libvorbis","-q:a","4"]), ("mp3",["libmp3lame","-b:a","112k"])):
            target = str(ROOT/(name+"_1."+ext))
            if aud is None:
                subprocess.run([FF,"-loglevel","error","-y",*RAW,"-i","-","-c:a",*args,target],
                               input=pcm.tobytes(), check=True)
            else:
                # Blender's encoder takes a bitrate. 56 kbit/s is what quality 4 gives this material.
                kind = (aud.CONTAINER_OGG, aud.CODEC_VORBIS, 56000) if ext == "ogg" else (aud.CONTAINER_MP3, aud.CODEC_MP3, 112000)
                aud.Sound.buffer(pcm.reshape(-1, 1), SR).write(target, SR, aud.CHANNELS_MONO, aud.FORMAT_FLOAT32, *kind)
        (ROOT/(name+".json")).write_text(json.dumps(index, indent=2) + "\n", encoding="utf-8")
    reel, index, cursor = [], {}, 0


write("infected")

# ---------------------------------------------------------------------------
# The second reel. A new generator, so adding a take here never moves a
# breath in the first.
rng = np.random.default_rng(2903)


def noise(lo, hi):
    y = shape(rng.standard_normal(round(length * SR)), lo, hi)
    return y / np.std(y)


def bumps(starts, width, levels, skew=.6):
    # One rounded pulse per start: a bubble in a throat, a breath, a tooth.
    t = np.arange(round(length * SR)) / SR
    y = np.zeros(len(t))
    for at, level in zip(starts, levels):
        u = np.clip((t - at) / width, 0, 1)
        y += level * np.sin(np.pi * u**skew)**2
    return y


def even(x, rms=.1):
    # Sources differ in level from one second to the next. Mix by what is heard.
    return x * (rms / (np.sqrt(np.mean(x**2)) + 1e-9))


def waver(k, offset, rate, level, hz, depth, lo, hi, end=None):
    # A held note that will not hold still.
    t = np.arange(round(length * SR)) / SR
    speed = (rate + ((end or rate) - rate) * t / length) * (1 + depth * np.sin(2*np.pi*hz*t + 1.3*np.sin(2.1*t)))
    x = take(k)
    y = np.interp(offset * SR + np.cumsum(speed), np.arange(len(x)), x, left=0, right=0)
    return shape(y, lo, hi) * level


# The last of the air. The cry breaks, drops into the chest and runs out as
# breath. Pitch and brightness only fall, so it is never taken for a call.
for i, length in enumerate([.88, 1.06, .8, .97]):
    cry = layer(["p5","p7","p2","g9"][i], [.02,.01,0,.5][i], [.92,.84,.9,.86][i], .9, .008, 150,
                [4200,3600,3900,3400][i], [.5,.46,.5,.44][i], attack=.008)
    cry = env(even(cry), [(0,1),(.3,.85),(.55,.4),(.8,.1),(1,0)])
    chest = layer(["g2","g4","g1","g2"][i], [.3,.15,.5,1.2][i], .74, .8, .05, 60, 1300, .45)
    chest = env(even(chest, .09), [(0,.2),(.25,.6),(.5,1),(.8,.5),(1,0)])
    fry = layer("g7", .6+.4*i, .55, .5, .3*length, 90, [2600,2600,2600,1500][i], .34)
    fry = env(even(fry, .05), [(0,0),(.4,.2),(.65,1),(.9,.5),(1,0)])
    out = air(420+60*i, 2600, [(0,0),(.3,.006),(.55,.03),(.75,.034),(1,0)])
    add("death", cry + chest + fry + out + click(.3*length+.02*i, .3, .8, "f6"), .008, .3)

# Shot through the head there is no voice left to cry with. One wet catch,
# and what was in the lungs goes.
for i, length in enumerate([.46, .58, .52]):
    out = air(520+90*i, 3300-250*i, [(0,0),(.06,.05),(.2,.034),(.5,.014),(.8,.004),(1,0)])
    fry = env(layer("g7", [.9,.3,1.5][i], .5, .7, .04, 80, 1900, .3), [(0,0),(.1,1),(.35,.5),(.7,.16),(1,0)])
    chest = env(layer(["g4","g1","g2"][i], [.7,.2,1.1][i], .6, .5, .02, 55, 520, .4), [(0,1),(.4,.5),(1,0)])
    add("expire", out + fry + chest + click(.012, .5, .74, "f"+str(5+i)) + click(.09+.03*i, .24, .9, "f3"), .004, .2)

# A runner's lungs. Three hoarse breaths in and out, quicker than anything
# that walks could need, each out-breath catching on the voice.
for i, length in enumerate([.96, 1.1, .88]):
    beat = length / 3.15
    ins = [beat * (j + .08) + .012 * ((i + j) % 3) for j in range(3)]
    outs = [at + beat * .42 for at in ins]
    drawn = bumps(ins, beat * .36, [.8, 1, .9])
    blown = bumps(outs, beat * .5, [1, .85, .95], .5)
    # In: the same reversed throat as the single intake on the first reel. Out: the hoarse edge over a low catch.
    pull = even(layer("g7", .16+.3*i, .62, 1, 0, 150, 2400, 1.1, True), .08) + noise(900+140*i, 4200) * .022
    hoarse = even(layer("g6", .25+.5*i, 1.04+.05*i, 1, 0, 260, 4200, .9), .055)
    low = even(layer(["g5","g10","g5"][i], .1+.2*i, .9, 1, 0, 110, 1100, .8), .075)
    push = hoarse + low + noise(380+50*i, 2300) * .026
    add("pant", pull * drawn + push * blown + click(ins[0]+.01, .22, 1.1, "f5"), .012, .1)

# A spitter's throat is never empty. The voice is forced up through fluid:
# every bubble shuts it off, then pops.
for i, length in enumerate([.7, .88, .76]):
    at, starts = .012, []
    while at < length - .06:
        starts.append(at)
        at += rng.uniform(.036, .068) * (1.25 - .5 * at / length)
    levels = rng.uniform(.55, 1, len(starts))
    bubble = bumps(starts, .05, levels, .45)
    throat = even(layer(["g2","g4","g1"][i], [.2,.5,.9][i], .82, 1, 0, 70, 1500, .7), .11)
    grit = even(layer("g7", .3+.6*i, .7, 1, .02, 200, 3200, .62), .05)
    pops = noise(650, 2600) * bumps(starts, .014, levels, .3) * .045
    wet = even(layer("p5", 0, .5, 1, .01, 360, 2650, .7), .03)
    y = (throat + grit) * (.12 + .88 * bubble) + pops + wet * (.3 + .7 * bubble)
    add("gargle", env(y, [(0,.7),(.08,1),(.6,.9),(.85,.6),(1,0)]) + click(.02, .2, .8, "f3"), .006, .12)

# Teeth, no voice: what a climber does on a wall, where a breath would
# give it away. Each run quickens, stops for a moment and starts again.
for i, length in enumerate([.52, .68, .6]):
    y = air(1500, 5200, [(0,0),(.1,.005),(.5,.008),(1,0)])
    at, gap, j, starts = .012, [.062, .07, .058][i], 0, []
    while at < length - .05:
        y += layer("f"+str(2+(i+j)%6), 0, 1.22+.07*(j%5), 1.1-.04*(j%6), at, 620, 5400, attack=.001)
        starts.append(at)
        gap = max(.026, gap * .86)
        if j == [5, 7, 4][i]:
            at += .12
            gap = .055
        at += gap
        j += 1
    # The throat ticks with the jaw. Without it this is a pair of castanets.
    tick = even(layer("g7", .2+.5*i, .5, 1, 0, 140, 1700, .58), .075) * bumps(starts, .03, [1]*len(starts), .4)
    add("chitter", y + tick, .003, .06)

# A screamer between screams: a thin note held high in the head, wavering,
# with no chest under it at all.
for i, length in enumerate([1, 1.22, .9]):
    head = waver("g8", [.2,.6,1][i], [1.28,1.2,1.36][i], 1, 6.1+.5*i, .028, 330, 5200, [1.38,1.12,1.5][i])
    thin = waver("p6", [.05,.1,0][i], .7, .5, 5.3+.4*i, .02, 380, 4200, .78)
    y = env(head + thin, [(0,0),(.14,.7),(.3,1),(.48,.72),(.62,.95),(.85,.6),(1,0)])
    add("keen", y + air(2600, 7200, [(0,.004),(.2,.008),(.8,.012),(1,0)]), .05, .22)

write("breed")
