"""Blender 5.3 -b --factory-startup --python blender-thorsedla-eyes.py -- <art directory>.
An amber iris centred in the bind-space eyelid frame. No changes to the rig,
the original KTX skin or the moving lids. The outermost ring fades to skin.
"""
import bpy
from pathlib import Path
import sys
import numpy as np

root = Path(sys.argv[sys.argv.index('--')+1])
dest = Path(__file__).resolve().parents[1]/'assets/characters'
bpy.ops.wm.read_factory_settings(use_empty=True)
size = 256
image = bpy.data.images.new('Gullauga', width=size, height=size, alpha=True)
y,x = (np.mgrid[:size,:size]+.5)*(2.32/size)-1.16
r = np.hypot(x,y)
a = np.arctan2(y,x)


def ramp(t,lo,hi):
    s = np.clip((t-lo)/(hi-lo),0.,1.)
    return s*s*(3-2*s)


def mix(base, rgb, t):
    f = t[...,None]
    return base*(1.-f)+np.array(rgb)*f


# Soft, slightly asymmetric cream rim in the shade of a warm upper lid.
col = np.zeros((size,size,3)) + [.065,.022,.008]
col = mix(col, [.93,.75,.49], (1-ramp(r,.91,.97))*(.96-.55*ramp(y,.27,.87)))
q = np.hypot((x+.05)*1.12,y-.013)
col = mix(col,[.033,.008,.004],1-ramp(q,.827,.879))
grain = .88+.064*np.sin(56*a+q*7)+.033*np.sin(111*a-11*q)
band = (.17+.78*ramp(-y,-.51,.73)) * (.34+.64*ramp(q,.53,.73)) * grain
col = mix(col, [.57,.198,.039],band*(1-ramp(q,.745,.818)))
col = mix(col, [.014,.005,.009],1-ramp(q,.522,.596))
col = mix(col,[.34,.26,.22], .28*ramp(y,.2,.65)*(1-ramp(q,.73,.85)))
col = mix(col,[.97,.91,.73],1-ramp(np.hypot(x-.235,y+.354),.048,.084))
col = mix(col,[1.,.992,.921],1-ramp(np.hypot(x+.24,y-.26),.146,.183))
pixels = np.dstack((col,1-ramp(r,1.,1.15))).astype(np.float32)
image.pixels.foreach_set(pixels.ravel())
image.update()
image.filepath_raw = str(dest/'gullauga.png')
image.file_format = 'PNG'
image.save()
image.pack()
bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24)
eye = bpy.context.object
eye.name = 'Þórseðla • auga'
mesh = eye.data
for loop in mesh.loops:
    p = mesh.vertices[loop.vertex_index].co
    mesh.uv_layers.active.data[loop.index].uv = (.5+p.x/2.32,.5+p.z/2.32)
mat = bpy.data.materials.new('Gullauga')
nodes = mat.node_tree.nodes
tex = nodes.new('ShaderNodeTexImage')
tex.image = image
shader = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
shader.inputs['Roughness'].default_value = .18
mat.node_tree.links.new(tex.outputs['Color'], shader.inputs['Base Color'])
eye.data.materials.append(mat)
bpy.ops.object.shade_smooth()
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Gullauga.blend'),compress=True)
