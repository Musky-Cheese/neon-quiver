# Zero-diff performance pass (`perf/zero-diff`)

Rule for this branch: no pixel and no gameplay value may change. Every claim below is a comparison of this branch with
`main` (`32e43a7`, "Retry GitHub Pages deployment for the Sakura update"), made with `test/zero-diff.cjs`.

## What changed

| Change | File | Switch |
|---|---|---|
| Static world chunks skip three.js's per-object refresh when a leader chunk of the same family shows nothing they read has changed | `src/fastdraw.js` | `?fastdraw=0` restores three's path |
| The frustum test for those chunks skips an identity transform | `src/r3.js` | — |
| JavaScript copies of chunk vertices and indices are released once uploaded | `src/fastdraw.js` | `?keepgeo=1` keeps them |
| Occlusion culling behind large opaque wall rectangles | `src/occlusion.js` | **off**; `?occ=1` turns it on |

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

**Occlusion culling is unproven and stays off.** With `?occ=1` the 24 fixed-view frames were identical to `main`, but
it hid nothing in those views. On the walk it hid chunks in 5 of 24 steps (up to 23 of 128 tested), and those frames
could not be compared: the `?occ=1` run skipped the state-change sequence that precedes the walk on `main`, so the two
walks started from different light and weather states. Treat it as untested where it acts.

## Not verified

- Displayed fps and GPU time on real hardware.
- Ultra: the software adapter allows 16 sampled textures per stage, so Ultra's pipelines fail to build there (on `main`
  too). The Ultra frames in the state-change sequence match, but they are not complete frames.
- The WebGL2 fallback.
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

Any frame that differs fails the branch. `meta.json` in each folder has the profile. Repeat with `Q=3`, with `webgl`,
and with `QUERY=occ=1`.
