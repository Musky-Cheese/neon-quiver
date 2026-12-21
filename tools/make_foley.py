"""Render the mono archery and material reel from the shipped CC0 recordings.
Run with Python 3, NumPy and ffmpeg (or set FFMPEG). Not part of build.py.
All timing in seconds. See sounds/CREDITS.md for sources.
"""
import json
import os
from functools import lru_cache
from pathlib import Path
import subprocess

import numpy as np

SOUNDS = Path(__file__).resolve().parents[1] / 'sounds'
RATE = 44100
FFMPEG = os.environ.get('FFMPEG', 'ffmpeg')
rng = np.random.default_rng(7637026)
between = rng.uniform
pi2 = np.pi * 2


def frames(t):
    return round(RATE * t)


def time(d):
    return np.arange(frames(d)) / RATE


def fade(a, attack=.0004, tail=.007):
    b = a.copy()
    n = min(len(a), frames(attack))
    b[:n] *= np.linspace(0, 1, n)
    n = min(len(a), frames(tail))
    if n:
        b[-n:] *= np.linspace(1, 0, n)
    return b


def unit(a):
    return a / max(1e-7, np.max(abs(a)))


def band(a, low, high, order=3):
    # Zero phase. Pad the ends to keep the initial crack out of the tail.
    n = len(a) + 2 * frames(.09)
    f = np.fft.rfftfreq(n, 1/RATE)
    spectrum = np.fft.rfft(a, n=n)
    spectrum /= np.sqrt((1+(low/np.maximum(1, f))**(2*order)) *
                        (1+(f/high)**(2*order)))
    return np.fft.irfft(spectrum, n=n)[:len(a)]


@lru_cache(None)
def recording(group, number):
    path = SOUNDS / f'{group}_{number}.ogg'
    data = subprocess.check_output([FFMPEG, '-v', 'error', '-i', str(path),
        '-ar', str(RATE), '-ac', '1', '-f', 'f32le', '-'])
    return np.frombuffer(data, '<f4').astype('f8')


def cut(group, number, a=0., b=None, speed=1., low=41, high=15700):
    clip = recording(group, number)[frames(a):None if b is None else frames(b)]
    clip = band(clip, low, min(high, 18500/max(1, speed)))
    x = np.arange(len(clip))
    return unit(fade(np.interp(np.arange(0, len(x), speed), x, clip)))


def add(dst, at, src, level):
    i = frames(at)
    n = min(len(src), len(dst)-i)
    if n > 0:
        dst[i:i+n] += level * src[:n]


def scrape(d, low, high, up=.0004, decay=None):
    t = time(d)
    a = band(rng.normal(size=t.size), low, high)
    return unit(fade(a * np.exp(-t/(decay or d*.21)), up, d*.1))


def modes(d, freqs, decay, drift=0., spread=.013, attack=.00075):
    # Damped vibration of several linked parts. The optional drift under
    # changing load settles rapidly while the partials ring independently.
    t = time(d)
    a = np.zeros_like(t)
    u = t + drift*.021*(1-np.exp(-t/.021))
    for i, f in enumerate(freqs):
        life = decay*between(.77, 1.28)/(1+i*.115)
        phase = pi2*f*between(1-spread, 1+spread)*u + between(-1, 1)
        a += np.cos(phase)*np.exp(-t/life)*between(.73, 1.17)/(1+i*.25)
    return unit(fade(a, attack))


def tap(freq, life=.016):
    d = life*6.5
    f = np.array([1, 1.38, 2.63, 3.74, 5.18, 6.15, 8.4])*freq
    return modes(d, f[f<17000], life)


def snap(n):
    # The flight gap separates the string from a second, distant target
    # strike at 250-261 ms. Never play that impact as part of a release.
    return cut('thunk', 10+n, .004, .211, (.92, .97, 1.015)[n])


def target(n, speed):
    return cut('thunk', 10+n, (.252, .254, .245)[n], speed=speed)


def shot(n, field=False):
    a = np.zeros(frames(.39 if field else .34))
    add(a, 0, snap(n), .8 if field else .997)
    add(a, .001, cut('thunk', (7, 6, 2)[n], 0, .079, 1.17 if field else .88), .19)
    # Small departure between the snap of the serving, the returning limbs,
    # and the last vibration at the grip. Field bow has no cam assembly.
    f = 214 if field else 292
    partials = np.array([1, 2.013, 3.038, 4.095, 5.19, 6.37, 8.79])*f
    add(a, .005, modes(.37, partials, .099 if field else .069, .16, .003, .002),
        .49 if field else .387)
    add(a, .011, modes(.26, [91, 139, 173, 277, 492], .053, .59, attack=.0035),
        .153 if field else .24)
    add(a, .007, cut('thunk', 9, .077, .16, .517, 610, 11110), .23)
    add(a, .018, scrape(.189, 829, 4270, .035), .145)
    if not field:
        add(a, .014, target(n, 1.34), .155)
        add(a, .038, tap(1460, .009), .079)
        add(a, .017, modes(.28, [59, 84, 126, 279], .058, .75, attack=.006), .274)
    return a


def draw(n, field=False):
    d = .76 if field else 1.
    a = np.zeros(frames(d))
    add(a, 0, cut('thunk', 1+n, speed=1.55, low=690, high=6331), .23)
    add(a, .019, scrape(.121, 820, 4140, .014), .24)
    # Friction changes with speed and load. Two patches of leather rub,
    # distinct from the creak of bending limbs and the compound's let-off.
    for start, dur, level in [(.013, .6, .364), (.43, .55, .279)]:
        t = time(d*dur)
        env = np.sin(np.pi*t/(d*dur))**1.6
        env *= 1+.37*np.interp(t, np.arange(0, d, .013), between(-1, 1, len(np.arange(0, d, .013))))
        rub = band(rng.normal(size=len(t)), 320, 1790)
        air = band(rng.normal(size=len(t)), 2320, 8100)
        add(a, d*start, unit(env*(rub+.101*air)), level)
    # Sympathetic vibration detunes as the string rises under tension.
    t = time(d)
    u = t/d
    f = (147 if field else 171)*(1.+.38*u+.047*np.sin(u*17))
    phase = np.cumsum(pi2*f/RATE)
    bend = np.sin(phase)+.18*np.sin(2.026*phase)+.41*np.sin(3.041*phase)
    grains = np.interp(t, t[::866], between(0, 1, len(t[::866])))**2
    a += bend * (.021+.053*u) * grains * np.minimum(1, 4.7*u)
    u = .056
    while u < .952:
        speed = 1.18-.51*u
        env = np.sin(u*np.pi)**.61*(1 if field or u<.75 else .41)
        # Irregular stick-slip at the limb pockets. Grouped and non-periodic.
        level = between(.11, .312)*env
        f = (267 if field else 336)*(1+.53*u)*between(.98, 1.04)
        for j in range(rng.integers(1, 5)):
            add(a, d*u, tap(f, between(.002, .007)), level)
            add(a, d*u, scrape(.027, 1720, 5900), level*.35)
            u += between(.0018, .013)*speed
        u += between(.002, .057)
    if not field:
        for u in [.184, .683, .706, .828]:
            add(a, d*u, tap(between(620, 720), .011), .181)
            add(a, d*u, cut('thunk', 4, .005, .024, 1.48, 2300, 9723), .132)
    return fade(a, .003, .045)


def unload(n):
    d = .287
    a = np.zeros(frames(d))
    add(a, 0, draw(n)[frames(.12):frames(.68)][::-2], .91)
    add(a, .023, scrape(.235, 612, 3712, .067, .063), .39)
    add(a, .223, tap(317, .009), .17)
    return a


def handle(n, cue):
    a = np.zeros(frames(.191))
    if cue == 'quiver':
        add(a, 0, scrape(.176, 670, 2120, .041), .43)
        add(a, .017, cut('thunk', 9, .043+n*.01, .157, .71, 1631, 11700), .31)
        for u in [.007, .053, .082, .113]:
            add(a, u+between(0,.009), tap(between(811,1170), .013), between(.13,.23))
    elif cue == 'slide':
        add(a, 0, scrape(.102, 770, 4253, .009), .45)
        add(a, .005, scrape(.095, 3610, 11871, .029), .29)
        add(a, .061, tap(1342, .013), .29)
    else:
        lock = cue == 'anchor'
        add(a, .001, target(n, 1.51 if lock else 2.64), .39 if lock else .218)
        add(a, 0, scrape(.03, 3708, 13148), .31)
        add(a, .003, tap(472 if lock else 1189, .009), .26)
        add(a, .014+between(0,.004), cut('thunk', 4, .006, .04, 1.91, 1310), .53)
        add(a, .018, tap(1611, .007), .22)
        add(a, .017, modes(.138, [197, 401, 615, 1083], .026), .15)
    return a



def body(n, cloth=False):
    a = np.zeros(frames(.261))
    add(a, .001, cut('thunk', (6, 8, 2)[n], speed=.82, high=1290), .516)
    add(a, .002, cut('flesh', (2, 6, 9)[n], speed=.89, low=67, high=3700), .86)
    add(a, .004, modes(.23, [68, 101, 154, 213, 397], .039, .69, attack=.006), .438)
    if cloth:
        # A pair of ripping transients over the soft thud.
        add(a, 0, cut('thunk', 9, .156, .243, 1.29, 1836), .67)
        for i in range(14):
            u = between(.003, .069)
            add(a, u, scrape(.014, 1112, between(4970,14281)), .39*(1-u/.087))
        add(a, .022, scrape(.126, 1175, 5920, .017), .289)
    else:
        add(a, .003, cut('flesh', 1, .014, .187, .85, 127, 4629), .386)
        add(a, .019, cut('flesh', 10, .087, .237, .91, 628, 4851), .163)
    return a


def head(n):
    a = np.zeros(frames(.333))
    add(a, 0, body(n), .96)
    add(a, .003, cut('flesh', (3, 5, 7)[n], speed=1.24), .47)
    add(a, .002, target(n, (1.28,.894,1.443)[n]), (.475,.38,.534)[n])
    add(a, .007, cut('flesh', 10, (.128,.086,.168)[n], (.312,.203,.295)[n], (.95,1.267,.87)[n], 581, 10184), (.415,.24,.31)[n])
    add(a, .023, cut('flesh', 1, .035, .38, (1.16,.906,1.07)[n], 461), (.291,.173,.111)[n])
    return a


def plate(n):
    a = np.zeros(frames(.216))
    add(a, 0, target(n, 1.44), .51)
    add(a, .002, modes(.208, [342, 548, 801, 1213, 1952, 3361], .032, .032), .8)
    add(a, .001, tap(1998, .023), .58)
    add(a, .002, cut('thunk', 4, .006, .13, 1.34, 1780), .61)
    add(a, .009, cut('flesh', (6, 9, 2)[n], high=331), .365)
    add(a, .034, scrape(.079, 740, 5110), .162)
    return a


def buckle(n):
    a = np.zeros(frames(.41))
    add(a, .004, cut('thunk', 4, .005, .145, 1.127), .58)
    add(a, .014, scrape(.183, 1994, 10230, .015), .41)
    add(a, .024, cut('thunk', 9, .152, .329, .79, 482), .37)
    for k, u in enumerate([.022, .053, .107, .138, .186]):
        u += between(-.012,.012)
        add(a, u, tap(between(773,1507), between(.004,.016)), .56-.07*k)
        add(a, u+.003, target(n, between(1.48, 3.14)), .39-.044*k)
        add(a, u+.004, scrape(.061, 3319, 9724), .291-.036*k)
    # The filters leave the seal, then loose fittings slap the shell.
    add(a, .076, modes(.29, [631, 915, 1482, 2171, 3471, 4824], .069, .023), .47)
    add(a, .113, scrape(.284, 315, 1316, .073, .069), .226)
    return a


def helmet(n):
    a = np.zeros(frames(.328))
    add(a, 0, modes(.313, [332, 484, 893, 1276, 1396, 1615, 2571], .063, .016), .62)
    add(a, .001, cut('thunk', 1+n, speed=.692, high=2301), .39)
    add(a, .002, target(n, .752), .71)
    add(a, .009, tap(1384,.027), .34)
    add(a, .021, tap(2014,.014), .17)
    add(a, .004, scrape(.081, 2360, 9344), .3)
    return a


def steel(n):
    a = np.zeros(frames(.351))
    add(a, 0, target(n, 1.436), .592)
    add(a, .001, scrape(.057, 1927, 12860), .71)
    add(a, .003, modes(.318, [362, 521, 913, 1036, 1429], .048), .438)
    add(a, .002, modes(.347, [1734, 2519, 3165, 4823, 6528, 8510, 9231], .066), .639)
    add(a, .006, cut('thunk', 4, .003, .12, .836, 1130), .472)
    add(a, .009, tap(762, .014), .183)
    return a


def wood(n):
    a = np.zeros(frames(.287))
    add(a, 0, target(n, .79), .792)
    add(a, 0, cut('thunk', (1, 2, 5)[n], 0, .185, .88, high=3712), .736)
    add(a, .006, modes(.247, [143, 201, 337], .031, .289), .293)
    add(a, .019, scrape(.083, 900, 4219), .148)
    add(a, .013, tap(384, .021), .142)
    return a


def stone(n):
    a = np.zeros(frames(.21))
    add(a, .001, cut('thunk', (8, 2, 6)[n], high=1652), .84)
    add(a, .002, modes(.148, [113, 179, 237, 361], .018, .346), .41)
    add(a, .004, target(n, .666), .34)
    add(a, .002, scrape(.062, 711, 3502), .247)
    for j in range(8):
        add(a, between(.015, .151), tap(between(781,1471), .003), between(.021, .089))
    return a


def shard(f):
    # Irregular pieces with widely separated inharmonic modes.
    duration = between(.014,.044)
    partials = f*np.array([1., between(1.3,2.2), between(2.3,3.1), between(3.6,4.1)])
    a = modes(6*duration, partials[partials<17500], duration)
    add(a, 0, scrape(.023, 3168, 14515), .53)
    return a


def glass(n):
    a = np.zeros(frames(.374))
    add(a, 0, target(n, 1.513), .391)
    add(a, 0, scrape(.069, 1021, 12571), .493)
    add(a, .002, modes(.281, [481, 747, 1376, 2191], .042), .321)
    add(a, .004, modes(.351, [2341, 3531, 4120, 5113, 7147], .09), .463)
    for j in range(19):
        u = between(.003, .14)
        add(a, u, shard(between(1647, 7363)), between(.067,.237)*(1-u/.239))
    return a


def shatter(n):
    a = np.zeros(frames(.963))
    add(a, 0, glass(n), 1.)
    add(a, .003, cut('thunk', 9, .156, .453, .762, 607), .59)
    add(a, .009, scrape(.31, 1391, 11344, .022), .616)
    add(a, .012, scrape(.34, 391, 1560, .004), .464)
    for j in range(147):
        u = between(.012, .22) if j<86 else between(.22,.83)
        level = between(.139,.42)*(1-.93*u)
        add(a, u, shard(between(1047,6892)), level)
        if j%4==0:
            add(a, u, scrape(.072, 533, 12347), level*.8)
    return a


def spray(n, surface='water'):
    wet = surface == 'wet'
    basin = surface == 'basin'
    a = np.zeros(frames(.247 if wet else .38 if basin else .477))
    if wet:
        add(a, 0, stone(n), .84)
        add(a, .001, cut('thunk', 9, .157, .292, .94), .61)
    elif basin:
        add(a, .004, target(n, .793), .39)
        add(a, .005, modes(.318, [226, 370, 789, 1176, 2374], .044), .417)
        add(a, .005, tap(1984,.016), .131)
    else:
        add(a, 0, cut('flesh', 1, .005, .339, .83, high=1423), .31)
        add(a, .043, scrape(.373, 236, 1330, .031), .285)
    end = .152 if wet else .231 if basin else .322
    high = 13522 if wet else 5793 if basin else 8242
    add(a, 0, cut('flesh', 10, .103, .103+end, 1.053 if wet else .862, 681, high),
        .431 if wet else .341)
    add(a, .002, scrape(end, 918, high, .007), .391 if wet else .214)
    # A cavity closes behind the shaft. Tiny entrained bubbles get
    # shorter and brighter as the last droplets land.
    count = 26 if wet else 41 if basin else 66
    for j in range(count):
        u = between(.004, end)
        f = between(634, 2912)*(1+2.1*u/end)
        b = time(between(.013, .043))
        bubble = np.sin(pi2*f*b*(1+between(4,12)*b))*np.exp(-b*between(127,221))
        add(a, u, fade(bubble, .0007), between(.035,.128)*(1-.57*u/end))
        add(a, u+.002, scrape(.032, 2175, high), .071)
    return fade(a, .0004, .039)


def vane(n):
    # Wind leading up to the recorded impact. Keep the flying whistle
    # separate so a close contact can end it almost immediately.
    d = .241
    a = np.zeros(frames(d))
    air = cut('thunk', 9, .047, .156, .611, 873, 10760)
    add(a, .003, air[::-1], .51)
    add(a, .007, air, .19)
    add(a, .001, scrape(.213, 781, 3710, .029), .58)
    t = time(d)
    wobble = np.sin(pi2*(17+n*1.3)*t)
    bend = (1371-653*t)*between(.97,1.04)
    a += .054*np.sin(pi2*bend*t) * (1+wobble)*np.exp(-t/.074)
    a *= (1+.2*wobble)*np.exp(-t/.142)
    return fade(a, .017, .051)


def jacket(n, kind):
    # Impacts on the archer's jacket. The low response is the load on
    # the body. The upper layers are fabric and the quiver buckle.
    hold, heavy = kind == 'collar', kind == 'ram'
    d = .414 if hold else .363 if heavy else .258
    a = np.zeros(frames(d))
    pitch = (1.034, .935, .994)[n]
    speed = pitch*(.69 if heavy else 1.11 if hold else 1.43)
    add(a, 0, cut('thunk', (6, 2, 3)[n], 0, .154, speed, 48, 2800), .64)
    add(a, .002, cut('flesh', (3, 5, 7)[n], 0, .139, speed, 110, 3400), .59)
    add(a, .003, modes(.233, [67, 113, 178, 286], .054, 1.04, attack=.004),
        .741 if heavy else .367)
    add(a, .001, scrape(.077, 1410, 10306, .002), .36)
    add(a, .013, scrape(.12, 430, 2810, .011), .39)
    if hold:
        # Friction pulses as the collar pulls tight, followed by the
        # buckle tapping the strap. Speed falls as the pull slows.
        add(a, .036, cut('thunk', 9, .074, .235, .669, 471, 6163), .258)
        add(a, .047, scrape(.242, 1150, 5260, .063, .145), .36)
        u = .057
        while u < .284:
            v = (u-.057)/.227
            f = (587-310*v)*pitch
            grain = modes(.066, [f, 1.91*f, 3.39*f, 4.4*f], .009, .16, .093)
            add(a, u, grain, between(.079, .218)*np.sin(np.pi*v)**.5)
            u += between(.0038,.0082)*(1+1.27*v)
        add(a, .194, tap(1203*pitch), .17)
        add(a, .207, tap(845*pitch, .021), .13)
    elif heavy:
        add(a, .026, target(n, .772), .402)
        add(a, .039, modes(.29, [52, 82, 105, 215, 419], .057, .706), .573)
        add(a, .067, scrape(.184, 180, 960, .029, .077), .251)
        for u, f in [(.062, 716), (.084, 1362), (.135, 711), (.164, 1117)]:
            add(a, u+between(-.004,.004), tap(f*pitch, .013), .171*(1-u/.257))
    else:
        add(a, .005, cut('thunk', 9, .151, .244, 1.024, 1320), .338)
        for u in np.linspace(.007, .093, 9):
            add(a, u+between(-.004,.004), scrape(.022, 1336, 9806), .253*(1-u/.116))
        add(a, .044, tap(631*pitch), .143)
        add(a, .063, tap(1129*pitch), .124)
    return a


def make(cue, n):
    if cue in ('ram', 'collar', 'lash'):
        return jacket(n, cue)
    if cue in ('quiver','nock','slide','anchor'):
        return handle(n, cue)
    if cue in ('field','compound'):
        return shot(n, cue == 'field')
    if cue in ('long','short'):
        return draw(n, cue == 'short')
    if cue in ('wet','basin','water'):
        return spray(n, cue)
    if cue in ('cloth','body'):
        return body(n, cue == 'cloth')
    return {'vane':vane, 'down':unload, 'head':head, 'plate':plate, 'buckle':buckle, 'helmet':helmet,
            'steel':steel, 'wood':wood, 'stone':stone, 'glass':glass, 'shatter':shatter}[cue](n)



CUES = ('compound', 'field', 'long', 'short', 'anchor', 'down', 'quiver',
        'slide', 'nock', 'body', 'cloth', 'head', 'plate', 'buckle', 'helmet',
        'steel', 'wood', 'stone', 'glass', 'shatter', 'wet', 'basin', 'water', 'vane',
        'lash', 'ram', 'collar')


def mix():
    # Keep enough silence around a clip to absorb codec padding and the
    # resampler's filter at any AudioContext sample rate.
    gap = np.zeros(frames(.048))
    parts, cues = [gap], {}
    start = len(gap)
    for key in CUES:
        offsets = cues[key] = []
        for n in range(3):
            a = unit(fade(band(make(key, n), 42, 15500)))
            w = frames(.05)
            energy = np.cumsum(a*a)
            rms = np.sqrt(np.max(energy[w:]-energy[:-w])/w)
            a *= min(.842, .18/rms)
            offsets.append([round((start-frames(.005))/RATE, 6),
                            round((len(a)+frames(.017))/RATE, 6)])
            parts.extend([a, gap])
            start += len(a)+len(gap)
    return np.concatenate(parts).astype('<f4').tobytes(), cues


def publish(dest):
    samples, cues = mix()
    for ext, opts in [('ogg', ['-c:a', 'libvorbis', '-q:a', '5']),
                      ('mp3', ['-c:a', 'libmp3lame', '-b:a', '144k'])]:
        target = dest/f'foley_1.{ext}'
        subprocess.run([FFMPEG, '-v', 'error', '-y', '-ar', str(RATE),
            '-ac', '1', '-f', 'f32le', '-i', '-', '-fflags', '+bitexact',
            *opts, str(target)], input=samples, check=True)
        print(target, target.stat().st_size, 'bytes')
    (dest/'foley.json').write_bytes((json.dumps(cues, separators=(',', ':'))+'\n').encode())
    print(sum(map(len, cues.values())), 'takes', round(len(samples)/(4*RATE), 2), 's')


if __name__ == '__main__':
    publish(SOUNDS)
