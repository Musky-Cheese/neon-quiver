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
  for (let i = 0; i < width; ++i) {
    const j = mirror && i >= 9 ? i + (i < 19 ? 10 : -10) : i;
    const v = lerp(clip[a + j], clip[b + j], t) * (mirror ? mirrorSigns[i] : 1);
    out[i] += weight * (v - out[i]);
  }
}
function sampleStride(z, m) {
  const clips = MOTION_BANK, u = m.phase, p = m.pose;
  const fast = zEase(m.speed, 1.35, 2.2);
  mixCycle(p, clips.walk, u, 1);
  mixCycle(p, clips.pursue, u, 0.18 + 0.44 * fast);
  const slow = 1 - zEase(m.speed, 0.65, 1.36);
  mixCycle(p, clips.infected, u, 0.32 * (1 - slow));
  mixCycle(p, clips.shamble, u, 0.36 * slow);
  mixCycle(p, clips.jog, u, zEase(m.speed, 1.85, 3.06));
  mixCycle(p, clips.run, u, zEase(m.speed, 2.82, 4.07));
  mixCycle(p, clips.sprint, u, 0.64 * zEase(m.speed, 3.25, 4.72));
  const mirror = (z.lame || z.side) > 0;
  mixCycle(p, clips.hurt, u, m.injury * 0.73, mirror);
  mixCycle(p, clips.drag, u, m.injury * 0.24, mirror);
  return p;
}
