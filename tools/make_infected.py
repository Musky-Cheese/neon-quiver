"""Build the infected voice and contact reel from the bundled CC0 material.
Needs Python 3, NumPy and ffmpeg with libvorbis and libmp3lame. Run build.py afterwards.
"""
import json
import os
import subprocess
from functools import lru_cache
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1] / "sounds"
FF = os.environ.get("FFMPEG", "ffmpeg")
SR = 32000
RAW = ["-f", "f32le", "-ar", str(SR), "-ac", "1"]
rng = np.random.default_rng(1607)


@lru_cache(None)
def take(k):
    kind = dict(g="zgroan", p="zpain", f="flesh", s="step")[k[0]]
    path = ROOT / (kind + "_" + k[1:] + ".ogg")
    return np.frombuffer(subprocess.check_output([FF, "-loglevel", "error", "-i", path, *RAW, "-"]), "<f4")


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

pcm = np.concatenate(reel).astype("<f4").tobytes()
for ext, args in (("ogg",["libvorbis","-q:a","4"]), ("mp3",["libmp3lame","-b:a","112k"])):
    subprocess.run([FF,"-loglevel","error","-y",*RAW,"-i","-","-c:a",*args,str(ROOT/("infected_1."+ext))],
                   input=pcm, check=True)
(ROOT/"infected.json").write_text(json.dumps(index, indent=2) + "\n", encoding="utf-8")
print(sum(map(len, index.values())), "takes,", round(cursor/SR,2), "seconds")
