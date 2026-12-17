"""Photorealism bake, step 2 of 3 (PHOTOREALISM.md): bake the section's light in Blender Cycles.

    blender --background --python tools/photoreal/bake.py -- [--samples 256] [--quick] [--cpu] [--dir build/photoreal]

Needs Blender 4.2 or later. Reads build/photoreal/section.glb and section.json (tools/photoreal/export_section.cjs),
writes build/photoreal/bake.npz and bake.json. tools/photoreal/pack.py turns those into baked/garden/.

What is baked. The sun's first hit is drawn live by the game, so it must not be in the data; everything else must:
    sky      light from the sky, every bounce
    sunind   light from the sun after its first bounce  (the Indirect pass of a sun-only bake)
    local    the lights inside the manor, every bounce
Light transport is linear, so each part is baked with a plain white light and pack.py applies the game's colours and
strengths afterwards: changing the sun colour or the sky level needs a re-pack, not a re-bake.

Two images are filled per part:
    lm      2048 x 2048. Chart quads of the real geometry in the upper-left three quarters, and in the lower-left
            quarter the ground seen from above (a plane 12 cm over the ground that rays do not see).
    probes  both probe grids as ambient cubes: six tiny quads per probe, one texel each, that rays do not see.
One spare probe texel holds an up-facing quad far above the scene: the open-sky level pack.py calibrates against.

Game axes are x, y up, z; Blender's are x, -z, y.
"""
import bpy, bmesh, json, math, os, sys, time
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def opt(name, default=None, flag=False):
    if name not in argv: return default
    return True if flag else argv[argv.index(name) + 1]
DIR = opt('--dir', 'build/photoreal')
QUICK = opt('--quick', False, True)
SAMPLES = int(opt('--samples', 32 if QUICK else 256))
USE_CPU = opt('--cpu', False, True)
DEVICE = opt('--device', '')

S = json.load(open(os.path.join(DIR, 'section.json')))
ATLAS, GROUND_PX = S['layout']['atlas'], S['layout']['groundPx']
PW, PH, PD = S['probeSize']                 # probe texture: width, rows per layer, layers
B = lambda p: Vector((p[0], -p[2], p[1]))   # game point or direction -> Blender

# ---------- scene ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(DIR, 'section.glb'))
scene = bpy.context.scene
obj = {o.name: o for o in scene.objects if o.type == 'MESH'}
for need in ('charts', 'solid'):
    if need not in obj: raise SystemExit('section.glb has no "%s" object' % need)

scene.render.engine = 'CYCLES'
cy = scene.cycles
cy.samples = SAMPLES; cy.use_adaptive_sampling = False; cy.use_denoising = False
cy.max_bounces = 8; cy.diffuse_bounces = 8; cy.glossy_bounces = 0; cy.transmission_bounces = 4; cy.transparent_max_bounces = 16
cy.caustics_reflective = False; cy.caustics_refractive = False; cy.sample_clamp_indirect = 0
device = 'CPU'
if not USE_CPU:
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        for kind in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI', 'METAL'):
            try: prefs.compute_device_type = kind
            except TypeError: continue
            prefs.get_devices()
            gpus = [d for d in prefs.devices if d.type == kind and DEVICE in d.name]
            if gpus:
                for d in prefs.devices: d.use = d.type == kind and DEVICE in d.name
                cy.device = 'GPU'; device = kind + ': ' + ', '.join(d.name for d in gpus); break
    except Exception as e:
        print('GPU setup failed, using the CPU:', e)
print('photoreal bake: Blender %s, %d samples, device %s' % (bpy.app.version_string, SAMPLES, device))

# ---------- images and materials ----------
def image(name, w, h):
    im = bpy.data.images.new(name, w, h, alpha=False, float_buffer=True)
    im.colorspace_settings.name = 'Non-Color'
    return im
IMG = {'lm': image('lm', ATLAS, ATLAS), 'probes': image('probes', PW, PH * PD)}

def material(name, kind, target=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    col = nt.nodes.new('ShaderNodeVertexColor')            # empty layer name: the mesh's render colour attribute
    dif = nt.nodes.new('ShaderNodeBsdfDiffuse')
    if kind == 'white': dif.inputs['Color'].default_value = (0.8, 0.8, 0.8, 1)
    else: nt.links.new(col.outputs['Color'], dif.inputs['Color'])
    shader = dif
    if kind == 'paper':
        # Two skins per shoji panel. Pass light through the outer skin and
        # scatter it on the inner skin to soften the lattice projection.
        tr = nt.nodes.new('ShaderNodeBsdfTransparent')
        trans = nt.nodes.new('ShaderNodeBsdfTranslucent')
        nt.links.new(col.outputs['Color'], trans.inputs['Color'])
        mix = nt.nodes.new('ShaderNodeMixShader'); mix.inputs[0].default_value = 0.62
        nt.links.new(dif.outputs[0], mix.inputs[1]); nt.links.new(trans.outputs[0], mix.inputs[2])
        sides = nt.nodes.new('ShaderNodeMixShader')
        nt.links.new(nt.nodes.new('ShaderNodeNewGeometry').outputs['Backfacing'], sides.inputs[0])
        nt.links.new(tr.outputs[0], sides.inputs[1]); nt.links.new(mix.outputs[0], sides.inputs[2])
        # The diffuse bake needs a visible receiver even on the pass-through side.
        receiver = nt.nodes.new('ShaderNodeMixShader')
        nt.links.new(nt.nodes.new('ShaderNodeLightPath').outputs['Is Camera Ray'], receiver.inputs[0])
        nt.links.new(sides.outputs[0], receiver.inputs[1]); nt.links.new(dif.outputs[0], receiver.inputs[2])
        shader = receiver
    if kind == 'cards':                                    # blossom cards: about half of each card is petals
        tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mix = nt.nodes.new('ShaderNodeMixShader'); mix.inputs[0].default_value = 0.5
        nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(dif.outputs[0], mix.inputs[2]); shader = mix
    if kind == 'glow':                                     # lantern paper and embers: unlit-looking in daylight, a little light
        em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Strength'].default_value = 0.0
        nt.links.new(col.outputs['Color'], em.inputs['Color'])
        add = nt.nodes.new('ShaderNodeAddShader'); nt.links.new(dif.outputs[0], add.inputs[0]); nt.links.new(em.outputs[0], add.inputs[1]); shader = add
    nt.links.new(shader.outputs[0], out.inputs['Surface'])
    if target:
        tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = IMG[target]; nt.nodes.active = tex; tex.select = True
    return m
def assign(o, m):
    o.data.materials.clear(); o.data.materials.append(m)
assign(obj['charts'], material('charts', 'colour', 'lm'))
if 'paper' in obj: assign(obj['paper'], material('paper', 'paper', 'lm'))
assign(obj['solid'], material('solid', 'colour'))
if 'cards' in obj: assign(obj['cards'], material('cards', 'cards'))
if 'glow' in obj: assign(obj['glow'], material('glow', 'glow'))

def unseen(o):   # a bake target that takes no part in the light transport
    # Cycles needs camera visibility to evaluate the receiver during baking.
    o.visible_camera = True
    for k in ('visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_volume_scatter', 'visible_shadow'):
        setattr(o, k, False)

def mesh_object(name, verts, faces, uvs, mat):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    layer = me.uv_layers.new(name='UVMap')
    layer.data.foreach_set('uv', np.asarray(uvs, dtype=np.float32).ravel())
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o); assign(o, mat); unseen(o)
    return o

# the ground from above: one quad 12 cm over the ground, in the lower-left quarter of the lightmap
G = S['ground']; g0, g1, q = (G['x0'], G['z0']), (G['x0'] + G['size'], G['z0'] + G['size']), GROUND_PX / ATLAS
gv = [B((g0[0], 0.12, g0[1])), B((g1[0], 0.12, g0[1])), B((g1[0], 0.12, g1[1])), B((g0[0], 0.12, g1[1]))]
ground = mesh_object('ground', gv, [(3, 2, 1, 0)], [(0, q), (q, q), (q, 0), (0, 0)], material('ground', 'white', 'lm'))
# face (3,2,1,0) winds so its normal is +Z in Blender (up); uv follows the same corner order: v grows with game z
if ground.data.polygons[0].normal.z < 0:
    raise SystemExit('ground plane faces down')

# probes: six 6 cm quads per probe (+x -x +y -y +z -z in game axes), each mapped inside one texel of the probe image
AX = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]
pv, pf, puv = [], [], []
def probe_quad(p, n, px, py, size=0.03):
    n = B(n); t = Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0))
    a = n.cross(t).normalized(); b = n.cross(a).normalized(); c = B(p); i = len(pv)
    quad = [c - a * size - b * size, c + a * size - b * size, c + a * size + b * size, c - a * size + b * size]
    if (quad[1] - quad[0]).cross(quad[2] - quad[0]).dot(n) < 0: quad.reverse()
    pv.extend(quad); pf.append((i, i + 1, i + 2, i + 3))
    for du, dv in ((-.3, -.3), (.3, -.3), (.3, .3), (-.3, .3)): puv.append(((px + .5 + du) / PW, (py + .5 + dv) / (PH * PD)))
row0 = 0
for key in ('ext', 'int'):
    P = S['probes'][key]; nx, ny, nz = P['n']
    for iy in range(ny):
        for iz in range(nz):
            for ix in range(nx):
                p = (P['o'][0] + ix * P['cell'][0], P['o'][1] + iy * P['cell'][1], P['o'][2] + iz * P['cell'][2])
                for f in range(6): probe_quad(p, AX[f], f * nx + ix, iy * PH + row0 + iz)
    row0 += nz
CAL = (PW - 1, 0)   # the spare texel right of the exterior grid's first row: open sky, 150 m up
if 6 * S['probes']['ext']['n'][0] >= PW: raise SystemExit('no spare probe texel for the sky calibration')
probe_quad((0, 150, 195), (0, 1, 0), CAL[0], CAL[1], size=0.5)
probes = mesh_object('probes', pv, pf, puv, material('probes', 'white', 'probes'))

# ---------- lights ----------
world = bpy.data.worlds.new('sky'); scene.world = world; world.use_nodes = True
wn = world.node_tree; wn.nodes.clear()
w_out = wn.nodes.new('ShaderNodeOutputWorld'); w_bg = wn.nodes.new('ShaderNodeBackground'); w_sky = wn.nodes.new('ShaderNodeTexSky')
sd = B(S['sun']['dir']).normalized()
try:
    # a clear-sky model with the sun disc off (the sun is its own lamp); pack.py scales the result to the game's sky level
    w_sky.sky_type = 'NISHITA' if 'NISHITA' in [e.identifier for e in w_sky.bl_rna.properties['sky_type'].enum_items] else w_sky.sky_type
    w_sky.sun_disc = False
    w_sky.sun_elevation = math.asin(max(-1, min(1, sd.z)))
    w_sky.sun_rotation = math.atan2(sd.x, sd.y)
    wn.links.new(w_sky.outputs[0], w_bg.inputs['Color'])
except Exception as e:
    print('sky model unavailable (%s): using a flat sky' % e)
    w_bg.inputs['Color'].default_value = (0.55, 0.7, 1.0, 1)
wn.links.new(w_bg.outputs[0], w_out.inputs['Surface'])

sun_data = bpy.data.lights.new('sun', 'SUN'); sun_data.energy = 1.0; sun_data.color = (1, 1, 1); sun_data.angle = math.radians(0.53)
sun = bpy.data.objects.new('sun', sun_data); scene.collection.objects.link(sun)
sun.rotation_euler = sd.to_track_quat('Z', 'Y').to_euler()      # a sun lamp shines along its -Z

local = []
for L in S['lights']:
    d = bpy.data.lights.new('local', 'POINT'); d.energy = 4 * math.pi * L['r'] ** 2 * 0.1; d.color = (1, 1, 1); d.shadow_soft_size = 0.08
    o = bpy.data.objects.new('local', d); o.location = B(L['p']); scene.collection.objects.link(o); local.append(o)

def lights(sky, sunlight, locals_):
    w_bg.inputs['Strength'].default_value = 1.0 if sky else 0.0
    sun.hide_render = not sunlight
    for o in local: o.hide_render = not locals_

# ---------- bake ----------
bake = scene.render.bake
bake.margin = 0; bake.use_clear = False; bake.use_selected_to_active = False
try: bake.target = 'IMAGE_TEXTURES'
except Exception: pass
def read(im):
    a = np.empty(im.size[0] * im.size[1] * 4, dtype=np.float32); im.pixels.foreach_get(a)
    return a.reshape(im.size[1], im.size[0], 4)[:, :, :3].copy()     # row 0 is v = 0
def clear(im):
    im.pixels.foreach_set(np.zeros(im.size[0] * im.size[1] * 4, dtype=np.float32)); im.update()
def bake_all(passes):
    for im in IMG.values(): clear(im)
    for o in (obj['charts'], obj.get('paper'), ground, probes):
        if o is None: continue
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type='DIFFUSE', pass_filter=passes, margin=0, use_clear=False)
    return read(IMG['lm']), read(IMG['probes'])

out, timing, t_all = {}, {}, time.time()
def part(name, sky, sunlight, locals_, passes):
    t = time.time(); lights(sky, sunlight, locals_)
    lm, pr = bake_all(passes); timing[name] = round(time.time() - t, 1)
    print('baked %-10s %6.1f s' % (name, timing[name])); sys.stdout.flush()
    return lm, pr
both = {'DIRECT', 'INDIRECT'}
lm_sky, pr_sky = part('sky', True, False, False, both)
lm_sun, pr_sun = part('sun-indirect', False, True, False, {'INDIRECT'})   # the sun after its first bounce only
if local: lm_loc, pr_loc = part('local', False, False, True, both)
else: lm_loc, pr_loc = np.zeros_like(lm_sky), np.zeros_like(pr_sky)

# A Diffuse bake without Colour is the light leaving a white surface: irradiance / pi. Stored as that; pack.py converts.
h16 = lambda a: np.clip(a, 0, 6.0e4).astype(np.float16)
np.savez_compressed(os.path.join(DIR, 'bake.npz'),
    lm_sky=h16(lm_sky), lm_sunind=h16(lm_sun), lm_local=h16(lm_loc),
    pr_sky=h16(pr_sky), pr_sunind=h16(pr_sun), pr_local=h16(pr_loc))
json.dump({'blender': bpy.app.version_string, 'device': device, 'samples': SAMPLES, 'seconds': timing, 'total': round(time.time() - t_all, 1),
           'layout': S['layout']['hash'], 'calibration': list(CAL), 'sunStrength': 1.0, 'localEnergyPerR2': 0.1},
          open(os.path.join(DIR, 'bake.json'), 'w'))
print('photoreal bake done in %.0f s -> %s' % (time.time() - t_all, os.path.join(DIR, 'bake.npz')))
