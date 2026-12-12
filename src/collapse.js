// A small angular spring follows the simulated fall, independent of draw
// rate. Keep the existing collision, root momentum and lifetime authoritative.
function collapseFollow(z, r, P, dt, w) {
  if (z.crawl || z.wallPin || z.type === 'boss') return 0;
  const B = r.B, back = z.fallBack, angle = Math.abs(z.pitch);
  const reach = zEase(angle, 0.07, 0.85) * w, land = zEase(angle, 0.83, 1.49) * w;
  const near = GAME.state === 'lab' || (z.x - PLAYER.x) ** 2 + (z.z - PLAYER.z) ** 2 < 18 ** 2;
  let lag = 0;
  if (near && z.dieT < 1.7) {
    const a = z.follow || (z.follow = { x: 0, v: 0, struck: false });
    if (!a.struck && angle > 1.44) {
      a.struck = true;
      a.v = 3.3 * z.pitchSign;
    }
    const target = a.struck ? 0 : clamp(-z.pitchV * 0.068, -0.35, 0.35);
    const n = Math.min(8, Math.ceil(dt * 90));
    for (let i = 0; i < n; i++) {
      const h = Math.min(1 / 60, dt / n);
      a.v += ((target - a.x) * 182 - a.v * 16) * h;
      a.x = clamp(a.x + h * a.v, -0.38, 0.38);
    }
    lag = a.x;
  }
  const guard = reach * (1 - land);
  blendRot(B.spine, reach, (back ? -0.136 : 0.137) * land + 0.12 * guard + 0.38 * lag, 0.15 * z.side, 0);
  blendRot(B.neck, reach, (back ? -0.048 : 0.036) + lag, z.side * (0.21 + 0.81 * land), 0.1 * z.side);
  for (const k of LEG_SIDES) {
    const side = k === 'L' ? -1 : 1, leading = side === z.side;
    const protect = back ? -0.54 : -1.57;
    const rest = back ? 0.052 : 0.057;
    blendRot(B['shoulder' + k], reach, lerp(protect, rest, land) + lag * 0.5,
      0, side * (leading ? 0.63 : 1.12));
    blendRot(B['elbow' + k], reach, -0.12 - 0.84 * guard - (leading ? 0.08 : 0), -side * 0.16, 0);
    blendRot(B['hip' + k], land, back ? -0.34 : 0.014, 0, side * (leading ? 0.17 : 0.06));
    blendRot(B['knee' + k], land, (back ? 0.35 : 0.133) + (leading ? 0.16 : 0), 0, 0);
  }
  // A prone root rotated around the soles otherwise buries the chest.
  // Ease out the secondary roll at impact. No offsets on game colliders.
  P.rootRz *= 1 - 0.81 * land;
  return land * 0.091 * z.scale;
}
