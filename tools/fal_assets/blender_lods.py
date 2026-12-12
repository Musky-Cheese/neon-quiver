"""Run only via build_asset.py inside a headless Blender process."""
import json
import math
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix, Vector

src, dst, cfg = sys.argv[sys.argv.index('--') + 1:]
config = json.loads(cfg)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path(src).resolve()), merge_vertices=True)
objects = [o for o in bpy.context.scene.objects if o.type == 'MESH']
if len(objects) != 1 or not objects[0].data.uv_layers:
    raise ValueError('Expected one UV-mapped shell')
obj = objects[0]
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
mesh = obj.data
# Bake the imported node hierarchy before measuring. Blender Z is game Y.
mesh.transform(Matrix.Rotation(math.radians(config['yaw']), 4, 'Z') @ obj.matrix_world)
obj.parent = None
obj.matrix_world = Matrix.Identity(4)
mesh.materials.clear()
bm = bmesh.new()
bm.from_mesh(mesh)
bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=1e-6)
bmesh.ops.dissolve_degenerate(bm, edges=list(bm.edges), dist=1e-7)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
bmesh.ops.triangulate(bm, faces=list(bm.faces))
bm.to_mesh(mesh)
bm.free()
mesh.validate()
mesh.update()
bpy.context.view_layer.update()
lo, hi = (Vector([f(axis) for axis in zip(*obj.bound_box)]) for f in (min, max))
w, h, d = config['meters']
scale = [a / b for a,b in zip((w,d,h),hi-lo)]
if max(scale) > min(scale)*1.6:
    raise ValueError('Check upright axis and yaw before fitting a collider')
pivot = Vector(((hi.x+lo.x)*.5, (hi.y+lo.y)*.5, lo.z))
mesh.transform(Matrix.Diagonal(Vector((*scale, 1))) @ Matrix.Translation(-pivot))
mesh.update()
# Preserve corner normals and seam vertices for the UV-aware simplifier.
obj.name = mesh.name = 'Source'
# At long range, collapse across UV seams to keep silhouettes within the budget.
for i, goal in enumerate(config['triangles'][1:], 1):
    nxt = obj.copy()
    nxt.data = obj.data.copy()
    bpy.context.collection.objects.link(nxt)
    bpy.ops.object.select_all(action='DESELECT')
    nxt.select_set(True)
    bpy.context.view_layer.objects.active = nxt
    mod = nxt.modifiers.new('Distance', 'DECIMATE')
    mod.ratio = min(1, goal / len(nxt.data.polygons))
    mod.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    nxt.name = nxt.data.name = 'LOD'+str(i)
    obj = nxt
bpy.ops.export_scene.gltf(filepath=str(Path(dst).resolve()), export_format='GLB',
    export_yup=True, export_animations=False, export_skins=False, export_morph=False,
    export_materials='NONE', export_texcoords=True, export_normals=True, export_apply=True)
