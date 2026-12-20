# blender -b -P design/frasco.py -- vinho  (ou rose, nude)
import bpy as b,math as m
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene
sc.render.engine='CYCLES';sc.cycles.samples=80;sc.cycles.sample_clamp_indirect=3;sc.cycles.use_denoising=False
sc.render.film_transparent=True;sc.render.resolution_x=650;sc.render.resolution_y=1100;sc.render.resolution_percentage=100
sc.world=b.data.worlds.new('studio');sc.world.color=(.29,.16,.13)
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
red=mat(shade,{'vinho':(.129,.0001,.012),'rose':(.52,.15,.15),'nude':(.66,.33,.24)}[shade],.22)
cap=mat('satin',(.94,.43,.25),.105,1)
def block(x,y,z,h,r,material):
 b.ops.mesh.primitive_cube_add(location=(0,0,h));o=b.context.object;o.scale=(x,y,z)
 b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 o.data.materials.append(material)
 mod=o.modifiers.new('round','BEVEL');mod.width=r;mod.segments=12
 for p in o.data.polygons:p.use_smooth=True
 o.modifiers.new('normals','WEIGHTED_NORMAL')
block(1.06,.835,1.18,1.18,.225,glass)
block(.94,.74,.947,1.29,.25,red)
def cyl(r,z,h,edge,material):
 lathe([(0,z),(r-edge,z),(r,z),(r,z+edge),(r,z+h-edge),(r,z+h),(r-edge,z+h),(0,z+h)],material)
cyl(.52,2.3,.16,.035,glass)
cyl(.56,2.4,1.77,.041,cap)
ink=mat('ivoire',(1,.65,.38),.26,.32)
for name,x,z,w in [('D',-.068,1.7,.337),('G',.081,1.65,.312),('DIONÉSIA',0,1.284,1.11),('GUARINO',0,1.065,1.09)]:
 b.ops.object.text_add(location=(x,-.839,z),rotation=(m.pi/2,0,0));o=b.context.object;o.data.body=name
 o.data.font=b.data.fonts.load('/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf')
 o.data.align_x='CENTER';o.data.align_y='CENTER';o.data.materials.append(ink);b.context.view_layer.update();o.scale=(w/o.dimensions.x,)*3
def aim(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()

# Tall softboxes reflected in the copper and glass
for x,y,z,w,h,e in [(-6,-4,7,3,5,1150),(4,-.5,4,2.1,6,330),(-4,-1,3,.56,5,95),(1,3,5,3,3,340),(-.45,-6,3,.5,7,20),(4,-3,3,.38,6,145)]:
 b.ops.object.light_add(type='AREA',location=(x,y,z));o=b.context.object;o.data.energy=e;o.data.shape='RECTANGLE';o.data.size=w;o.data.size_y=h;aim(o,(0,0,2))
# Diffuse bounce around the clear base, and dark studio flag on the cap
for y,z,w,h,color in [(0,-1,8,8,(.66,.48,.38)),(-3,3.6,.68,1.8,(.003,.001,.001))]:
 b.ops.mesh.primitive_plane_add(size=2,location=(0,y,z),rotation=(m.pi/2 if y else 0,0,0))
 o=b.context.object;o.scale=(w,h,1);o.visible_camera=False;o.visible_shadow=False
 finish=mat('studio',color,1)
 finish.node_tree.nodes.get('Principled BSDF').inputs['Coat Weight'].default_value=0
 o.data.materials.append(finish)
b.ops.object.camera_add(location=(-3.5,-16,-.54));sc.camera=b.context.object;aim(sc.camera,(0,0,2.02));sc.camera.data.lens=108;sc.camera.data.sensor_fit='VERTICAL';sc.camera.data.sensor_height=34
sc.render.image_settings.file_format='WEBP';sc.render.image_settings.color_mode='RGBA';sc.render.image_settings.quality=96
import os
sc.render.filepath=os.path.abspath('assets/frasco-'+shade+'.webp')
# Edge-preserving studio composite
sc.use_nodes=True
nodes=sc.node_tree.nodes
denoise=nodes.new('CompositorNodeBilateralblur')
denoise.iterations=3
denoise.sigma_color=.35
denoise.sigma_space=2.5
for socket in denoise.inputs:
 sc.node_tree.links.new(nodes.get('Render Layers').outputs['Image'],socket)
sc.node_tree.links.new(denoise.outputs[0],nodes.get('Composite').inputs[0])
b.ops.render.render(write_still=True)
