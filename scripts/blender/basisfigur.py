"""
Baut die Basisfigur des Spiels in Blender: Skelett und Körper, passend zu den Gelenkpunkten in
src/characters/Figure.js (Hüfte bei z 0,6, Schulter bei z 1,2, Kopf bei z 1,58).

Aufruf (Blender im Hintergrund, ohne Fenster):
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
      --python scripts/blender/basisfigur.py -- public/models/basisfigur.glb [vorschau.png]

Koordinaten: Blender-Z ist die Höhe. Vorne ist -Y (wird beim Export zu +Z im Spiel).
Die Figur ist etwa 1,95 hoch, wie der Baukasten.

Knochen (Namen wie im Spiel verwendet):
  Huefte (Wurzel) > Bein_L, Bein_R, Wirbel > Kopf, Arm_L, Arm_R

Mesh-Teile, je an genau einem Knochen (Gewicht 1). Die Farben setzt das Spiel je Figur,
die Namen steuern dabei die Zuordnung (Präfix Teil_):
  Teil_Hueft_Hose, Teil_Koerper, Teil_Hals, Teil_Kopf, Teil_Arm_L, Teil_Arm_R,
  Teil_Bein_L, Teil_Bein_R, Teil_Fuss_L, Teil_Fuss_R
Haare, Hüte und Waffen bleiben im Spiel als eigene Objekte, weil es davon viele Varianten gibt.
"""

import sys
import math

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT_GLB = argv[0] if argv else None
OUT_PNG = argv[1] if len(argv) > 1 else None
if not OUT_GLB:
    raise SystemExit('Ausgabedatei fehlt: ... -- <datei.glb> [vorschau.png]')

bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, roughness=0.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*color, 1.0)
    bsdf.inputs['Roughness'].default_value = roughness
    m.diffuse_color = (*color, 1.0)  # Farbe für die Vorschau (Workbench)
    return m


# ---------- Skelett ----------
arm_data = bpy.data.armatures.new('Figur')
rig = bpy.data.objects.new('Figur', arm_data)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
rig.select_set(True)

bpy.ops.object.mode_set(mode='EDIT')
eb = arm_data.edit_bones


def bone(name, head, tail, parent=None):
    b = eb.new(name)
    b.head = Vector(head)
    b.tail = Vector(tail)
    if parent:
        b.parent = eb[parent]
    return b


bone('Huefte', (0, 0, 0.6), (0, 0, 0.9))
bone('Wirbel', (0, 0, 0.9), (0, 0, 1.25), 'Huefte')
bone('Kopf', (0, 0, 1.58), (0, 0, 1.9), 'Wirbel')
bone('Arm_L', (-0.31, 0, 1.2), (-0.31, 0, 0.76), 'Wirbel')
bone('Arm_R', (0.31, 0, 1.2), (0.31, 0, 0.76), 'Wirbel')
bone('Bein_L', (-0.115, 0, 0.6), (-0.115, 0, 0.35), 'Huefte')
bone('Unterbein_L', (-0.115, 0, 0.35), (-0.115, 0, 0.1), 'Bein_L')
bone('Bein_R', (0.115, 0, 0.6), (0.115, 0, 0.35), 'Huefte')
bone('Unterbein_R', (0.115, 0, 0.35), (0.115, 0, 0.1), 'Bein_R')
# Knöchel: dreht den Fuß gegen die Beinbewegung, damit er im Stand flach bleibt
bone('Fuss_L', (-0.115, 0, 0.1), (-0.115, 0, 0.05), 'Unterbein_L')
bone('Fuss_R', (0.115, 0, 0.1), (0.115, 0, 0.05), 'Unterbein_R')
bpy.ops.object.mode_set(mode='OBJECT')


# ---------- Teile ----------
def part(name, kind, loc, dims, bone_name, bevel=0.0, smooth_level=0, rot=(0, 0, 0)):
    """Erzeugt ein Teil, formt es, weich abgerundet, und hängt es an einen Knochen."""
    if kind == 'cube':
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    elif kind == 'cyl':
        bpy.ops.mesh.primitive_cylinder_add(radius=0.5, depth=1, location=loc, vertices=24)
    elif kind == 'sphere':
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.5, location=loc, segments=32, ring_count=20)
    obj = bpy.context.active_object
    obj.name = 'Teil_' + name  # Knochen und Teile haben so verschiedene Namen
    obj.data.name = 'Teil_' + name
    obj.scale = dims
    obj.rotation_euler = rot
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if bevel:
        mod = obj.modifiers.new('Abrunden', 'BEVEL')
        mod.width = bevel
        mod.segments = 3
        bpy.ops.object.modifier_apply(modifier=mod.name)
    if smooth_level:
        mod = obj.modifiers.new('Glätten', 'SUBSURF')
        mod.levels = smooth_level
        mod.render_levels = smooth_level
        bpy.ops.object.modifier_apply(modifier=mod.name)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    vg = obj.vertex_groups.new(name=bone_name)
    vg.add([v.index for v in obj.data.vertices], 1.0, 'REPLACE')
    mod = obj.modifiers.new('Skelett', 'ARMATURE')
    mod.object = rig
    obj.parent = rig
    return obj


# Farben nur für die Vorschau. Im Spiel setzt Figure.js die Farben je Figur.
MAT_PREVIEW = {
    'haut': material('Haut', (0.93, 0.78, 0.62)),
    'hemd': material('Hemd', (0.2, 0.42, 0.78)),
    'hose': material('Hose', (0.22, 0.22, 0.28)),
    'schuh': material('Schuh', (0.14, 0.1, 0.08)),
}

hips = part('Hueft_Hose', 'cube', (0, 0, 0.64), (0.46, 0.27, 0.14), 'Huefte', bevel=0.05)
torso = part('Koerper', 'cyl', (0, 0, 0.98), (0.49, 0.31, 0.56), 'Wirbel')
neck = part('Hals', 'cyl', (0, 0, 1.28), (0.19, 0.19, 0.08), 'Wirbel')
head = part('Kopf', 'sphere', (0, 0, 1.58), (0.6, 0.57, 0.648), 'Kopf', smooth_level=1)
arm_l = part('Arm_L', 'cyl', (-0.31, 0, 0.98), (0.156, 0.156, 0.44), 'Arm_L')
arm_r = part('Arm_R', 'cyl', (0.31, 0, 0.98), (0.156, 0.156, 0.44), 'Arm_R')
leg_l = part('Bein_L', 'cube', (-0.115, 0, 0.475), (0.21, 0.26, 0.25), 'Bein_L', bevel=0.04)
leg_r = part('Bein_R', 'cube', (0.115, 0, 0.475), (0.21, 0.26, 0.25), 'Bein_R', bevel=0.04)
shin_l = part('Unterbein_L', 'cube', (-0.115, 0, 0.225), (0.21, 0.26, 0.25), 'Unterbein_L', bevel=0.04)
shin_r = part('Unterbein_R', 'cube', (0.115, 0, 0.225), (0.21, 0.26, 0.25), 'Unterbein_R', bevel=0.04)
foot_l = part('Fuss_L', 'cube', (-0.115, -0.035, 0.1), (0.22, 0.33, 0.1), 'Fuss_L', bevel=0.04)
foot_r = part('Fuss_R', 'cube', (0.115, -0.035, 0.1), (0.22, 0.33, 0.1), 'Fuss_R', bevel=0.04)

# Vorschau-Farben
for obj, key in [(hips, 'hose'), (torso, 'hemd'), (neck, 'haut'), (head, 'haut'),
                 (arm_l, 'hemd'), (arm_r, 'hemd'), (leg_l, 'hose'), (leg_r, 'hose'),
                 (shin_l, 'hose'), (shin_r, 'hose'), (foot_l, 'schuh'), (foot_r, 'schuh')]:
    obj.data.materials.append(MAT_PREVIEW[key])

# ---------- Gehzyklus ----------
# 24 Bilder = ein Schritt-Paar (links und rechts), also eine Sekunde. Vorne ist -Y.
# Positive Drehung um X schiebt den Fuß nach hinten, negative nach vorne.
scene = bpy.context.scene
scene.render.fps = 24
scene.frame_start = 0
scene.frame_end = 24
rig.animation_data_create()


def key_rot(bone_name, frames):
    pb = rig.pose.bones[bone_name]
    pb.rotation_mode = 'XYZ'
    for frame, deg_or_rad in frames:
        pb.rotation_euler = (deg_or_rad, 0, 0) if bone_name != 'Wirbel' else (0, 0, deg_or_rad)
        pb.keyframe_insert('rotation_euler', frame=frame)


def key_hip(frames):
    # Die lokale Y-Achse des Hüftknochens zeigt nach oben (entlang des Knochens), also wird
    # die Absenkung dort eingetragen und nicht auf der Z-Achse des Pose-Raums.
    pb = rig.pose.bones['Huefte']
    for frame, dz in frames:
        pb.location = (0, dz, 0)
        pb.keyframe_insert('location', frame=frame)


r = math.radians
key_rot('Bein_L', [(0, r(-25)), (12, r(25)), (24, r(-25))])
key_rot('Bein_R', [(0, r(25)), (12, r(-25)), (24, r(25))])
key_rot('Unterbein_L', [(0, 0), (12, 0), (18, r(35)), (24, 0)])
key_rot('Unterbein_R', [(0, 0), (6, r(35)), (12, 0), (24, 0)])
# Fuß = -(Oberschenkel + Unterschenkel): bleibt in der Stand-Phase waagerecht
key_rot('Fuss_L', [(0, r(25)), (6, 0), (12, r(-25)), (18, 0), (24, r(25))])
key_rot('Fuss_R', [(0, r(-25)), (6, 0), (12, r(25)), (18, 0), (24, r(-25))])
# Beine in den Extremstellungen (0, 12, 24) sind schräg, die Hüfte sinkt um cos(25°)·0,6 ≈ 0,055
# ab, damit die Füße am Boden bleiben. Bei senkrechten Beinen (6, 18) steht sie auf Normalhöhe.
key_hip([(0, -0.055), (6, 0), (12, -0.055), (18, 0), (24, -0.055)])
key_rot('Wirbel', [(0, r(3.5)), (12, r(-3.5)), (24, r(3.5))])
rig.animation_data.action.name = 'Gehen'
rig.pose.bones['Huefte'].location = (0, 0, 0)
scene.frame_set(0)

# ---------- Export ----------
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format='GLB',
    use_selection=False,
    export_yup=True,
    export_apply=False,
    export_skins=True,
    export_animations=True,
    export_animation_mode='ACTIONS',
)
print('GLB geschrieben:', OUT_GLB)

# ---------- Vorschau (optional) ----------
if OUT_PNG:
    import numpy as np
    cam_data = bpy.data.cameras.new('Kamera')
    cam = bpy.data.objects.new('Kamera', cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = Vector((2.6, -3.9, 1.6))
    target = Vector((0, 0, 0.95))
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam

    sun_data = bpy.data.lights.new('Sonne', 'SUN')
    sun_data.energy = 3
    sun = bpy.data.objects.new('Sonne', sun_data)
    bpy.context.collection.objects.link(sun)
    sun.rotation_euler = (math.radians(50), 0, math.radians(35))

    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.render.resolution_x = 500
    scene.render.resolution_y = 700
    scene.render.image_settings.file_format = 'PNG'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.color_type = 'MATERIAL'
    scene.display.shading.background_type = 'WORLD'
    scene.world = bpy.data.worlds.new('Welt')
    scene.world.color = (0.9, 0.92, 0.95)

    tiles = []
    for frame in (0, 6, 12, 18):
        scene.frame_set(frame)
        tmp = OUT_PNG + f'.{frame}.png'
        scene.render.filepath = tmp
        bpy.ops.render.render(write_still=True)
        tiles.append(bpy.data.images.load(tmp))
    w, h = tiles[0].size
    arr = np.zeros((h, w * len(tiles), 4), dtype=np.float32)
    for i, img in enumerate(tiles):
        buf = np.empty(w * h * 4, dtype=np.float32)
        img.pixels.foreach_get(buf)
        arr[:, i * w:(i + 1) * w, :] = buf.reshape(h, w, 4)
    sheet = bpy.data.images.new('Gehzyklus', w * len(tiles), h, alpha=True)
    sheet.pixels.foreach_set(arr.ravel())
    sheet.filepath_raw = OUT_PNG
    sheet.file_format = 'PNG'
    sheet.save()
    print('Vorschau geschrieben:', OUT_PNG)
