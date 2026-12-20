# blender -b -P design/frasco.py -- vinho  (ou rose, nude)
import bpy as b,math as m
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene
sc.render.engine='CYCLES';sc.cycles.samples=34;sc.cycles.sample_clamp_indirect=3;sc.cycles.use_denoising=False
sc.render.film_transparent=True;sc.render.resolution_x=990;sc.render.resolution_y=920;sc.render.resolution_percentage=100
sc.world=b.data.worlds.new('studio');sc.world.color=(.43,.36,.31)
def mat(name,c,r=.2,metal=0,glass=0):
 a=b.data.materials.new(name);a.use_nodes=True;p=a.node_tree.nodes.get('Principled BSDF')
 for k,v in [('Base Color',(*c,1)),('Metallic',metal),('Roughness',r),('Transmission Weight',glass),('IOR',1.49),('Coat Weight',.35)]:p.inputs[k].default_value=v
 return a
glass=mat('vidro',(1,.99,.96),.04,0,1);gold=mat('rose',(.88,.52,.32),.19,1);cap=mat('tampa',(.034,.009,.016),.23,.35)
def lathe(profile,material,x=0,z=0,angle=0):
 v=[];f=[]
 for i,(r,h) in enumerate(profile):
  for j in range(96):
   a=m.tau*j/96;v.append((r*m.cos(a),r*m.sin(a),h))
   if i:
    k=i*96+j;l=i*96+(j+1)%96;f.append((k-96,l-96,l,k))
 mesh=b.data.meshes.new('lathe');mesh.from_pydata(v,[],f);o=b.data.objects.new('studio',mesh);sc.collection.objects.link(o);o.data.materials.append(material);o.location=(x,0,z);o.rotation_euler.y=angle
 for p in mesh.polygons:p.use_smooth=True
 mod=o.modifiers.new('smooth','SUBSURF');mod.levels=2;mod.render_levels=2
import sys
shade=sys.argv[-1]
red=mat(shade,{'vinho':(.195,.002,.018),'rose':(.52,.15,.15),'nude':(.66,.33,.24)}[shade],.22)
cap=mat('satin',(.09,.026,.026),.22,.6)
def block(x,y,z,h,r,material):
 b.ops.mesh.primitive_cube_add(location=(0,0,h));o=b.context.object;o.scale=(x,y,z)
 b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 o.data.materials.append(material)
 mod=o.modifiers.new('round','BEVEL');mod.width=r;mod.segments=12
 for p in o.data.polygons:p.use_smooth=True
 o.modifiers.new('normals','WEIGHTED_NORMAL')
block(1.13,.835,.995,1,.285,glass)
block(1.022,.74,.817,1.075,.32,red)
def cyl(r,z,h,edge,material):
 lathe([(0,z),(r-edge,z),(r,z),(r,z+edge),(r,z+h-edge),(r,z+h),(r-edge,z+h),(0,z+h)],material)
cyl(.52,1.89,.25,.035,glass)
cyl(.59,2.045,.14,.01,gold)
cyl(.568,2.18,2.19,.044,cap)
# Fine fluting around the cap
for j in range(108):
 a=m.tau*j/108
 b.ops.mesh.primitive_cylinder_add(vertices=10,radius=.016,depth=2.105,location=(.56*m.cos(a),.56*m.sin(a),3.275))
 o=b.context.object;o.data.materials.append(cap)
 for p in o.data.polygons:p.use_smooth=True
cyl(.567,4.33,.025,.009,gold)

ink=mat('ivoire',(1,.85,.64),.27,.28)
for name,z,w in [('DIONÉSIA',1.31,1.41),('GUARINO',1.052,1.39),('N A I L   L A C Q U E R',.735,.96)]:
 b.ops.object.text_add(location=(0,-.839,z),rotation=(m.pi/2,0,0));o=b.context.object;o.data.body=name
 if z>1:o.data.font=b.data.fonts.load('/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf')
 o.data.align_x='CENTER';o.data.align_y='CENTER';o.data.materials.append(ink);b.context.view_layer.update();o.scale=(w/o.dimensions.x,)*3
def aim(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()

def plaster(name,color):
 a=mat(name,color,.84)
 nodes=a.node_tree.nodes;links=a.node_tree.links;bs=nodes.get('Principled BSDF')
 bs.inputs['Coat Weight'].default_value=0
 noise=nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=144
 bump=nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.36;bump.inputs['Distance'].default_value=.018
 links.new(noise.outputs['Fac'],bump.inputs['Height']);links.new(bump.outputs['Normal'],bs.inputs['Normal'])
 return a
stone=plaster('Travertino',(.78,.577,.446))
cyl(2.68,-1.7,1.7,.045,stone)
# Preserve studio reflections while exposing only the bottle to the camera.
next(obj for obj in sc.objects if obj.active_material == stone).visible_camera=False
b.context.object.location.x=-.35
wall=plaster('Argila',(.81,.54,.412))
b.ops.mesh.primitive_plane_add(size=80,location=(0,4,2),rotation=(m.pi/2,0,0))
b.context.object.data.materials.append(wall)
b.context.object.visible_camera=False
# Studio flags casting diagonal shadows on the wall
for x,z,width in [(-4,4,.8),(-2,6,.19),(2,7,1.1)]:
 b.ops.mesh.primitive_cube_add(location=(x,2,z));o=b.context.object;o.scale=(width,.04,9);o.rotation_euler.y=.75;o.visible_camera=False;o.visible_glossy=False
for x,y,z,w,h,e in [(-6,-4,7,1.5,1.5,1920),(4,-.5,4,.6,6,170),(-4,-1,3,.56,5,95),(1,3,5,3,3,190)]:
 b.ops.object.light_add(type='AREA',location=(x,y,z));o=b.context.object;o.data.energy=e;o.data.shape='RECTANGLE';o.data.size=w;o.data.size_y=h;aim(o,(0,0,2))
b.ops.object.camera_add(location=(-3.5,-16,4.48));sc.camera=b.context.object;aim(sc.camera,(0,0,2.02));sc.camera.data.lens=83
sc.render.image_settings.file_format='WEBP';sc.render.image_settings.color_mode='RGBA';sc.render.image_settings.quality=91
import os
sc.render.filepath=os.path.abspath('assets/studio-'+shade+'.webp')
# Edge-preserving studio composite
sc.use_nodes=True
nodes=sc.node_tree.nodes
denoise=nodes.new('CompositorNodeBilateralblur')
denoise.iterations=2
denoise.sigma_color=.18
denoise.sigma_space=2.5
for socket in denoise.inputs:
 sc.node_tree.links.new(nodes.get('Render Layers').outputs['Image'],socket)
sc.node_tree.links.new(denoise.outputs[0],nodes.get('Composite').inputs[0])
b.ops.render.render(write_still=True)
