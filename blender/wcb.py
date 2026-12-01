"""Walkable City buildings in Blender: the shared kit.

Everything is written in "street" coordinates (x across the facade, y up, z toward the street, metres, origin at
ground level in the centre of the doorway) and converted to Blender on the way in, following MODELS.md in the
street repo: the facade faces Blender -Y (glTF +Z), the building sits behind it.

A building is made of up to five objects:
  Facade  everything that gets baked shading (one atlas picture for all flat colours)
  Extras  lit panes, lamps, cloth, the picture: not baked
  Glass   see-through panes, kept out of the bake
  Shell   walls and roof behind the facade
  Door    optional, origin at the hinge; the street swings it
"""
import bpy, bmesh, math, os
import numpy as np
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)                       # this folder sits in the street repo
WORK = os.path.join(HERE, 'work')
T, D = .34, 8.0                      # facade thickness and lot depth, as in the street engine
ATLAS = 2048
MATS, FLAT, TILED, FONTS = {}, set(), [], {}
scene = None


def S2B(x, y, z): return Vector((x, -z, y))
def TR(x, y, z): return Matrix.Translation(S2B(x, y, z))
def RX(a): return Matrix.Rotation(a, 4, 'X')      # about the street's x axis
def RY(a): return Matrix.Rotation(a, 4, 'Z')      # about the street's up axis
def RZ(a): return Matrix.Rotation(-a, 4, 'Y')     # about the street's z axis (toward the viewer)
AXZ = Matrix.Rotation(math.pi / 2, 4, 'X')        # turns an upright cylinder to point at the street
AXX = Matrix.Rotation(math.pi / 2, 4, 'Y')        # turns an upright cylinder to lie across the facade


def lin(c): return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
def hexrgb(h): h = h.lstrip('#'); return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
def hexlin(h): return tuple(lin(c) for c in hexrgb(h))
def shade(h, k):
    c = [v * (1 + k) if k < 0 else v + (1 - v) * k for v in hexrgb(h)]
    return '#' + ''.join('%02x' % round(max(0, min(1, v)) * 255) for v in c)
def luma(h): r, g, b = hexrgb(h); return .2126 * r + .7152 * g + .0722 * b


# ---- materials -----------------------------------------------------------------------------------------------
def principled(name):
    m = bpy.data.materials.new(name)
    try: m.use_nodes = True
    except Exception: pass
    nt = m.node_tree; b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if b is None:
        b = nt.nodes.new('ShaderNodeBsdfPrincipled'); o = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'), None) or nt.nodes.new('ShaderNodeOutputMaterial')
        nt.links.new(b.outputs['BSDF'], o.inputs['Surface'])
    MATS[name] = m
    return m, b


def bsdf(m): return next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')


def C(color, rough=.6):
    """A flat colour. It ends up baked into the atlas, so any number of these costs nothing."""
    name = 'c%s_%02d' % (color.lstrip('#'), round(rough * 100))
    if name not in MATS:
        m, b = principled(name); b.inputs['Base Color'].default_value = (*hexlin(color), 1); b.inputs['Roughness'].default_value = rough; FLAT.add(name)
    return name


def plain(name, color, rough=.6, metal=0.0, emit=0.0):
    if name not in MATS:
        m, b = principled(name); b.inputs['Base Color'].default_value = (*hexlin(color), 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
        if emit: b.inputs['Emission Color'].default_value = (*hexlin(color), 1); b.inputs['Emission Strength'].default_value = emit
    return name


def glow(color, strength=3.0): return plain('e%s_%02d' % (color.lstrip('#'), round(strength * 10)), color, .4, 0, strength)


def image(name, non_color=False):
    """Pictures are converted to JPEG in work/ before Blender starts (prep.py)."""
    img = bpy.data.images.get(name) or bpy.data.images.load(os.path.join(WORK, name + '.jpg')); img.name = name
    if non_color: img.colorspace_settings.name = 'Non-Color'
    return img


def save_pixels(name, arr, non_color=False, quality=88):
    """arr: H x W x 3 floats 0..1 in the file's own encoding, row 0 at the bottom."""
    h, w = arr.shape[:2]; img = bpy.data.images.new(name + '_gen', w, h, alpha=False)
    rgba = np.ones((h, w, 4), np.float32); rgba[..., :3] = arr; img.pixels.foreach_set(rgba.ravel())
    out = os.path.join(WORK, name + '.jpg'); img.filepath_raw = out; img.file_format = 'JPEG'
    img.save(filepath=out, quality=quality); bpy.data.images.remove(img)
    img = bpy.data.images.load(out); img.name = name
    if non_color: img.colorspace_settings.name = 'Non-Color'
    return img


def tex_node(m, img, uv):
    nt = m.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = img
    u = nt.nodes.new('ShaderNodeUVMap'); u.uv_map = uv; nt.links.new(u.outputs['UV'], t.inputs['Vector']); return t


def tiled(name, tex, nor=None, tint='#ffffff', rough=.9, baked=True, strength=.8):
    """A repeating texture in world scale. baked=True: it also takes the baked shading (use on the facade)."""
    if name in MATS: return name
    m, b = principled(name); b.inputs['Roughness'].default_value = rough
    t = tex_node(m, image(tex), 'UVMap'); mix = m.node_tree.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
    mix.inputs[0].default_value = 1; mix.inputs[7].default_value = (*hexlin(tint), 1)
    m.node_tree.links.new(t.outputs['Color'], mix.inputs[6]); m.node_tree.links.new(mix.outputs[2], b.inputs['Base Color'])
    if nor:
        nn = m.node_tree.nodes.new('ShaderNodeNormalMap'); nn.uv_map = 'UVMap'; nn.inputs['Strength'].default_value = strength
        m.node_tree.links.new(tex_node(m, image(nor, True), 'UVMap').outputs['Color'], nn.inputs['Color']); m.node_tree.links.new(nn.outputs['Normal'], b.inputs['Normal'])
    if baked: TILED.append(name)
    return name


def picture(name, img_name, emit=.45):
    if name in MATS: return name
    m, b = principled(name); b.inputs['Roughness'].default_value = .55
    t = tex_node(m, image(img_name), 'UVMap'); m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color']); m.node_tree.links.new(t.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = emit
    return name


def stripes(name, color, other='#f0e6d1'):
    if name in MATS: return name
    st = np.zeros((16, 64, 3), np.float32); st[:, :32] = hexrgb(color); st[:, 32:] = hexrgb(other)
    st *= (.93 + .07 * np.cos(np.linspace(0, 4 * np.pi, 64)))[None, :, None]
    m, b = principled(name); b.inputs['Roughness'].default_value = .9; m.use_backface_culling = False
    m.node_tree.links.new(tex_node(m, save_pixels(name, st), 'UVMap').outputs['Color'], b.inputs['Base Color'])
    return name


def start():
    """A clean scene and the materials every building shares."""
    global scene
    bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene
    MATS.clear(); FLAT.clear(); TILED.clear(); FONTS.clear()
    plain('brass', '#d2a64a', .28, 1.0); plain('steel', '#3a3d42', .35, .9); plain('lamp', '#ffdca6', .4, 0, 4.0); plain('roof', '#2b2a2e', .95)
    m, b = principled('glass'); b.inputs['Base Color'].default_value = (*hexlin('#a9c4d6'), 1); b.inputs['Roughness'].default_value = .08
    b.inputs['Metallic'].default_value = .1; b.inputs['Alpha'].default_value = .2
    if hasattr(m, 'surface_render_method'): m.surface_render_method = 'BLENDED'
    elif hasattr(m, 'blend_method'): m.blend_method = 'BLEND'
    # a lit window: warm room light, curtains at the sides, a pelmet
    h, w = 384, 256; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); u, v = xx / w, yy / h
    g = np.clip(1.15 - 1.6 * ((u - .5) ** 2 + (v - .42) ** 2), .35, 1.15); base = np.stack([1.0 * g, .78 * g, .42 * g], -1)
    cur = np.clip((np.abs(u - .5) - .26) * 9, 0, 1) * (.55 + .2 * np.sin(u * 95))
    base = base * (1 - cur[..., None]) + np.stack([.80 * cur, .42 * cur, .22 * cur], -1) * (1 - .35 * (1 - v))[..., None]
    base[v > .9] *= np.array([.75, .6, .5])
    m, b = principled('lit'); t = tex_node(m, save_pixels('lit', np.clip(base, 0, 1)), 'UVMap')
    m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color']); m.node_tree.links.new(t.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = 1.7; b.inputs['Roughness'].default_value = .3
    for key, f in (('serif', 'dmserif'), ('caps', 'bebas'), ('script', 'pacifico')): FONTS[key] = bpy.data.fonts.load(os.path.join(WORK, f + '.ttf'))


# ---- geometry ------------------------------------------------------------------------------------------------
class Builder:
    def __init__(self, name):
        self.name = name; self.bm = bmesh.new(); self.bm.loops.layers.uv.new('UVMap'); self.mats = []; self.tmp = bpy.data.meshes.new('tmp_' + name)

    def add(self, tb, mat, smooth=False, uv='box', tile=1.0, recalc=True, xf=None):
        if xf is not None: bmesh.ops.transform(tb, matrix=xf, verts=tb.verts)
        if recalc: bmesh.ops.recalc_face_normals(tb, faces=tb.faces)
        tb.normal_update(); uvl = tb.loops.layers.uv['UVMap']
        if mat not in self.mats: self.mats.append(mat)
        idx = self.mats.index(mat)
        for f in tb.faces:
            f.material_index = idx; f.smooth = smooth
            if uv == 'box':
                n = f.normal; ax = max(range(3), key=lambda i: abs(n[i]))
                for l in f.loops:
                    c = l.vert.co; l[uvl].uv = ((c.y if ax == 0 else c.x) / tile, (c.y if ax == 2 else c.z) / tile)
        self.tmp.clear_geometry(); tb.to_mesh(self.tmp); self.bm.from_mesh(self.tmp); tb.free()

    @property
    def empty(self): return len(self.bm.verts) == 0

    def finish(self, origin=None):
        me = bpy.data.meshes.new(self.name); self.bm.to_mesh(me); self.bm.free(); bpy.data.meshes.remove(self.tmp)
        for n in self.mats: me.materials.append(MATS[n])
        ob = bpy.data.objects.new(self.name, me); scene.collection.objects.link(ob)
        if origin is not None: ob.location = origin
        me.set_sharp_from_angle(angle=math.radians(38))
        return ob


def new_tb(): tb = bmesh.new(); tb.loops.layers.uv.new('UVMap'); return tb


def box(B, mat, w, h, d, x, y0, zc, bevel=0, xf=None, tile=1.0, rot=None):
    """Width, height, depth; centre x, bottom y, centre z: the same order the street engine uses."""
    tb = new_tb(); bmesh.ops.create_cube(tb, size=1.0); bmesh.ops.scale(tb, vec=(w, d, h), verts=tb.verts)
    if bevel: bmesh.ops.bevel(tb, geom=tb.edges[:], offset=min(bevel, min(w, h, d) * .45), segments=1, affect='EDGES', profile=.5)
    if rot is not None: bmesh.ops.transform(tb, matrix=rot, verts=tb.verts)
    bmesh.ops.translate(tb, vec=S2B(x, y0 + h / 2, zc), verts=tb.verts)
    B.add(tb, mat, tile=tile, xf=xf)


def cyl(B, mat, r1, r2, h, x, y0, z, seg=12, xf=None, rot=None, smooth=True):
    """r1 at the bottom, r2 at the top."""
    tb = new_tb(); bmesh.ops.create_cone(tb, cap_ends=True, cap_tris=False, segments=seg, radius1=max(r1, 1e-4), radius2=max(r2, 1e-4), depth=h)
    if rot is not None: bmesh.ops.transform(tb, matrix=rot, verts=tb.verts)
    bmesh.ops.translate(tb, vec=S2B(x, y0 + h / 2, z), verts=tb.verts)
    B.add(tb, mat, smooth=smooth, xf=xf)


def sph(B, mat, r, x, yc, z, scale=(1, 1, 1), seg=12, rings=8, xf=None, rot=None):
    tb = new_tb(); bmesh.ops.create_uvsphere(tb, u_segments=seg, v_segments=rings, radius=r)
    bmesh.ops.scale(tb, vec=(scale[0], scale[2], scale[1]), verts=tb.verts)
    if rot is not None: bmesh.ops.transform(tb, matrix=rot, verts=tb.verts)
    bmesh.ops.translate(tb, vec=S2B(x, yc, z), verts=tb.verts)
    B.add(tb, mat, smooth=True, xf=xf)


def torus(B, mat, R, r, x, yc, z, seg=24, tube=6, rot=None, xf=None):
    """A ring facing the street."""
    tb = new_tb(); rings = []
    for i in range(seg):
        a = 2 * math.pi * i / seg; c = Vector((math.cos(a), 0, math.sin(a)))
        rings.append([tb.verts.new(c * (R + r * math.cos(b)) + Vector((0, -r * math.sin(b), 0))) for b in [2 * math.pi * k / tube for k in range(tube)]])
    for i in range(seg):
        a, b2 = rings[i], rings[(i + 1) % seg]
        for k in range(tube): tb.faces.new([a[k], a[(k + 1) % tube], b2[(k + 1) % tube], b2[k]])
    if rot is not None: bmesh.ops.transform(tb, matrix=rot, verts=tb.verts)
    bmesh.ops.translate(tb, vec=S2B(x, yc, z), verts=tb.verts)
    B.add(tb, mat, smooth=True, xf=xf)


def prism(B, mat, pts, a0, a1, plane='xy', xf=None, tile=1.0, smooth=True):
    """A polygon pushed through a thickness.
    'xy': pts are (x, y), pushed along z from a0 to a1.   'zy': pts are (z, y), pushed along x.
    'xz': pts are (x, z), a plan shape, pushed up from y = a0 to a1."""
    P = {'xy': lambda p, a: S2B(p[0], p[1], a), 'zy': lambda p, a: S2B(a, p[1], p[0]), 'xz': lambda p, a: S2B(p[0], a, p[1])}[plane]
    tb = new_tb(); A = [tb.verts.new(P(p, a0)) for p in pts]; Bv = [tb.verts.new(P(p, a1)) for p in pts]; n = len(pts)
    tb.faces.new(A); tb.faces.new(Bv[::-1])
    for i in range(n): tb.faces.new([A[i], Bv[i], Bv[(i + 1) % n], A[(i + 1) % n]])
    B.add(tb, mat, xf=xf, tile=tile, smooth=smooth)


def tube(B, mat, pts, r, seg=8, xf=None, closed=False):
    P = [S2B(*p) for p in pts]; tb = new_tb(); rings = []; nrm = None; n = len(P)
    for i, p in enumerate(P):
        nxt, prv = (P[(i + 1) % n], P[(i - 1) % n]) if closed else (P[min(i + 1, n - 1)], P[max(i - 1, 0)])
        t = ((nxt - p).normalized() + (p - prv).normalized()).normalized()
        if nrm is None:
            nrm = t.cross(Vector((1, 0, 0)))
            if nrm.length < 1e-3: nrm = t.cross(Vector((0, 0, 1)))
        nrm = (nrm - t * nrm.dot(t)).normalized(); bi = t.cross(nrm)
        rings.append([tb.verts.new(p + (nrm * math.cos(a) + bi * math.sin(a)) * r) for a in [2 * math.pi * k / seg for k in range(seg)]])
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
    for a, b2 in pairs:
        for k in range(seg): tb.faces.new([a[k], a[(k + 1) % seg], b2[(k + 1) % seg], b2[k]])
    if not closed: tb.faces.new(rings[0][::-1]); tb.faces.new(rings[-1])
    B.add(tb, mat, smooth=True, xf=xf)


def panel(B, mat, w, h, x, y0, z, uv=(0, 0, 1, 1), xf=None, back=False):
    """A flat rectangle facing the street (back=True: facing the room), with its own 0..1 texture coordinates."""
    tb = new_tb(); uvl = tb.loops.layers.uv['UVMap']
    c = [(x - w / 2, y0), (x + w / 2, y0), (x + w / 2, y0 + h), (x - w / 2, y0 + h)]; t = [(uv[0], uv[1]), (uv[2], uv[1]), (uv[2], uv[3]), (uv[0], uv[3])]
    if back: c, t = c[::-1], t[::-1]
    f = tb.faces.new([tb.verts.new(S2B(px, py, z)) for px, py in c])
    for l, q in zip(f.loops, t): l[uvl].uv = q
    B.add(tb, mat, uv='keep', recalc=False, xf=xf)


def quad(B, mat, pts, uv=((0, 0), (1, 0), (1, 1), (0, 1))):
    """Any four corners in street coordinates, counter-clockwise as seen from the side that should show."""
    tb = new_tb(); uvl = tb.loops.layers.uv['UVMap']; f = tb.faces.new([tb.verts.new(S2B(*p)) for p in pts])
    for l, q in zip(f.loops, uv): l[uvl].uv = q
    B.add(tb, mat, uv='keep', recalc=False)


def shape_panel(B, mat, pts, z, xf=None):
    """A flat polygon facing the street, with 0..1 texture coordinates from its own bounds."""
    tb = new_tb(); uvl = tb.loops.layers.uv['UVMap']; xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    f = tb.faces.new([tb.verts.new(S2B(px, py, z)) for px, py in pts])
    for l, (px, py) in zip(f.loops, pts): l[uvl].uv = ((px - min(xs)) / (max(xs) - min(xs)), (py - min(ys)) / (max(ys) - min(ys)))
    B.add(tb, mat, uv='keep', recalc=False, xf=xf)


def arc(cx, cy, r, a0, a1, n): return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cy + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def text3d(B, mat, body, cap_h, xc, y0, z, depth=.03, max_w=None, xf=None, font='serif', spacing=1.0):
    """Raised letters, centred on xc, standing on y0, facing the street."""
    cu = bpy.data.curves.new('txt', 'FONT'); cu.body = body; cu.font = FONTS[font]; cu.size = 1; cu.extrude = .5; cu.resolution_u = 3; cu.space_character = spacing
    ob = bpy.data.objects.new('txt', cu); scene.collection.objects.link(ob); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    tb = new_tb(); tb.from_mesh(me); bpy.data.objects.remove(ob); bpy.data.curves.remove(cu); bpy.data.meshes.remove(me)
    xs = [v.co.x for v in tb.verts]; ys = [v.co.y for v in tb.verts]; s = cap_h / (max(ys) - min(ys))
    if max_w: s = min(s, max_w / (max(xs) - min(xs)))
    mx, my = (min(xs) + max(xs)) / 2, min(ys)
    for v in tb.verts: v.co = S2B(xc + (v.co.x - mx) * s, y0 + (v.co.y - my) * s, z + v.co.z * depth)
    bmesh.ops.remove_doubles(tb, verts=tb.verts, dist=1e-5)
    B.add(tb, mat, xf=xf)
    return (max(xs) - min(xs)) * s


def storey(B, mat, xa, xb, y0, h, holes=(), tile=1.0, z0=-T, z1=0.0):
    """A wall from xa to xb with rectangular openings: each hole is (centre x, width, bottom above y0, height)."""
    d, zc, x = z1 - z0, (z0 + z1) / 2, xa
    for hx, hw, hy, hh in sorted(holes):
        if hx - hw / 2 - x > .002: box(B, mat, hx - hw / 2 - x, h, d, (hx - hw / 2 + x) / 2, y0, zc, tile=tile)
        if hy > .002: box(B, mat, hw, hy, d, hx, y0, zc, tile=tile)
        if h - hy - hh > .002: box(B, mat, hw, h - hy - hh, d, hx, y0 + hy + hh, zc, tile=tile)
        x = hx + hw / 2
    if xb - x > .002: box(B, mat, xb - x, h, d, (xb + x) / 2, y0, zc, tile=tile)


# ---- parts shared by several buildings -----------------------------------------------------------------------
def gooseneck(F, X, gx, y, dark, zf=0.0):
    """A swan-neck lamp on the wall (wall face at z = zf) at height y, its bulb half a metre out."""
    cyl(F, dark, .05, .05, .025, gx, y, zf + .012, seg=10, rot=AXZ)
    tube(F, dark, [(gx, y, zf), (gx, y + .1, zf + .16), (gx, y + .12, zf + .32), (gx, y + .06, zf + .45), (gx, y - .1, zf + .5), (gx, y - .26, zf + .5)], .016, seg=6)
    cyl(F, dark, .13, .035, .13, gx, y - .39, zf + .5, seg=12); sph(X, 'lamp', .05, gx, y - .4, zf + .5, seg=8, rings=6)


def wall_lantern(F, X, lx, y, dark, z0=.1):
    """A six-sided lantern on a curled arm; its light sits at about y + .2."""
    lz = z0 + .28
    box(F, dark, .1, .22, .02, lx, y + .34, z0)
    tube(F, dark, [(lx, y + .4, z0), (lx, y + .52, z0 + .12), (lx, y + .52, z0 + .22), (lx, y + .42, lz)], .014, seg=6)
    cyl(F, dark, .14, .02, .1, lx, y + .32, lz, seg=6, smooth=False); cyl(F, dark, .1, .1, .025, lx, y, lz, seg=6, smooth=False)
    for k in range(6):
        a = math.pi / 3 * k + math.pi / 6; box(F, dark, .014, .32, .014, lx + .095 * math.cos(a), y + .01, lz + .095 * math.sin(a))
    cyl(X, 'lamp', .075, .085, .28, lx, y + .03, lz, seg=6, smooth=False); sph(F, dark, .025, lx, y - .03, lz, seg=6, rings=4)


def tub(F, x, z, pot='#a8563a', kind='ball'):
    """A planter where the street already keeps people from walking."""
    p = C(pot, .85)
    cyl(F, p, .21, .27, .42, x, 0, z, seg=18); cyl(F, p, .285, .295, .06, x, .37, z, seg=18); cyl(F, C('#3a2a1e', 1), .25, .25, .02, x, .425, z, seg=18)
    leaf, leafL = C('#3f6b3a', .8), C('#5c8a45', .8)
    if kind == 'ball':
        cyl(F, C('#7c5636', .65), .025, .02, .3, x, .43, z, seg=6); sph(F, leaf, .3, x, .98, z, seg=14, rings=10)
        for i in range(9):
            a = i * 2.4; sph(F, leafL if i % 2 else leaf, .11, x + .22 * math.cos(a), .98 + .2 * math.sin(i * 1.3), z + .22 * math.sin(a), seg=7, rings=5)
    elif kind == 'cone':
        cyl(F, leaf, .26, .02, .95, x, .44, z, seg=12)
        for i in range(7): sph(F, leafL, .07, x + .16 * math.cos(i * 2.1) * (1 - i / 9), .55 + i * .11, z + .16 * math.sin(i * 2.1) * (1 - i / 9), seg=6, rings=4)
    else:
        for i in range(12):
            a = i * 2.4; r = .08 + .12 * ((i * 5) % 3) / 2
            sph(F, leafL if i % 2 else leaf, .1, x + r * math.cos(a), .5 + .05 * (i % 3), z + r * math.sin(a), seg=6, rings=4)
            if i % 2: sph(F, C(('#e8607a', '#f2c14e', '#f4f0e6')[i % 3], .7), .05, x + r * math.cos(a + .6), .6 + .04 * (i % 3), z + r * math.sin(a + .6), seg=6, rings=4)


def flower_box(F, cx, y, w, boxc, z=.17):
    box(F, boxc, w, .2, .26, cx, y, z, bevel=.02); box(F, C('#3a2a1e', 1), w - .08, .02, .2, cx, y + .19, z)
    n = max(5, round(w / .1))
    for i in range(n):
        px = cx - w / 2 + .09 + (w - .18) * i / (n - 1)
        sph(F, C(('#e8607a', '#f2c14e', '#f4f0e6')[i % 3], .7), .045 + .012 * ((i * 7) % 3), px, y + .27 + .03 * ((i * 5) % 3), z + .05 * ((i % 2) - .5), seg=7, rings=5)
        sph(F, C('#3f6b3a' if i % 2 else '#5c8a45', .8), .06, px + .04, y + .22, z + .03, scale=(1, .7, 1), seg=6, rings=4)


def pendant(F, X, px, y_top, drop, z, shade_mat='brass'):
    box(F, C('#1d2126', .4), .012, drop, .012, px, y_top - drop, z); cyl(F, shade_mat, .11, .03, .09, px, y_top - drop - .09, z, seg=12); sph(X, 'lamp', .045, px, y_top - drop - .11, z, seg=8, rings=6)


def picture_board(F, X, pic, px, py, pw, z, frame, legs=True, floor=.63):
    ph = pw * .75
    box(F, frame, pw + .12, ph + .12, .05, px, py - .06, z - .04, bevel=.012); panel(X, pic, pw, ph, px, py, z)
    if legs:
        for sx in (-1, 1): box(F, frame, .05, py - floor, .05, px + sx * pw * .3, floor, z - .06)


def a_board(F, x, z, lines, board='#1d2126', face='#efe6d2', ink='#5a2a1e', turn=-.22, font='serif', accent=None):
    base = TR(x, 0, z) @ RY(turn)
    for sgn in (1, -1):
        lean = base @ TR(0, 0, sgn * .19) @ RX(-sgn * .2)
        box(F, C(board, .4), .6, .96, .03, 0, .02, 0, xf=lean, bevel=.008); box(F, C(face, .6), .5, .76, .012, 0, .13, sgn * .02, xf=lean)
        if sgn == 1:
            y = .7
            for i, (txt, hgt) in enumerate(lines):
                y -= hgt + .05; text3d(F, C(accent if accent and i == len(lines) - 1 else ink, .5), txt, hgt, 0, y, .028, depth=.008, xf=lean, font=font, max_w=.42)


def arched_window(F, X, c, sill, spring, r, trim, stone, zs=-.2, lit='lit'):
    """A round-headed window: stone arch band and keystone, sill on brackets, a cream sash, a lit pane."""
    prism(F, stone, arc(c, spring, r + .13, math.pi, 0, 14) + arc(c, spring, r, 0, math.pi, 14), -.02, .05)
    prism(F, stone, [(c - .075, spring + r - .03), (c + .075, spring + r - .03), (c + .11, spring + r + .2), (c - .11, spring + r + .2)], -.02, .09)
    for sx in (-1, 1): box(F, stone, .17, .1, .09, c + sx * (r + .065), spring - .1, .025, bevel=.012)
    box(F, stone, 2 * r + .3, .09, .34, c, sill - .09, -.06, bevel=.02)
    for sx in (-1, 1): box(F, stone, .1, .15, .1, c + sx * (r - .02), sill - .24, .04, bevel=.012)
    prism(F, trim, arc(c, spring, r, math.pi, 0, 14) + arc(c, spring, r - .07, 0, math.pi, 14), zs - .04, zs + .04)
    for sx in (-1, 1): box(F, trim, .07, spring - sill, .08, c + sx * (r - .035), sill, zs)
    box(F, trim, 2 * r - .1, .07, .08, c, sill, zs); box(F, trim, 2 * r - .1, .055, .09, c, sill + (spring - sill) * .62, zs + .01, bevel=.01)
    box(F, trim, .03, spring + r - .06 - sill, .06, c, sill, zs)
    shape_panel(X, lit, [(c - r + .04, sill + .04), (c + r - .04, sill + .04)] + arc(c, spring, r - .04, 0, math.pi, 14), zs - .03)


def sash_window(F, X, c, y, w, h, trim, sill, zs=-.2, lintel=None, shutters=None, lit='lit', bars=2, zf=0.0):
    """A square-headed sash, set back in its opening. zf: where the wall face is, if not at z = 0."""
    f = .07; zs += zf
    panel(X, lit, w - .06, h - .06, c, y + .03, zs - .03)
    for sx in (-1, 1): box(F, trim, f, h, .08, c + sx * (w / 2 - f / 2), y, zs, bevel=.008)
    box(F, trim, w, f, .08, c, y, zs, bevel=.008); box(F, trim, w, f, .08, c, y + h - f, zs, bevel=.008); box(F, trim, w, .05, .09, c, y + h * .5, zs + .01)
    for i in range(1, bars): box(F, trim, .03, h, .06, c - w / 2 + w * i / bars, y, zs)
    box(F, sill, w + .26, .09, .34, c, y - .09, zf - .06, bevel=.02)
    if lintel: box(F, lintel, w + .34, .24, .07, c, y + h, zf + .02, bevel=.015)
    if shutters:
        for sx in (-1, 1):
            x = c + sx * (w / 2 + .26); box(F, shutters, .44, h + .06, .05, x, y - .03, zf + .03, bevel=.01)
            for i in range(7): box(F, shutters, .32, .03, .02, x, y + .1 + i * (h - .2) / 7, zf + .062)
            for yy in (y + .2, y + h - .28): box(F, C('#1d2126', .4), .1, .03, .012, x - sx * .2, yy, zf + .06)


def door_leaf(DR, lw, lh, col, dirx=1, glass=(.34, 1.0, 1.1), style='panel'):
    """A door in its own coordinates: hinge at x = 0, the leaf running toward dirx (+1 or -1)."""
    c = lw / 2 * dirx; paint = plain('doorPaint', col, .38)
    box(DR, paint, lw, lh, .05, c, .05, 0, bevel=.006)
    gw, gy, gh = lw - glass[0], glass[1], glass[2]
    if style == 'panel':
        for px in (.27, .73): box(DR, paint, lw * .34, .52, .075, (lw * px) * dirx, .26, 0, bevel=.014)
        box(DR, paint, lw - .2, .05, .07, c, .88, 0, bevel=.01)
    elif style == 'plank':
        for i in range(1, 5): box(DR, plain('doorDark', shade(col, -.3), .5), .012, lh - .02, .056, (lw * i / 5) * dirx, .06, 0)
        for yy in (.35, 1.75): box(DR, 'steel', lw - .08, .07, .07, c, yy, 0, bevel=.01)
    for sgn in (1, -1):
        if gh > 0:
            panel(DR, 'lit', gw, gh, c, gy, sgn * .027, uv=(.12, .1, .88, .8), back=sgn < 0)
            box(DR, paint, .03, gh, .012, c, gy, sgn * .034); box(DR, paint, gw, .03, .012, c, gy + gh * .6, sgn * .034)
            for fx, fw, fh, fy in ((c, gw + .08, .04, gy - .04), (c, gw + .08, .04, gy + gh), (c - gw / 2 - .02, .04, gh, gy), (c + gw / 2 + .02, .04, gh, gy)):
                box(DR, paint, fw, fh, .014, fx, fy, sgn * .034, bevel=.005)
        box(DR, 'brass', lw - .12, .17, .008, c, .07, sgn * .029)
        hx = (lw - .1) * dirx
        box(DR, 'brass', .05, .26, .012, hx, .92, sgn * .031, bevel=.004); sph(DR, 'brass', .04, hx, 1.05, sgn * .075, seg=10, rings=7)
        cyl(DR, 'brass', .014, .014, .05, hx, 1.05 - .025, sgn * .05, seg=6, rot=AXZ)


# ---- bake and export -----------------------------------------------------------------------------------------
def gltf_output_group():
    g = bpy.data.node_groups.get('glTF Material Output')
    if not g:
        g = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree'); g.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat'); g.nodes.new('NodeGroupInput')
    return g


def finish(slug, F, X, G, SH, DR=None, door_origin=None, quality=84):
    """Bake the facade's shading into one atlas and write models/<slug>.glb."""
    facade, extras, shell = F.finish(), X.finish(), SH.finish()
    glass = None if G.empty else G.finish()
    door = DR.finish(origin=S2B(*door_origin)) if DR is not None else None
    vl = bpy.context.view_layer
    for o in scene.objects: o.select_set(False)
    facade.select_set(True); vl.objects.active = facade
    facade.data.uv_layers.new(name='AO'); facade.data.uv_layers.active = facade.data.uv_layers['AO']; facade.data.uv_layers['AO'].active_render = True
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.0025, area_weight=0.0)
    bpy.ops.object.mode_set(mode='OBJECT')

    scene.render.engine = 'CYCLES'; scene.cycles.samples = 128; scene.cycles.use_denoising = False
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        for kind in ('OPTIX', 'CUDA'):
            try:
                prefs.compute_device_type = kind; (getattr(prefs, 'refresh_devices', None) or prefs.get_devices)()
                if [d for d in prefs.devices if d.type == kind]:
                    for d in prefs.devices: d.use = d.type == kind
                    scene.cycles.device = 'GPU'; break
            except Exception as e: print('no', kind, e)
    except Exception as e: print('GPU setup skipped:', e)
    world = bpy.data.worlds.new('w'); scene.world = world; world.light_settings.distance = 1.6
    gme = bpy.data.meshes.new('ground'); gb = bmesh.new(); bmesh.ops.create_grid(gb, x_segments=1, y_segments=1, size=40); gb.to_mesh(gme); gb.free()
    ground = bpy.data.objects.new('ground', gme); scene.collection.objects.link(ground)
    if glass: glass.hide_render = True

    def bake(kind, name, non_color, **kw):
        img = bpy.data.images.new(name, ATLAS, ATLAS, alpha=False, float_buffer=True)
        if non_color: img.colorspace_settings.name = 'Non-Color'
        for m in facade.data.materials:
            nt = m.node_tree; n = nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage'); n.name = 'BAKE'; n.image = img
            for x in nt.nodes: x.select = False
            n.select = True; nt.nodes.active = n
        bpy.ops.object.bake(type=kind, margin=6, use_clear=True, **kw)
        a = np.empty(ATLAS * ATLAS * 4, np.float32); img.pixels.foreach_get(a); bpy.data.images.remove(img)
        return a.reshape(ATLAS, ATLAS, 4)[..., :3]

    ao = bake('AO', 'bake_ao', True)[..., 0]
    col = bake('DIFFUSE', 'bake_col', False, pass_filter={'COLOR'})
    rough = bake('ROUGHNESS', 'bake_rough', True)[..., 0]
    bpy.data.objects.remove(ground)
    if glass: glass.hide_render = False
    for m in facade.data.materials: m.node_tree.nodes.remove(m.node_tree.nodes['BAKE'])

    def soften(a):                                  # a light blur takes the sampling grain out of the bake
        p = np.pad(a, 1, mode='edge'); return sum(p[i:i + a.shape[0], j:j + a.shape[1]] * w for i, j, w in
            ((0, 0, 1), (0, 1, 2), (0, 2, 1), (1, 0, 2), (1, 1, 4), (1, 2, 2), (2, 0, 1), (2, 1, 2), (2, 2, 1))) / 16
    ao = soften(soften(ao)); half = lambda a: a.reshape(ATLAS // 2, 2, ATLAS // 2, 2).mean((1, 3))
    srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.power(np.clip(x, 0, None), 1 / 2.4) - .055)
    shadef = (.34 + .66 * np.power(ao, 1.15))[..., None]; warm = np.array([1.0, .96, .9])[None, None, :]
    atlas_img = save_pixels(slug + '_atlas', np.clip(srgb(col * shadef * (warm + (1 - warm) * shadef)), 0, 1), quality=quality)
    orm_img = save_pixels(slug + '_orm', np.stack([half(ao), half(np.clip(rough, .05, 1)), np.zeros((ATLAS // 2, ATLAS // 2), np.float32)], -1), non_color=True, quality=86)

    am, ab = principled('Atlas')
    am.node_tree.links.new(tex_node(am, atlas_img, 'AO').outputs['Color'], ab.inputs['Base Color'])
    for m in [am] + [MATS[n] for n in TILED]:                      # shading from the bake: occlusion and roughness
        sep = m.node_tree.nodes.new('ShaderNodeSeparateColor'); m.node_tree.links.new(tex_node(m, orm_img, 'AO').outputs['Color'], sep.inputs['Color'])
        m.node_tree.links.new(sep.outputs[1], bsdf(m).inputs['Roughness'])
        n = m.node_tree.nodes.new('ShaderNodeGroup'); n.node_tree = gltf_output_group(); m.node_tree.links.new(sep.outputs[0], n.inputs['Occlusion'])
    me = facade.data; me.materials.append(am); ai = len(me.materials) - 1
    flat_idx = {i for i, m in enumerate(me.materials) if m.name in FLAT}
    for p in me.polygons:
        if p.material_index in flat_idx: p.material_index = ai
    bpy.ops.object.material_slot_remove_unused()
    me.uv_layers['UVMap'].active_render = True; me.uv_layers.active = me.uv_layers['UVMap']

    objs = [o for o in (facade, extras, glass, shell, door) if o is not None]
    col_ = bpy.data.collections.new('bld_' + slug); scene.collection.children.link(col_)
    for o in objs: scene.collection.objects.unlink(o); col_.objects.link(o); o.select_set(True)
    out = os.path.join(REPO, 'models', slug + '.glb'); os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK, slug + '.blend'))
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                              export_image_format='JPEG', export_image_quality=86, export_texcoords=True, export_normals=True,
                              export_tangents=False, export_materials='EXPORT', export_cameras=False, export_lights=False,
                              export_animations=False, export_draco_mesh_compression_enable=False)
    print('WROTE %s  %.2f MB  facade %d verts' % (out, os.path.getsize(out) / 1e6, len(facade.data.vertices)))
