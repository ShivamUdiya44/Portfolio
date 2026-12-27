"""Builds and renders the portfolio intro.

blender -b -P scene.py -- --tex DIR --font FILE --out DIR [--quality preview|final]
                          [--frames 1,30,60] [--range 1-210] [--save FILE.blend]
"""
import argparse
import math
import os
import random
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

ap = argparse.ArgumentParser()
ap.add_argument("--tex", required=True)
ap.add_argument("--font", required=True)
ap.add_argument("--out", required=True)
ap.add_argument("--quality", default="preview")
ap.add_argument("--frames")
ap.add_argument("--range", default="1-210")
ap.add_argument("--save")
ap.add_argument("--portrait", action="store_true", help="720x1280 cut for phones")
A = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])

FPS, END = 30, 210
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = FPS
scene.frame_start, scene.frame_end = 1, END
FONT = bpy.data.fonts.load(os.path.abspath(A.font))


# ---------- helpers ----------
def link(obj):
    scene.collection.objects.link(obj)
    return obj


def material(name, color, metallic=1.0, rough=0.3, emit=None, strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = strength
    return m, b


def key(owner, path, pairs):
    """Keyframe a property: pairs of (frame, value)."""
    for f, v in pairs:
        setattr(owner, path, v)
        owner.keyframe_insert(path, frame=f)


def visible(obj, first, last=END + 1):
    for f, hidden in ((0, True), (first, False), (last, True)):
        obj.hide_render = hidden
        obj.keyframe_insert("hide_render", frame=f)


def boxes(name, items, mat, bevel=0.02):
    """One mesh containing many boxes: items of (centre, size, rotation or None)."""
    verts, faces = [], []
    for c, s, r in items:
        n = len(verts)
        for x, y, z in ((-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1),
                        (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)):
            v = Vector((x * s[0] / 2, y * s[1] / 2, z * s[2] / 2))
            if r:
                v = r @ v
            verts.append(v + Vector(c))
        faces += [tuple(n + i for i in f) for f in
                  ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.materials.append(mat)
    ob = link(bpy.data.objects.new(name, me))
    if bevel:
        b = ob.modifiers.new("bevel", "BEVEL")
        b.width, b.segments = bevel, 2
    return ob


def text(body, size, loc, mat, rot=(math.pi / 2, 0, 0), align="CENTER", depth=0.1, spacing=1.0):
    c = bpy.data.curves.new(body, "FONT")
    c.body, c.size, c.font = body, size, FONT
    c.align_x, c.align_y = align, "CENTER"
    c.extrude, c.bevel_depth, c.bevel_resolution = depth, size * 0.012, 2
    c.space_character = spacing
    c.materials.append(mat)
    o = link(bpy.data.objects.new(body, c))
    o.location, o.rotation_euler = loc, rot
    return o


def area(name, loc, target, size, energy_keys, color=(0.86, 0.91, 1.0)):
    d = bpy.data.lights.new(name, "AREA")
    d.shape, d.size, d.size_y, d.color = "RECTANGLE", size[0], size[1], color
    o = link(bpy.data.objects.new(name, d))
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    key(d, "energy", energy_keys)
    return o


# ---------- materials ----------
wall_m, _ = material("wall", (0.055, 0.06, 0.07), 0.9, 0.38)
floor_m, _ = material("floor", (0.03, 0.033, 0.04), 0.85, 0.17)
silver_m, _ = material("silver", (0.86, 0.89, 0.93), 1.0, 0.36)
sign_m, _ = material("sign", (0.80, 0.83, 0.88), 1.0, 0.38)
frame_m, _ = material("bezel", (0.16, 0.17, 0.19), 1.0, 0.25)
wallsign_m, _ = material("wallsign", (0.6, 0.64, 0.7), 1.0, 0.3, (0.75, 0.83, 1.0), 0.35)

# ---------- corridor ----------
HW, H, Y0, Y1 = 5.0, 5.8, -12, 100
walls, floor = [], []
y = Y0
while y < Y1:
    step = random.choice((0.9, 1.4, 2.1))
    for side in (-1, 1):
        z = 0.0
        while z < H:
            h = random.choice((0.5, 0.8, 1.2))
            d = random.uniform(0.0, 0.75) * (1.0 if random.random() < 0.6 else 0.3)
            walls.append(((side * (HW + 0.6 - d / 2), y + step / 2, z + h / 2),
                          (1.2 + d, step - 0.05, h - 0.05), None))
            z += h
    x = -HW - 0.4
    while x < HW + 0.4:
        w = random.choice((0.9, 1.5, 2.2))
        d = random.uniform(0.0, 0.7)
        walls.append(((x + w / 2, y + step / 2, H + 0.6 - d / 2), (w - 0.05, step - 0.05, 1.2 + d), None))
        x += w
    y += step
for i in range(int((Y1 - Y0) / 2.5)):
    for j in range(4):
        floor.append((((j - 1.5) * 2.7, Y0 + 2.5 * i + 1.25, -0.1 + random.uniform(-0.012, 0.012)),
                      (2.67, 2.47, 0.2), None))
boxes("walls", walls, wall_m, 0.025)
boxes("floor", floor, floor_m, 0.012)

# loose fragments around the entrance
for i in range(46):
    side = random.choice((-1, 1))
    p = Vector((side * random.uniform(2.9, 4.6), random.uniform(-3, 22), random.uniform(0.3, 5.3)))
    s = [random.uniform(0.15, 0.75) for _ in range(3)]
    o = boxes(f"frag{i}", [((0, 0, 0), s, None)], wall_m, 0.015)
    r = Vector([random.uniform(-1, 1) for _ in range(3)])
    key(o, "location", ((1, p), (80, p + Vector((side * 0.5, 0, random.uniform(-0.4, 0.4))))))
    key(o, "rotation_euler", ((1, r), (80, r + Vector([random.uniform(-0.6, 0.6) for _ in range(3)]))))

# ---------- camera path ----------
cam_y = [(1, -7), (30, 3), (38, 9), (64, 16.5), (76, 25), (84, 30), (106, 33), (114, 41),
         (136, 44.5), (143, 52), (160, 55.5), (171, 66.5), (210, 69.8)]
if A.portrait:                     # phones: closer to the closing photo
    cam_y[-2:] = [(171, 68.3), (210, 70.9)]
cam_x = [(1, 0), (76, 0), (84, -0.9), (106, -0.8), (114, 0.9), (136, 0.8), (143, -0.9), (161, -0.7), (172, 0), (210, 0)]
aim_x = [(1, 0), (74, 0), (84, 1.0), (106, 1.1), (114, -1.0), (136, -1.1), (143, 0.9), (161, 1.0), (172, 0), (210, 0)]
cam_z = [(1, 1.5), (40, 1.9), (160, 1.9), (174, 2.35), (210, 2.5)]
aim_z = [(1, 3.0), (28, 2.9), (44, 2.2), (160, 2.25), (174, 2.6), (210, 2.62)]


def curve(points, sigma):
    f = np.arange(-40, END + 42)
    v = np.interp(f, [p[0] for p in points], [p[1] for p in points])
    k = np.exp(-0.5 * (np.arange(-30, 31) / sigma) ** 2)
    v = np.convolve(np.pad(v, 30, mode="edge"), k / k.sum(), mode="valid")
    return {int(a): float(b) for a, b in zip(f, v)}


cy, cx, ax = curve(cam_y, 3.5), curve(cam_x, 5), curve(aim_x, 5)
cz, az = curve(cam_z, 6), curve(aim_z, 6)
cd = bpy.data.cameras.new("cam")
cd.lens, cd.clip_end = 29 if A.portrait else 27, 200
cd.sensor_fit = "HORIZONTAL"      # portrait keeps the full width of every title
cam = link(bpy.data.objects.new("cam", cd))
scene.camera = cam
cam.rotation_mode = "QUATERNION"
prev = None
for f in range(0, END + 2):
    loc = Vector((cx[f], cy[f], cz[f]))
    q = (Vector((ax[f], cy[f] + 9, az[f])) - loc).to_track_quat("-Z", "Y")
    q = q @ Matrix.Rotation(-(cx[f + 1 if f <= END else f] - cx[f - 1]) * 0.22, 3, "Z").to_quaternion()
    if prev and prev.dot(q) < 0:
        q.negate()
    prev = q
    cam.location, cam.rotation_quaternion = loc, q
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_quaternion", frame=f)


def frame_at(y_pos):
    return next((f for f in range(1, END) if cy[f] >= y_pos), END)


# ---------- light frames that switch on ahead of the camera ----------
for i, yy in enumerate(np.arange(-4, 96, 5.0)):
    m, b = material(f"strip{i}", (0.02, 0.02, 0.02), 0, 0.5, (0.72, 0.84, 1.0), 0)
    e = b.inputs["Emission Strength"]
    # nothing is lit behind a title until that title has played
    if yy < 14:
        on = 2 + i * 3
    elif yy < 26:
        on = 32 + int(yy - 14) // 3
    elif 64 < yy < 78:
        on = 157 + int(yy - 64) // 3
    elif yy < 78:
        on = max(61 + int(yy - 26) // 3, frame_at(yy - 24))
    else:
        on = 400  # stays dark behind the closing shot
    for f, v in ((on, 0), (on + 2, 6), (on + 4, 1.2), (on + 7, 3.6)):
        e.default_value = v
        e.keyframe_insert("default_value", frame=f)
    hw, top, cut, t = HW - 0.72, H - 0.55, 1.1, 0.045
    pts = [(-hw, 0.05), (-hw, top - cut), (-hw + cut, top), (hw - cut, top), (hw, top - cut), (hw, 0.05)]
    seg = []
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
        ln = math.hypot(x1 - x0, z1 - z0)
        seg.append((((x0 + x1) / 2, yy, (z0 + z1) / 2), (ln, t, t),
                    Matrix.Rotation(-math.atan2(z1 - z0, x1 - x0), 3, "Y")))
    boxes(f"strip{i}", seg, m, 0)

# ---------- titles ----------
iit = text("IIT KHARAGPUR", 1.15, (0, 15, 4.05), sign_m, spacing=1.04)
area("iit key", (0, 9.5, 5.0), (0, 15, 4), (7, 0.5), ((1, 0), (10, 0), (16, 420), (44, 420), (50, 0)))

NY = 26
first = text("SHIVAM", 1.72, (-0.22, NY, 2.75), silver_m, align="RIGHT", depth=0.16)
last = text("UDIYA", 1.72, (0.28, NY, 2.75), silver_m, align="LEFT", depth=0.16)
role = text("FULL STACK DEVELOPER", 0.56, (0, NY, 1.35), sign_m, depth=0.05, spacing=1.06)
bpy.context.view_layer.update()
shift = (first.dimensions.x - last.dimensions.x) / 2      # centre the pair
first.location.x += shift
last.location.x += shift
for o, dx in ((first, -7.5), (last, 7.5)):
    p = o.location.copy()
    key(o, "location", ((60, p), (75, p + Vector((dx, 0, 0)))))
    visible(o, 32, 84)
key(role, "location", ((58, Vector((0, NY, 1.35))), (71, Vector((0, NY, -0.6)))))
visible(role, 32, 84)
area("name top", (0, NY - 5, 5.1), (0, NY, 2.6), (9, 0.6), ((33, 0), (41, 520), (72, 520), (80, 0)))
area("name low", (0, NY - 4, 0.25), (0, NY, 2.4), (8, 0.3), ((36, 0), (46, 130), (72, 130), (80, 0)))
area("name fill", (0, NY - 13, 3.2), (0, NY, 2.6), (12, 4), ((33, 0), (42, 520), (62, 520), (74, 0)))
glint = area("glint", (-8, NY - 3.2, 3.2), (-8, NY, 2.7), (0.35, 3.2), ((41, 0), (44, 420), (60, 420), (63, 0)), (1, 1, 1))
key(glint, "location", ((42, Vector((-8, NY - 3.2, 3.2))), (62, Vector((8, NY - 3.2, 3.2)))))


# ---------- project screens ----------
def screen(img, label, y_pos, side, f_in, gain):
    w, h = 5.0, 3.125
    rig = link(bpy.data.objects.new(label + " rig", None))
    body = boxes(label + " body", [((0, 0.07, 0), (w + 0.12, 0.12, h + 0.12), None)], frame_m, 0.02)
    me = bpy.data.meshes.new(label)
    me.from_pydata([(-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new()
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[i].uv = c
    m = bpy.data.materials.new(label)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    tex, em, out = (nt.nodes.new(n) for n in ("ShaderNodeTexImage", "ShaderNodeEmission", "ShaderNodeOutputMaterial"))
    tex.image = bpy.data.images.load(os.path.abspath(os.path.join(A.tex, img)))
    em.inputs["Strength"].default_value = gain
    nt.links.new(tex.outputs["Color"], em.inputs["Color"])
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    me.materials.append(m)
    face = link(bpy.data.objects.new(label + " face", me))
    cap = text(label, 0.5, (0, -0.02, -h / 2 - 0.5), silver_m, depth=0.04)
    for o in (body, face, cap):
        o.parent = rig
        visible(o, f_in - 1)
    rest = Vector((side * 1.75, y_pos, 2.55))
    key(rig, "location", ((f_in, rest + Vector((side * 7.5, 2.0, 0))), (f_in + 13, rest)))
    key(rig, "rotation_euler", ((f_in, Vector((0, 0, -side * 1.25))), (f_in + 13, Vector((0, 0, -side * 0.30))),
                                (f_in + 36, Vector((0, 0, -side * 0.22)))))
    area(label + " cap", (side * 0.6, y_pos - 3.5, 0.5), (side * 1.75, y_pos, 0.5), (4, 0.4),
         ((f_in + 2, 0), (f_in + 10, 110), (f_in + 34, 110), (f_in + 40, 0)))
    # clear the way once the camera moves on
    key(rig, "location", ((f_in + 25, rest), (f_in + 34, rest + Vector((side * 6.5, 0, 0)))))


screen("campuskart.png", "CampusKart", 39.2, 1, 74, 1.25)
screen("teachers-consultancy.png", "Teachers Consultancy", 50.7, -1, 104, 1.5)
screen("chatroom.png", "ChatRoom", 61.4, 1, 133, 0.5)

# ---------- skills drifting through the corridor ----------
drift_m, _ = material("drift", (0.55, 0.6, 0.67), 1.0, 0.35, (0.75, 0.83, 1.0), 0.16)


def roam(word, x, y_pos, z, first, last, size=0.42):
    """A skill name that floats out of the wall, drifts, and slips back into it."""
    side = 1 if x > 0 else -1
    o = text(word, size, (x, y_pos, z), drift_m, depth=0.035)
    p, away = Vector((x, y_pos, z)), Vector((side * 4.5, 0.8, 0))
    d = Vector((-side * random.uniform(0.15, 0.35), random.uniform(-0.6, -0.2), random.uniform(-0.22, 0.22)))
    a = -side * random.uniform(0.12, 0.32)
    key(o, "location", ((first, p + away), (first + 12, p), (last - 9, p + d), (last, p + d + away)))
    key(o, "rotation_euler", ((first, Vector((math.pi / 2, 0, a * 2.5))), (last, Vector((math.pi / 2, 0, a * 0.3)))))
    visible(o, first, last + 1)


for args in (
    # around the name
    ("JavaScript", -2.7, 27.5, 4.35, 33, 72), ("Python", 2.7, 28.5, 4.45, 35, 73),
    ("Git", -3.3, 25.0, 0.75, 37, 71), ("C++", 3.3, 25.5, 0.8, 34, 72),
    # opposite CampusKart
    ("MongoDB", -2.9, 40.0, 3.9, 74, 109), ("Express.js", -2.2, 42.5, 2.6, 77, 110), ("Cloudinary", -2.55, 39.5, 1.2, 76, 108),
    # opposite Teachers Consultancy
    ("React.js", 2.8, 51.0, 3.9, 105, 139), ("Socket.IO", 2.2, 53.5, 2.6, 108, 140), ("Gemini API", 2.45, 50.5, 1.2, 106, 138),
    # opposite ChatRoom
    ("Node.js", -2.7, 61.5, 3.8, 134, 163), ("Mongoose", -2.3, 63.5, 2.6, 137, 164), ("JWT", -3.0, 61.0, 1.3, 135, 162),
):
    roam(*args)
for yy, sd, f0 in ((35, -1, 74), (46, 1, 105), (57, -1, 134)):
    area(f"drift light {yy}", (0, yy, 5), (sd * 2.6, yy + 6, 2.4), (4, 1), ((f0, 0), (f0 + 10, 170), (f0 + 26, 170), (f0 + 33, 0)))

# ---------- closing shot: the photo with every skill around it ----------
PY, PZ, PH = 78.0, 2.65, 3.9
PW = PH * 0.8
face = bpy.data.meshes.new("photo")
face.from_pydata([(-PW / 2, 0, -PH / 2), (PW / 2, 0, -PH / 2), (PW / 2, 0, PH / 2), (-PW / 2, 0, PH / 2)], [], [(0, 1, 2, 3)])
uv = face.uv_layers.new()
for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
    uv.data[i].uv = c
pm = bpy.data.materials.new("photo")
pm.use_nodes = True
nt = pm.node_tree
nt.nodes.clear()
tex, em, out = (nt.nodes.new(n) for n in ("ShaderNodeTexImage", "ShaderNodeEmission", "ShaderNodeOutputMaterial"))
tex.image = bpy.data.images.load(os.path.abspath(os.path.join(A.tex, "portrait.png")))
nt.links.new(tex.outputs["Color"], em.inputs["Color"])
nt.links.new(em.outputs[0], out.inputs["Surface"])
face.materials.append(pm)
photo = link(bpy.data.objects.new("photo", face))
photo.location = (0, PY, PZ)
back = boxes("photo frame", [((0, PY + 0.08, PZ), (PW + 0.05, 0.14, PH + 0.05), None)], frame_m, 0.01)
for o in (photo, back):
    visible(o, 158)
gain = em.inputs["Strength"]
for f, v in ((162, 0.0), (171, 1.5)):
    gain.default_value = v
    gain.keyframe_insert("default_value", frame=f)

# (word, x, z): a ring around the photo
RING = [("JavaScript", -0.95, 4.93), ("React.js", 0.95, 4.93), ("Git", -1.15, 0.36), ("C++", 0.0, 0.36), ("GitHub", 1.15, 0.36)]
LEFT = ("Python", "Tailwind CSS", "Node.js", "REST APIs", "MongoDB", "Postman", "Gemini API", "JWT")
RIGHT = ("HTML", "Express.js", "CSS", "Socket.IO", "Mongoose", "Cloudinary", "OAuth 2.0", "Nodemailer")
for sd, words in ((-1, LEFT), (1, RIGHT)):
    RING += [(w, sd * (3.2 if i % 2 else 2.55), 4.4 - 0.505 * i) for i, w in enumerate(words)]
for i, (word, x, z) in enumerate(RING):
    side = 1 if x > 0 else -1
    rest = Vector((x, PY - 0.3 + random.uniform(-0.15, 0.15), z))
    o = text(word, 0.33, rest, sign_m, depth=0.03)
    start = rest + Vector((side * random.uniform(1.5, 3.0), random.uniform(4, 9), random.uniform(-1.0, 1.0)))
    f0 = 159 + int(6 * random.random())
    end = rest + Vector((side * 0.06, -0.2, 0.04 if i % 2 else -0.04))
    key(o, "location", ((f0, start), (f0 + 13, rest), (END, end)))
    key(o, "rotation_euler", ((f0, Vector((math.pi / 2, 0, -side * 1.2))), (f0 + 13, Vector((math.pi / 2, 0, -side * 0.2))),
                              (END, Vector((math.pi / 2, 0, -side * 0.1)))))
    visible(o, f0)
area("closing", (0, PY - 6, 5.0), (0, PY, 2.8), (9, 0.6), ((160, 0), (171, 430), (END, 430)))
area("closing low", (0, PY - 5, 0.3), (0, PY, 2.4), (8, 0.3), ((160, 0), (171, 190), (END, 190)))

# ---------- end panel in the homepage background colour ----------
panel_m, _ = material("panel", (0.0033, 0.0037, 0.0044), 0, 1.0)
boxes("panel", [((0, 96, 3), (12, 0.2, 8), None)], panel_m, 0)

# ---------- world and render ----------
world = bpy.data.worlds.new("w")
world.use_nodes = True
scene.world = world
bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value = (0.35, 0.45, 0.6, 1)
bg.inputs[1].default_value = 0.03

r = scene.render
final = A.quality == "final"
r.engine = "CYCLES"
c = scene.cycles
prefs = bpy.context.preferences.addons["cycles"].preferences
for backend in ("OPTIX", "CUDA"):
    try:
        prefs.compute_device_type = backend
        prefs.get_devices()
        gpus = [d for d in prefs.devices if d.type == backend]
        if gpus:
            for d in prefs.devices:
                d.use = d.type == backend
            c.device = "GPU"
            break
    except TypeError:
        pass
print("RENDER DEVICE", c.device, prefs.compute_device_type)
c.samples = 64 if final else 24
c.use_adaptive_sampling = True
c.adaptive_threshold = 0.03 if final else 0.08
c.use_denoising = True
try:
    c.denoiser = "OPTIX" if not final else "OPENIMAGEDENOISE"
    c.denoising_use_gpu = True
except (TypeError, AttributeError):
    pass
c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 5, 2, 4
c.sample_clamp_indirect = 4
r.use_persistent_data = True
r.use_motion_blur = True
r.motion_blur_shutter = 0.45
r.resolution_x, r.resolution_y = (720, 1280) if A.portrait else (1920, 1080) if final else (1280, 720)
scene.view_settings.view_transform = "AgX"
try:
    scene.view_settings.look = "AgX - Medium High Contrast"
except TypeError:
    pass
scene.view_settings.exposure = 0.35
r.image_settings.file_format = "PNG"
os.makedirs(A.out, exist_ok=True)

if A.save:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(A.save))
if A.frames:
    for f in map(int, A.frames.split(",")):
        scene.frame_set(f)
        r.filepath = os.path.join(os.path.abspath(A.out), f"{f:04d}.png")
        bpy.ops.render.render(write_still=True)
else:
    scene.frame_start, scene.frame_end = map(int, A.range.split("-"))
    r.filepath = os.path.join(os.path.abspath(A.out), "####")
    bpy.ops.render.render(animation=True)
