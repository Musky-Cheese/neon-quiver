"""blender --background --factory-startup --python tools/blender_capture.py -- outdir files..."""
import bpy
import numpy as np
import sys
from pathlib import Path

args=sys.argv[sys.argv.index('--')+1:]
dest=Path(args[0])
dest.mkdir(exist_ok=True,parents=True)
for f in map(Path,args[1:]):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc=bpy.context.scene
    op={'.fbx':bpy.ops.import_scene.fbx, '.glb':bpy.ops.import_scene.gltf,
        '.gltf':bpy.ops.import_scene.gltf, '.bvh':bpy.ops.import_anim.bvh}[f.suffix.lower()]
    opts={'update_scene_fps':True} if f.suffix.lower()=='.bvh' else {}
    op(filepath=str(f.resolve()),**opts)
    arm=max((o for o in sc.objects if o.type=='ARMATURE'),key=lambda o:len(o.pose.bones))
    anim=arm.animation_data
    if not anim or not bpy.data.actions:
        raise ValueError(f'Expected an animated armature in {f}')
    for track in anim.nla_tracks:
        track.mute=True
    for idx,a in enumerate(bpy.data.actions):
        anim.action=a
        if hasattr(a,'slots') and a.slots:
            anim.action_slot=a.slots[0]
        first,last=map(round,a.frame_range)
        samples={b.name:[] for b in arm.pose.bones}
        for frame in range(first,last+1):
            sc.frame_set(frame)
            for b in arm.pose.bones:
                x,y,z=arm.matrix_world@b.head
                samples[b.name].append((x,z,-y))
        path=dest/f'{f.stem}_{idx}.npz'
        np.savez_compressed(path,fps=sc.render.fps/sc.render.fps_base,**samples)
        print('Exported',path,a.name,len(samples),first,last)

