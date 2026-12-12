// Street dressing shares the existing spatial batches, sign arrays and lamp pool.
// Build after sponsor placement. No changes to the city's layout RNG or nav geometry.
function dressStreets(g, B) {
  const m = M4.create(),
    random = mulberry(6047);
  const iron = [0.09, 0.12, 0.146],
    tar = [0.023, 0.031, 0.04],
    brass = [0.5, 0.22, 0.065],
    ivory = [0.73, 0.69, 0.54];
  const ice = [0.35, 0.86, 1],
    fire = [1, 0.32, 0.055],
    red = [1, 0.068, 0.032];
  const bar = (a, b, r = 0.055, c = iron, e = 0) => g.box(M4.align(m, ...a, ...b, r, r), c, e, 4);
  const wire = (a, b, drop, r = 0.038, c = tar, e = 0) => {
    let prev = a;
    for (let j = 1; j <= 12; j++) {
      const t = j / 12,
        p = a.map((v, k) => lerp(v, b[k], t));
      p[1] -= 4 * t * (1 - t) * drop;
      bar(prev, p, r, c, e);
      prev = p;
    }
  };
  const pool = (x, y, z, c, r = 8) => WORLD.lights.push({ p: [x, y, z], r, c });
  // Two-colour enamel transit plates. Cache repeated faces as one texture layer.
  const panels = new Map();
  function board(x, y, z, ry, w, code, title, sub, ink = '#ffad55', brightness = 1.9) {
    const key = code + title + sub;
    if (!panels.has(key)) {
      const cv = document.createElement('canvas');
      cv.width = 512;
      cv.height = 128;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#08131b';
      ctx.fillRect(0, 0, 512, 128);
      ctx.fillStyle = ink;
      ctx.fillRect(0, 0, 112, 128);
      ctx.fillRect(112, 0, 400, 5);
      ctx.fillStyle = '#09151c';
      ctx.font = '700 76px "Quiver Cn",sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(code, 56, 91, 94);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#efffff';
      ctx.font = '700 55px "Quiver Cn",sans-serif';
      ctx.fillText(title, 129, 65, 361);
      ctx.fillStyle = ink;
      ctx.font = '700 26px "Quiver Cn",sans-serif';
      ctx.fillText(sub, 131, 105, 350);
      for (let i = 0; i < 7; i++) ctx.fillRect(505 - i * 6, 92, 3, 21);
      // Condensation trails, worn corners, slotted fasteners and a cracked cover.
      const wear = mulberry(576 + title.charCodeAt(0) * 29 + code.charCodeAt(1));
      ctx.fillStyle = '#060e13';
      for (let i = 0; i < 380; i++) {
        ctx.globalAlpha = wear() * 0.19;
        ctx.fillRect(wear() * 512, wear() * 16, 1 + wear() * 3, wear() ** 3 * 105);
      }
      ctx.globalAlpha = 0.7;
      for (const u of [8, 504])
        for (const v of [10, 118]) {
          ctx.beginPath();
          ctx.arc(u, v, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      if (code === '07' || code === 'M7') {
        ctx.strokeStyle = '#adc1c4';
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 7; i++) {
          const dx = wear() * 90 - 45,
            dz = wear() * 100 - 50;
          ctx.beginPath();
          ctx.moveTo(449, 19);
          ctx.lineTo(449 + dx * 0.4 + 5, 19 + dz * 0.4);
          ctx.lineTo(449 + dx, 19 + dz);
          ctx.stroke();
        }
      }
      panels.set(key, canvasTex(cv));
    }
    B(x, y, z, w + 0.1, w * 0.25 + 0.1, 0.13, tar, 0, 4, ry);
    for (const s of [-1, 1])
      WORLD.signs.push({
        tex: panels.get(key),
        m: M4.trs(
          M4.create(),
          x + s * 0.072 * Math.sin(ry),
          y,
          z + s * 0.072 * Math.cos(ry),
          0,
          ry + (s < 0 ? Math.PI : 0),
          0,
          w,
          w / 4,
          1,
        ),
        col: [brightness, brightness, brightness],
        mode: 0,
        seed: 60.5,
        add: false,
      });
  }
  // The shelters use the existing bench footprints. Cantilevered ribs carry
  // laminated roof panels. One southern canopy lost three panels during evacuation.
  // The diffusers stay below Geo.box's 0.8 light cutoff. The pool under the
  // roof supplies the spill, so there is no hot point inside each strip.
  const shelterTrim = 0.48, shelterRear = 0.62, shelterFront = 0.72;
  for (const [x, z] of [
    [-3.4, 12.5],
    [3.4, 12.5],
    [-3.4, -12.5],
    [3.4, -12.5],
  ]) {
    const s = Math.sign(z),
      broken = x < 0 && z > 0;
    // A torn-off route board and two travel cases tucked into the bench footprint.
    if (broken) {
      bar([x + 0.82, 2.65, z + 0.26], [x + 0.39, 1.87, z + 0.26], 0.042, brass);
      for (const dx of [-0.52, 0.16]) {
        const px = x + dx,
          color = dx < 0 ? brass : iron;
        g.rbox(M4.trs(m, px, 0.245, z, 0, 0.12, 0, 1, 1, 1), 0.57, 0.38, 0.42, 0.045, color, 0, 4, 2);
        for (const u of [-0.17, 0.17]) B(px + u, 0.25, z, 0.042, 0.398, 0.461, tar, 0, 4, 0.12);
        B(px, 0.26, z + 0.246, 0.14, 0.07, 0.03, ivory, 0.1);
      }
    }
    for (const a of [-0.82, 0.82]) {
      B(x + a, 1.47, z + s * 0.27, 0.105, 2.9, 0.13, iron, 0, 4);
      bar([x + a, 2.14, z + s * 0.27], [x + a, 2.86, z - s * 0.68], 0.08);
      B(x + a, 2.87, z, 0.11, 0.16, 2.05, iron, 0, 4);
      B(x + a, 1.76, z + s * 0.35, 0.045, 1.14, 0.042, broken ? fire : ice, shelterTrim);
    }
    // Matte laminate diffuses the lamp reflection across the ceiling. Keep the ribs metallic.
    for (let j = -4; j <= 4; j++)
      if (!broken || j < -2 || j > 0) B(x + j * 0.34, 2.98, z, 0.326, 0.082, 2.04, j % 3 === 0 ? iron : tar);
    B(x, 2.86, z + s * 0.99, 3.16, 0.24, 0.14, iron);
    B(x, 2.73, z + s * 0.995, 2.85, 0.055, 0.16, broken ? fire : ice, shelterRear);
    B(x, 2.81, z - s * 0.89, 2.8, 0.074, 0.075, ivory, shelterFront);
    if (x > 0) board(x, 2.27, z + s * 0.36, 0, 2.36, '07', 'SHELTER', 'EVACUATED', '#ff9156', 0.95);
    pool(x, 2.42, z + s * 0.8, broken ? [1.3, 0.4, 0.13] : [0.17, 0.47, 0.68], 4.2);
  }
  // Traction cables and insulators. Restore the vertical scale over the plaza.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) wire([-42, 15 + i * 0.43, s * 18], [42, 13 + i * 0.8, s * 16], 3.6 + i * 0.67, 0.052);
    for (let i = -3; i <= 3; i++) {
      const t = (i + 4) / 8,
        y = 15 - 2 * t - 14.4 * t * (1 - t),
        z = s * (18 - 2 * t);
      bar([i * 10.5, y, z], [i * 10.5, y - 0.81, z], 0.04);
      B(i * 10.5, y - 0.84, z, 0.68, 0.14, 0.25, iron, 0, 4);
      B(i * 10.5, y - 0.93, z, 0.55, 0.046, 0.18, ivory, i === 2 ? 0 : 3.1);
    }
  }
  // Suspended service decks over the two rail corridors.
  function bridge(x, z, w, y, signal) {
    for (const dz of [-0.86, 0.86]) {
      B(x, y, z + dz, w, 0.25, 0.24, iron, 0, 4);
      B(x, y + 1.45, z + dz, w, 0.16, 0.16, brass, 0, 4);
      const n = Math.ceil(w / 2);
      for (let i = 0; i < n; i++) {
        const a = x - w * 0.5 + (w * i) / n;
        bar([a, y + (i % 2) * 1.45, z + dz], [a + w / n, y + ((i + 1) % 2) * 1.45, z + dz], 0.106, iron);
      }
    }
    for (let i = -1; i <= 1; i++) B(x, y + 0.44, z + i * 0.43, w, 0.48, 0.38, i === 0 ? brass : iron, 0, 4);
    B(x, y - 0.22, z, w, 0.16, 1.93, tar, 0, 4);
    for (const s of [-1, 1]) {
      B(x + s * 3, y - 0.34, z, 2.3, 0.12, 0.33, ivory, 3.2);
      B(x + s * 2, y - 0.88, z, 0.48, 1.5, 0.32, tar, 0, 4);
      for (let j = -1; j <= 1; j++)
        B(x + s * 2, y - 0.88 + j * 0.4, z + 0.19, 0.25, 0.25, 0.09, j === 1 ? red : iron, j === 1 ? 4 : 0);
    }
    if (signal) board(x, y - 0.99, z, 0, 3.12, '06', 'LINE CLOSED', 'FREIGHT CONTROL');
  }
  for (const z of [-96, -124]) bridge(0, z, 64, 9.8, true);
  for (const x of [-26, -10, 7, 24]) {
    wire([x, 8.9, -96], [x, 9.2, -124], 1);
    B(x, 8.93, -96, 0.09, 1.82, 0.09, iron, 0, 4);
  }
  for (const x of [68, 95, 111, 137, 163, 187]) {
    for (let j = 0; j < 3; j++) B(x, 7.15 + j * 0.38, -100, 0.24, 0.29, 16.3, j === 1 ? brass : iron, 0, 4);
    B(x, 6.87, -100, 0.4, 0.14, 2.9, ivory, 2.4);
    if (x % 2) board(x, 6.14, -100, Math.PI / 2, 3.4, 'F4', 'CARGO', 'AUTOMATED LINE');
  }
  for (const dz of [-0.58, 0.58])
    for (let x = 68; x < 187; ) {
      const end = [95, 111, 137, 163, 187].find((n) => n > x);
      wire([x, 7, -100 + dz], [end, 7, -100 + dz], 0.53);
      x = end;
    }
  // Night market. Suspended, scalloped shade cloth and lamp tassels.
  for (let j = 0; j < 9; j++) {
    const x = 82 + j * 6.5;
    for (let i = 0; i < 10; i++) {
      if ((j < 2 && i >= 2 && i < 9) || (j === 2 && i > 6) || (j === 5 && i < 3)) continue;
      const point = (t, side) => [
        x + 1.5 * t + side * (1.22 + 0.22 * Math.sin(6 * t + j)),
        7.06 - 1.18 * Math.sin(t * Math.PI) + side * 0.18,
        24.8 * t - 12.4,
      ];
      const a = point(i / 10, -1),
        b = point(i / 10, 1),
        c = point((i + 1) / 10, 1),
        d = point((i + 1) / 10, -1);
      const dye = (i + j) % 4 === 0 ? ivory : j % 2 ? [0.58, 0.055, 0.028] : [0.05, 0.22, 0.23];
      g.quad(null, a, b, c, d, [0, -1, 0], dye, 0.34);
      g.quad(null, d, c, b, a, [0, 1, 0], dye, 0.05);
    }
    for (const s of [-1, 1]) {
      const sx = x + (s > 0 ? 1.5 : 0);
      B(sx, 4.88, 12.55 * s, 0.086, 4.75, 0.09, iron, 0, 4);
      bar([sx, 6.66, 12.55 * s], [sx, 2.77, 14.4 * s], 0.061);
    }
    if (j % 2 === 0) pool(x + 0.75, 3.74, 0, [3.7, 1.07, 0.29], 9);
  }
  for (let i = 0; i < 13; i++)
    if (i % 4 !== 3)
      for (const s of [-1, 1]) {
        const x = 80 + i * 4.3;
        const dishes = ['RAMEN', 'SKEWERS', 'DUMPLINGS', 'TEA HOUSE'];
        board(
          x,
          1.88,
          12.52 * s,
          0,
          2.54,
          String(i + 1).padStart(2, '0'),
          dishes[(i + (s > 0 ? 1 : 0)) % 4],
          'NIGHT MARKET',
          '#ff8253',
        );
        for (const dx of [-1.3, 1.3]) B(x + dx, 1.92, 12.52 * s, 0.045, 0.94, 0.04, brass, 0, 4);
      }
  // Metro. Platform numbers, tile bands, conduit runs, emergency floor lighting.
  for (const z of [-101, -93, -85]) {
    for (const x of [-117, -109]) {
      for (const y of [0.58, 1.52, 2.83, 4.56]) B(x, y, z, 0.565, 0.14, 0.565, brass, 0, 4);
      B(x, 2.2, z, 0.538, 0.94, 0.54, [0.035, 0.28, 0.29], 0.5, 4);
      B(x, 1.51, z, 0.575, 0.055, 0.575, ice, 2.6);
      B(x, 4.63, z, 3.8, 0.32, 0.4, iron, 0, 4);
      B(x, 4.44, z, 3.21, 0.06, 0.24, ivory, 3);
    }
    B(-113, 4.79, z, 8, 0.25, 0.3, iron, 0, 4);
    for (const x of [-114.9, -111.1]) B(x, 4.38, z, 0.054, 1.1, 0.054, iron, 0, 4);
    board(-113, 3.86, z, 0, 4.6, 'M7', 'WESTBOUND', 'ALL TRAINS SUSPENDED', '#6cfff1');
  }
  for (const x of [-119, -118.5, -108, -107.5]) B(x, 4.72, -93, 0.22, 0.27, 22.9, brass, 0, 4);
  for (const x of [-119.9, -106.1]) for (let z = -125; z < -69; z += 2) B(x, 0.461, z, 0.22, 0.026, 1.48, fire, 1.8);
  // Dock customs rig, hung between the apron warehouses.
  for (const x of [182, 202]) {
    for (const z of [-8, 8]) {
      if (x === 182) B(190, 10, z, 0.42, 0.48, 64, iron, 0, 4, Math.PI / 2);
      B(x, 8.6, z, 0.12, 3, 0.14, brass, 0, 4);
    }
    B(x, 7.45, 0, 0.74, 0.58, 16.5, brass, 0, 4);
    B(x, 7.11, 0, 0.51, 0.11, 13, ice, 2.4);
    board(x, 6.24, 0, Math.PI / 2, 4.5, 'D9', 'CUSTOMS', 'PORT AUTHORITY', '#9adaff');
  }
  // Cross ties bear on the warehouse walls and crane gantry.
  for (const x of [181, 213]) B(x, 10, -4, 0.48, 0.56, 89, iron, 0, 4);
  // Boiler feed pipes suspended from a common spine running to the process unit.
  for (const z of [105, 127]) {
    B(167, 9.21, z, 57, 0.49, 0.48, iron, 0, 4);
    for (const x of [139, 157, 176, 194]) B(x, 8.11, z, 0.13, 2.13, 0.14, iron, 0, 4);
  }
  for (const x of [171, 197]) bar([x, 10, 98], [x - 2, 9.2, 127], 0.44);
  for (const x of [139, 157, 176, 194]) {
    for (let i = 0; i < 4; i++) B(x, 7 + i * 0.53, 116, 0.47, 0.43, 26, i === 2 ? brass : iron, 0, 4);
    for (const z of [108, 114, 120, 126]) {
      B(x, 7.8, z, 0.62, 2.31, 0.12, iron, 0, 4);
      B(x, 6.56, z, 0.4, 0.12, 0.67, fire, 3.2);
    }
    if (x === 157) board(x, 5.73, 116, Math.PI / 2, 4.05, 'P7', 'VENTING', 'CLEAR THE AREA', '#ff633c');
  }
  // Household wash lines across the tenement alley.
  for (const x of [-128, -120, -106, -98]) {
    for (let j = 0; j < 8; j++) {
      const t = (j + 1) / 10,
        y = 9 + t - 1.4 * Math.sin(t * Math.PI);
      if (random() < 0.24) continue;
      const h = 0.62 + random() * 0.83;
      B(
        x + 2 * t,
        y - h / 2,
        -6 + 12 * t,
        0.027,
        h,
        0.66 + random() * 0.44,
        [ivory, brass, iron, [0.29, 0.09, 0.08]][j % 4],
        0.16,
        0,
        0.16,
      );
    }
  }
  // Suburban transformer lines follow the four existing lamp posts.
  for (const [x, z] of [
    [-10, 104],
    [10, 104],
    [10, 128],
    [-10, 148],
  ]) {
    B(x, 6.42, z, 2.67, 0.11, 0.15, brass, 0, 4);
    B(x, 5.61, z + 0.31, 0.64, 0.94, 0.52, iron, 0, 4);
    for (const dx of [-1, 0, 1]) {
      B(x + dx, 6.59, z, 0.14, 0.29, 0.14, ivory, 0, 4);
      if (z === 104) wire([x + dx, 6.7, z], [x + dx, 6.7, x < 0 ? 148 : 128], 1.26 + 0.12 * dx);
    }
  }

  // A pair of chōchin strings. The cable and every hanging loop share the same sag.
  for (const s of [-1, 1]) {
    const line = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26, p = [s * (3.5 + t * 1.1), 5 + t * 0.6 - 5.68 * t * (1 - t), 167 + t * 27];
      line.push(p);
      if (i % 2 === 0) continue;
      const [x, top, z] = p, lamp = (i - 1) / 2, plum = lamp % 3 === 0;
      const y = top - 0.57 + (random() - 0.5) * 0.06;
      propChochin(g, x, y, z, top, plum);
      // Keep the eight original light slots for the whole procession.
      if (lamp % 4 === 0) pool(x, y, z, plum ? [1.35, 0.27, 0.15] : [1.38, 0.54, 0.16], 6.4);
    }
    g.tube(line, line.map(() => 0.016), lanternCord, 0, 0, 6);
    // The far end is tied to a slim timber standard by the pond.
    g.lathe(pT(m, s * 4.6, 0, 194), [[0.09, 0], [0.09, 0.31], [0.063, 0.35, brass],
      [0.046, 5.54], [0.072, 5.55, brass], [0.072, 5.66, brass], [0.047, 5.68],
      [0.047, 5.82], [0.08, 5.84, brass], [0.012, 5.92]], [0.12, 0.036, 0.016], 0, 13, 10);
  }
}
