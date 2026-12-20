"""
Baut die Basisfigur des Spiels in Blender: Skelett, Körper und austauschbare Teile.

Aufruf (Blender im Hintergrund, ohne Fenster):
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
      --python scripts/blender/basisfigur.py -- public/models/basisfigur.glb [vorschau.png]

Die Figur ist etwa 1,6 Einheiten hoch (Füße bei z = 0, Scheitel bei z ~ 1,6). Die Teile sind eigene
Objekte mit Namen, damit das Spiel Köpfe, Frisuren und Rüstungen einzeln ein- und ausblenden kann:
  Kopf, Haare, Koerper, Ruestung_Brust, Arm_L, Arm_R, Bein_L, Bein_R, Stiefel_L, Stiefel_R
Jedes Teil hängt an genau einem Knochen (Gewicht 1). Knochen: Huefte, Wirbel, Kopf, Arm_L,
Arm_R, Bein_L, Bein_R.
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


def material(name, color, roughness=0.55):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*color, 1.0)
    bsdf.inputs['Roughness'].default_value = roughness
    m.diffuse_color = (*color, 1.0)  # Farbe für die Vorschau (Workbench)
    return m


MAT = {
    'haut': material('Haut', (0.93, 0.78, 0.62)),
    'haare': material('Haare', (0.32, 0.2, 0.12)),
    'hemd': material('Hemd', (0.2, 0.42, 0.78)),
    'hose': material('Hose', (0.22, 0.22, 0.28)),
    'stiefel': material('Stiefel', (0.14, 0.1, 0.08)),
    'ruestung': material('Ruestung', (0.72, 0.74, 0.8), roughness=0.3),
}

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


bone('Huefte', (0, 0, 0.78), (0, 0, 0.9))
bone('Wirbel', (0, 0, 0.9), (0, 0, 1.25), 'Huefte')
bone('Kopf', (0, 0, 1.25), (0, 0, 1.6), 'Wirbel')
bone('Arm_L', (0.3, 0, 1.2), (0.32, 0, 0.82), 'Wirbel')
bone('Arm_R', (-0.3, 0, 1.2), (-0.32, 0, 0.82), 'Wirbel')
bone('Bein_L', (0.13, 0, 0.8), (0.13, 0, 0.05), 'Huefte')
bone('Bein_R', (-0.13, 0, 0.8), (-0.13, 0, 0.05), 'Huefte')
bpy.ops.object.mode_set(mode='OBJECT')


# ---------- Teile ----------
def part(name, kind, loc, dims, bone_name, mat):
    """Erzeugt ein Teil, skaliert es, setzt Material, Gewicht und Armature-Modifier."""
    if kind == 'cube':
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    elif kind == 'cyl':
        bpy.ops.mesh.primitive_cylinder_add(radius=0.5, depth=1, location=loc, vertices=20)
    elif kind == 'sphere':
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.5, location=loc, segments=24, ring_count=16)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.name = name
    obj.scale = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(MAT[mat])
    for poly in obj.data.polygons:
        poly.use_smooth = True
    vg = obj.vertex_groups.new(name=bone_name)
    vg.add([v.index for v in obj.data.vertices], 1.0, 'REPLACE')
    mod = obj.modifiers.new('Skelett', 'ARMATURE')
    mod.object = rig
    obj.parent = rig
    return obj


part('Bein_L', 'cyl', (0.13, 0, 0.42), (0.18, 0.18, 0.75), 'Bein_L', 'hose')
part('Bein_R', 'cyl', (-0.13, 0, 0.42), (0.18, 0.18, 0.75), 'Bein_R', 'hose')
part('Stiefel_L', 'cube', (0.13, 0.02, 0.07), (0.2, 0.28, 0.16), 'Bein_L', 'stiefel')
part('Stiefel_R', 'cube', (-0.13, 0.02, 0.07), (0.2, 0.28, 0.16), 'Bein_R', 'stiefel')
part('Koerper', 'cube', (0, 0, 1.07), (0.44, 0.26, 0.4), 'Wirbel', 'hemd')
part('Arm_L', 'cyl', (0.32, 0, 1.01), (0.13, 0.13, 0.44), 'Arm_L', 'hemd')
part('Arm_R', 'cyl', (-0.32, 0, 1.01), (0.13, 0.13, 0.44), 'Arm_R', 'hemd')
part('Kopf', 'sphere', (0, 0, 1.46), (0.2, 0.2, 0.22), 'Kopf', 'haut')
part('Haare', 'sphere', (0, 0, 1.55), (0.215, 0.215, 0.13), 'Kopf', 'haare')
# Austauschbare Rüstung: liegt über dem Hemd und kann im Spiel ausgeblendet werden.
part('Ruestung_Brust', 'cube', (0, 0, 1.07), (0.5, 0.3, 0.44), 'Wirbel', 'ruestung')

# ---------- Export ----------
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format='GLB',
    use_selection=False,
    export_yup=True,
    export_apply=False,
    export_skins=True,
    export_animations=False,
)
print('GLB geschrieben:', OUT_GLB)

# ---------- Vorschau (optional) ----------
if OUT_PNG:
    cam_data = bpy.data.cameras.new('Kamera')
    cam = bpy.data.objects.new('Kamera', cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = Vector((2.3, -3.3, 1.5))
    target = Vector((0, 0, 0.85))
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = cam

    sun_data = bpy.data.lights.new('Sonne', 'SUN')
    sun_data.energy = 3
    sun = bpy.data.objects.new('Sonne', sun_data)
    bpy.context.collection.objects.link(sun)
    sun.rotation_euler = (math.radians(50), 0, math.radians(35))

    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.render.resolution_x = 800
    scene.render.resolution_y = 1000
    scene.render.image_settings.file_format = 'PNG'
    scene.render.filepath = OUT_PNG
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.color_type = 'MATERIAL'
    scene.display.shading.background_type = 'WORLD'
    scene.world = bpy.data.worlds.new('Welt')
    scene.world.color = (0.9, 0.92, 0.95)
    bpy.ops.render.render(write_still=True)
    print('Vorschau geschrieben:', OUT_PNG)
