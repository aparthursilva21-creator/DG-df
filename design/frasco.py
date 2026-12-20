# blender -b -P design/frasco.py -- vinho  (ou rose, nude)
import bpy as b,math as m
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene
sc.render.engine='CYCLES';sc.cycles.samples=48;sc.cycles.use_denoising=False
sc.render.film_transparent=True;sc.render.resolution_x=840;sc.render.resolution_y=1200;sc.render.resolution_percentage=100
sc.world=b.data.worlds.new('studio');sc.world.color=(.6,.52,.48)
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
red=mat(shade,{'vinho':(.205,.004,.024),'rose':(.52,.15,.15),'nude':(.66,.33,.24)}[shade],.22)
cap=mat('satin',(.022,.009,.01),.275,.52)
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
cyl(.593,2.18,2.35,.034,cap)
ink=mat('ivoire',(1,.85,.64),.27,.28)
for name,z,w in [('DIONÉSIA',1.31,1.41),('GUARINO',1.052,1.39),('N A I L   L A C Q U E R',.735,.96)]:
 b.ops.object.text_add(location=(0,-.839,z),rotation=(m.pi/2,0,0));o=b.context.object;o.data.body=name
 if z>1:o.data.font=b.data.fonts.load('/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf')
 o.data.align_x='CENTER';o.data.align_y='CENTER';o.data.materials.append(ink);b.context.view_layer.update();o.scale=(w/o.dimensions.x,)*3
def aim(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
for x,y,z,w,h,e in [(-4,-2,4,1.3,7,360),(3,-1,5,.45,6,220),(1,3,5,4,4,430),(-2,0,8,3,2,220),(-1,-5,3,.42,6,60)]:
 b.ops.object.light_add(type='AREA',location=(x,y,z));o=b.context.object;o.data.energy=e;o.data.shape='RECTANGLE';o.data.size=w;o.data.size_y=h;aim(o,(0,0,2))
b.ops.object.camera_add(location=(3.8,-16,5.1));sc.camera=b.context.object;aim(sc.camera,(0,0,2.16));sc.camera.data.lens=114
sc.render.image_settings.file_format='WEBP';sc.render.image_settings.color_mode='RGBA';sc.render.image_settings.quality=96;
import os
sc.render.filepath=os.path.abspath('assets/'+shade+'.webp')
b.ops.render.render(write_still=True)
