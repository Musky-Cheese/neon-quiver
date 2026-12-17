"""Pack the second bank of Poly Haven CC0 materials into existing texture arrays.
Run with --fetch to populate textures_src from the public catalog."""
import sys, json, urllib.request
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
LAYERS = 'fine_grained_wood hinoki_planks clay_plaster grey_roof_tiles slate_floor_02 gravel_ground_01 mossy_rock rock_face_03'.split()
def get(url):
    req = urllib.request.Request(url, headers={'User-Agent':'NeonQuiver-texture-fetch/1.0 (CC0 game textures)'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()

def layer(name):
    folder = ROOT/'textures_src'/name
    if '--fetch' in sys.argv:
        folder.mkdir(exist_ok=True, parents=True)
        catalog = json.loads(get('https://api.polyhaven.com/files/'+name))
        keys = dict(diff='Diffuse', nor='nor_gl', rough='Rough', ao='AO')
        if name == 'slate_floor_02': keys['height']='Displacement'
        for key, asset in keys.items():
            path = folder/(key+'.jpg')
            if not path.exists(): path.write_bytes(get(catalog[asset]['1k']['jpg']['url']))
    def grey(k):
        return Image.open(folder/(k+'.jpg')).convert('L').resize((512,512),Image.Resampling.LANCZOS)
    # Only slate uses displacement. Store it in the unused blue channel.
    height = ImageOps.autocontrast(grey('height'),cutoff=2) if name=='slate_floor_02' else Image.new('L',(512,512),128)
    return Image.open(folder/'diff.jpg'),Image.open(folder/'nor.jpg'),Image.merge('RGB',(grey('ao'),grey('rough'),height))

strips = [Image.new('RGB',(n,n*len(LAYERS))) for n in (1024,1024,512)]
for i,name in enumerate(LAYERS):
    for strip,img in zip(strips,layer(name)):
        assert img.size==(strip.width,strip.width)
        strip.paste(img,(0,i*strip.width))
for strip,key,q in zip(strips,('albedo','normal','orm'),(69,76,78)):
    file=ROOT/'textures'/('garden-'+key+'.webp')
    strip.save(file, quality=q, method=5)
    print(file.name,file.stat().st_size)
