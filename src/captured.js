// CC BY 4.0. The 100STYLE Dataset by Ian Mason. See MOTION-CREDITS.md.
// Decode once. One normalized phase per stride, zero is left initial contact.
// Channels 0..8 describe the root, trunk and head. 9..18 and 19..28 are
// homologous limb features. All angles are in radians in the actor frame.
const MOTION_BANK = Object.create(null);
for (const [key, clip] of Object.entries(CAPTURE_DATA.clips)) {
  const view = new DataView(Uint8Array.from(atob(clip.samples), (c) => c.charCodeAt(0)).buffer);
  const out = new Float32Array(view.byteLength / 2);
  for (let i = 0; i < out.length; ++i) out[i] = view.getInt16(i * 2, true) / CAPTURE_DATA.quant;
  MOTION_BANK[key] = out;
}
const mirrorSigns = new Int8Array([-1,1,1,-1,-1,1,-1,-1,1, 1,-1,1,-1,1,1,1,1,1,1, 1,-1,1,-1,1,1,1,1,1,1]);
function mixCycle(out, clip, phase, weight, mirror = false) {
  if (weight <= 0.0001) return;
  const n = CAPTURE_DATA.frames, width = out.length;
  const f = ((phase + (mirror ? 0.5 : 0)) % 1) * n;
  const lo = Math.floor(f), a = lo * width, b = ((lo + 1) % n) * width, t = f - lo;
  if (!mirror) {
    if (weight === 1) {
      for (let i = 0; i < width; ++i) out[i] = lerp(clip[a + i], clip[b + i], t);
    } else {
      for (let i = 0; i < width; ++i) out[i] += weight * (lerp(clip[a + i], clip[b + i], t) - out[i]);
    }
    return;
  }
  for (let i = 0; i < width; ++i) {
    const j = i >= 9 ? i + (i < 19 ? 10 : -10) : i;
    const v = lerp(clip[a + j], clip[b + j], t) * mirrorSigns[i];
    out[i] += weight * (v - out[i]);
  }
}
function sampleStride(z, m) {
  const clips = MOTION_BANK, u = m.phase, p = m.pose;
  if (z.labTake) {
    mixCycle(p, clips[z.labTake], u, 1);
    return p;
  }
  // Once a layer has full weight there is no need to evaluate its inputs.
  const { reach, stride } = z.gaitProfile;
  const jog = zEase(m.speed, 1.85, 3.06), run = zEase(m.speed, 2.82, 4.07);
  if (jog < 1) {
    const fast = zEase(m.speed, 1.35, 2.2), slow = 1 - zEase(m.speed, 0.65, 1.36);
    mixCycle(p, clips.walk, u, 1);
    mixCycle(p, clips.pursue, u, 0.18 + 0.44 * fast);
    mixCycle(p, clips.infected, u, (0.08 + 0.48 * reach) * (1 - slow));
    mixCycle(p, clips.shamble, u, (0.14 + 0.44 * reach) * slow);
  }
  if (run < 1) mixCycle(p, clips.jog, u, jog);
  mixCycle(p, clips.run, u, run);
  mixCycle(p, clips.sprint, u, (0.64 + 0.29 * stride) * zEase(m.speed, 3.25, 4.72));
  if (z.type === 'brute') mixCycle(p, clips.heavy, (u + 0.965) % 1, 0.66);
  else if (z.type === 'spitter') mixCycle(p, clips.guard, u, 0.58);
  else if (z.type === 'climber') mixCycle(p, clips.guard, u, 0.33);
  else if (z.type === 'screamer') mixCycle(p, clips.shamble, (u + 0.055) % 1, 0.25);
  const mirror = (z.lame || z.side) > 0;
  mixCycle(p, clips.hurt, u, m.injury * 0.73, mirror);
  mixCycle(p, clips.drag, u, m.injury * 0.24, mirror);
  return p;
}
// Keep the feet on the support clock during a ranged wind-up. The timings
// are read from the ability state. This layer never triggers the ability.
function breedPose(z, B, m) {
  const side = z.side, u = m.phase * TAU, w = m.energy;
  if (z.type === 'brute') {
    const load = w * (0.5 + 0.5 * Math.cos(2 * u - 1.14));
    B.pelvis.position.y -= 0.031 + 0.026 * load;
    addRot(B.spine, 0.081 + 0.038 * load, 0, 0.052 * w * Math.sin(u - 0.6));
    addRot(B.neck, -0.065, 0, 0);
    addRot(B.shoulderL, -0.17, 0, -0.13);
    addRot(B.shoulderR, -0.15, 0, 0.13);
  } else if (z.type === 'climber') {
    B.pelvis.position.y -= 0.056;
    addRot(B.spine, 0.105, 0.08 * side, 0);
    addRot(B.neck, -0.12, 0, 0);
    addRot(B.shoulderL, -0.12, 0, -0.24);
    addRot(B.shoulderR, -0.17, 0, 0.24);
  } else if (z.type === 'spitter') {
    const t = z.state === 'attack' ? z.atkT : 0;
    const hold = zEase(t, 0, 0.37) * (1 - zEase(t, 0.39, 0.53));
    const expel = zEase(t, 0.4, 0.53) * (1 - zEase(t, 0.61, 0.97));
    B.pelvis.position.y -= 0.075 + 0.034 * hold;
    addRot(B.spine, -0.37 * hold + 0.36 * expel, side * (0.16 + 0.24 * hold - 0.27 * expel), 0);
    addRot(B.neck, -0.07 - 0.21 * hold - 0.24 * expel, -0.14 * side, 0);
    addRot(B.jaw, 0.6 * expel, 0, 0);
    for (const k of LEG_SIDES) {
      const sign = k === 'L' ? -1 : 1;
      blendRot(B['shoulder' + k], 0.65, -0.71 + expel, sign * 0.1, sign * (0.31 + 0.34 * expel));
      blendRot(B['elbow' + k], 0.78, (sign === side ? -1.48 : -0.61) + 0.34 * expel, -sign * 0.4, 0);
    }
  } else if (z.type === 'screamer') {
    const t = z.state === 'roar' ? z.roarT : 0;
    const coil = zEase(t, 0, 0.092) * (1 - zEase(t, 0.10, 0.22));
    const open = zEase(t, 0.09, 0.24) * (1 - zEase(t, 0.77, 1.09));
    addRot(B.spine, 0.11 + 0.16 * coil - 0.44 * open, 0, 0.09 * side);
    addRot(B.neck, -0.15 - 0.37 * open, 0, -0.2 * side);
    addRot(B.jaw, 0.23 + 0.46 * open, 0, 0);
    addRot(B.shoulderL, -0.25 * coil + open, 0, -0.48 * open);
    addRot(B.shoulderR, -0.4 * coil + 0.72 * open, 0, 0.71 * open);
  }
}
