#!/usr/bin/env node
// Compares two capture folders written by test/slim-capture.cjs, image by image.
//   node test/slim-diff.cjs <folder a> <folder b> [more pairs: <a> <b> ...]
// Per image: share of pixels whose largest channel difference exceeds 8 and 24 (of 255), mean absolute difference,
// and PSNR. Two reloads of one build are the yardstick: rain, grain and TAA history never repeat exactly.
'use strict';
const fs = require('fs'), path = require('path');
const sharp = require(require.resolve('sharp', { paths: [path.join(__dirname, '..', 'tools', 'fal_assets'), process.cwd()] }));
async function pair(a, b) {
  const out = {};
  for (const f of fs.readdirSync(a).filter(f => f.endsWith('.png')).sort()) {
    if (!fs.existsSync(path.join(b, f))) { out[f] = null; continue; }
    const [A, B] = await Promise.all([a, b].map(d => sharp(path.join(d, f)).removeAlpha().raw().toBuffer()));
    if (A.length !== B.length) { out[f] = null; continue; }
    let n8 = 0, n24 = 0, sum = 0, sq = 0;
    for (let i = 0; i < A.length; i += 3) {
      const d0 = Math.abs(A[i] - B[i]), d1 = Math.abs(A[i + 1] - B[i + 1]), d2 = Math.abs(A[i + 2] - B[i + 2]), m = Math.max(d0, d1, d2);
      if (m > 8) n8++; if (m > 24) n24++; sum += d0 + d1 + d2; sq += d0 * d0 + d1 * d1 + d2 * d2;
    }
    const px = A.length / 3;
    out[f] = { over8: +(100 * n8 / px).toFixed(3), over24: +(100 * n24 / px).toFixed(3), mean: +(sum / A.length).toFixed(4), psnr: +(10 * Math.log10(255 * 255 / (sq / A.length || 1e-9))).toFixed(2) };
  }
  return out;
}
(async () => {
  const args = process.argv.slice(2), res = [];
  for (let i = 0; i + 1 < args.length; i += 2) res.push([path.basename(args[i]) + ' vs ' + path.basename(args[i + 1]), await pair(args[i], args[i + 1])]);
  const files = Object.keys(res[0][1]);
  console.log(['image', ...res.map(r => r[0] + ' (>8 %, >24 %, mean, PSNR dB)')].join(' | '));
  for (const f of files) console.log([f.replace('.png', ''), ...res.map(r => r[1][f] ? `${r[1][f].over8} ${r[1][f].over24} ${r[1][f].mean} ${r[1][f].psnr}` : 'missing')].join(' | '));
  if (process.env.JSON_OUT) fs.writeFileSync(process.env.JSON_OUT, JSON.stringify(Object.fromEntries(res), null, 1));
})().catch(e => { console.error(e); process.exit(1); });
