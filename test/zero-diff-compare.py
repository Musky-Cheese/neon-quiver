# pixel comparison of two capture directories written by the capture harness: python3 cmp.py A B
import sys, os, re, numpy as np
a, b = sys.argv[1], sys.argv[2]; bad = 0; n = 0; blank = 0; missing = 0
for f in sorted(os.listdir(a)):
    m = re.search(r'\.(\d+)x(\d+)\.rgba$', f)
    if not m: continue
    if not os.path.exists(os.path.join(b, f)): missing += 1; print(f, 'MISSING in', b); continue
    w, h = int(m.group(1)), int(m.group(2))
    x = np.fromfile(os.path.join(a, f), dtype=np.uint8); y = np.fromfile(os.path.join(b, f), dtype=np.uint8); n += 1
    if x.size != w * h * 4 or y.size != x.size: print(f, 'SIZE', x.size, y.size); bad += 1; continue
    if x.reshape(h, w, 4)[..., :3].max() == 0: blank += 1
    d = np.abs(x.astype(int) - y.astype(int)).reshape(h, w, 4).max(axis=2); k = int((d > 0).sum())
    if k: bad += 1; print('%-34s differing pixels %7d of %d (%.4f%%)  max channel delta %d' % (f, k, d.size, 100 * k / d.size, d.max()))
print('%d frames compared, %d differ, %d blank, %d missing' % (n, bad, blank, missing))
