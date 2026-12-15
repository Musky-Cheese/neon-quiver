# Zero-diff performance pass (`perf/zero-diff`)

Rule for this branch: no pixel and no gameplay value may change. Every claim below is a comparison of this branch with
`main` (`32e43a7`, "Retry GitHub Pages deployment for the Sakura update"), made with `test/zero-diff.cjs`.

## What changed

| Change | File | Switch |
|---|---|---|
| Static world chunks skip three.js's per-object refresh when a leader chunk of the same family shows nothing they read has changed | `src/fastdraw.js` | `?fastdraw=0` restores three's path |
| The frustum test for those chunks skips an identity transform | `src/r3.js` | — |
| JavaScript copies of chunk vertices and indices are released once uploaded | `src/fastdraw.js` | `?keepgeo=1` keeps them |

## Result

Measured in headless Chrome 158 on a software WebGPU adapter (SwiftShader), 320 × 180, High, Rain Noir. There was no GPU
on the measuring machine, so GPU time and displayed fps were **not** measured.

| | main | branch |
|---|---:|---:|
| Frames compared byte for byte (12 views × 2, a 16-step state-change sequence, a 24-step walk) | — | 99 of 99 identical |
| Draw calls and triangles per frame, every view | — | identical |
| three.js self time per frame, horde (36 infected) | 36.2 ms | 30.1 ms (−17%) |
| three.js self time per frame, plaza | 24.2 ms | 18.5 ms (−23%) |
| All JavaScript per frame, horde / plaza | 59.7 / 42.9 ms | 52.0 / 33.7 ms |
| `usedJSHeapSize` after the run (includes ArrayBuffers) | 624 MB | 432 MB |
| Geometry copies released | — | 179 MB, 1,508 attributes |

The millisecond figures are from V8's sampling profiler over 12 frames on a slow shared VM with the profiler attached.
Read the ratios, not the absolute numbers, and expect a few percent of noise. Two idle-time callbacks that the harness
itself causes are subtracted from the three.js rows.

The CPU saving is smaller than first estimated. The city is 352 chunk meshes, and after this change the remaining
three.js time is spread over the dynamic objects (instanced batches, batched props, infected), per-pass overhead across
about ten render calls a frame, and native GPU calls.

Occlusion culling behind building walls was also built and then removed: it rarely triggered (a 56 m chunk is seldom
entirely behind one wall) and was not proven pixel-identical where it did.

## On an AMD RDNA 3 GPU (the author's PC), High, WebGPU, 1024 × 768

The branch's draw path was loaded into the live `main` build in one browser session and switched off and on in
alternating blocks of 60 frames (median of six blocks; repeat blocks agreed within about 0.1 ms).

| Scene | Render CPU, main | Render CPU, branch | Uncapped frame, main | Uncapped frame, branch |
|---|---:|---:|---:|---:|
| Plaza | 4.63 ms | 3.26 ms | 4.76 ms | 3.75 ms |
| Market | 3.81 ms | 3.05 ms | 3.96 ms | 3.75 ms |
| Sakura Gardens | 5.16 ms | 3.11 ms | 5.54 ms | 5.48 ms |
| Horde of 36 | 5.47 ms | 4.06 ms | 6.06 ms | 4.69 ms |
| Ultra, plaza | 10.60 ms | 9.50 ms | 17.56 ms | 16.58 ms |
| Ultra, horde | 13.09 ms | 11.24 ms | 16.42 ms | 15.77 ms |
| WebGL2, plaza | 9.49 ms | 7.74 ms | 9.54 ms | 7.80 ms |
| WebGL2, horde | 14.08 ms | 13.27 ms | 15.17 ms | 14.05 ms |

No GPU errors in any mode. The browser pane was hidden during the run, which can skew timing.

## Not verified

- Pixel identity on real hardware (the 99 frames above are from the software adapter).
- Ultra: the software adapter allows 16 sampled textures per stage, so Ultra's pipelines fail to build there (on `main`
  too). The Ultra frames in the state-change sequence match, but they are not complete frames.
- Pixel identity on the WebGL2 fallback.
- Long play sessions.

## Reproduce on a machine with a GPU

```
git worktree add ../nq-main main
set NODE_PATH=tools/fal_assets/node_modules
set H=1080& set FRAMES=2& set STRESS=1& set WALK=24& set PROFILE=120
node test/zero-diff.cjs ../nq-main test/out/zd-main webgpu
node test/zero-diff.cjs . test/out/zd-branch webgpu
python test/zero-diff-compare.py test/out/zd-main test/out/zd-branch
python test/zero-diff-sheet.py test/out/zd-main test/out/zd-branch sheet.png main branch plaza.1 market.1 garden.1
```

Any frame that differs fails the branch. `meta.json` in each folder has the profile. Repeat with `Q=3` and with `webgl`.
