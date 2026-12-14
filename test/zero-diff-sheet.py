# side-by-side sheet: main | branch | difference, a few views. python3 sheet.py A B out.png "label A" "label B" view1 view2 ...
import sys, os, glob, numpy as np
from PIL import Image, ImageDraw, ImageFont
a, b, out, la, lb = sys.argv[1:6]; views = sys.argv[6:]
S = 2; W, H = 320 * S, 180 * S; pad = 14; head = 54; lab = 30
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 20); small = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 16)
except Exception: font = small = ImageFont.load_default()
sheet = Image.new('RGB', (pad + 3 * (W + pad), head + len(views) * (H + lab + pad)), (16, 16, 22)); d = ImageDraw.Draw(sheet)
for i, t in enumerate([la, lb, 'Difference (black = identical)']): d.text((pad + i * (W + pad), 16), t, fill=(235, 235, 240), font=font)
for r, v in enumerate(views):
    def load(d):
        f = glob.glob(os.path.join(d, v + '.*x*.rgba'))[0]; w, h = map(int, f.split('.')[-2].split('x'))
        return Image.fromarray(np.fromfile(f, dtype=np.uint8).reshape(h, w, 4)[..., :3])
    x = load(a); y = load(b)
    diff = np.abs(np.asarray(x).astype(int) - np.asarray(y).astype(int)); n = int((diff.max(axis=2) > 0).sum())
    dimg = Image.fromarray(np.clip(diff * 255, 0, 255).astype('uint8'))
    top = head + r * (H + lab + pad)
    for i, im in enumerate([x, y, dimg]): sheet.paste(im.resize((W, H), Image.NEAREST), (pad + i * (W + pad), top))
    d.text((pad, top + H + 5), v.split('.')[0], fill=(180, 185, 200), font=small)
    d.text((pad + 2 * (W + pad), top + H + 5), '%d of %d pixels differ' % (n, x.size[0] * x.size[1]), fill=(120, 230, 150) if n == 0 else (255, 120, 120), font=small)
sheet.save(out); print(out, sheet.size)
