"""Bouwt de controlekamer in Blender (bpy) en rendert hem. Gebruik: room.py <texturen> <uit.png> <crisis|calm> [breedte] [samples]"""
import bpy, math, random, sys
from mathutils import Vector
TEX, OUT, MODE = sys.argv[1:4]
W = int(sys.argv[4]) if len(sys.argv) > 4 else 2400
SPP = int(sys.argv[5]) if len(sys.argv) > 5 else 128
CRISIS = MODE == "crisis"
random.seed(1977)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene

# ---------- materialen ----------
def mat(name, col, rough=.45, metal=0., wear=0., soot=False, emit=0., spec=.5):
    m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links
    b = n["Principled BSDF"]; b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    b.inputs["Base Color"].default_value = (*col, 1)
    if emit: b.inputs["Emission Color"].default_value = (*col, 1); b.inputs["Emission Strength"].default_value = emit
    if wear:
        geo = n.new("ShaderNodeNewGeometry"); bev = n.new("ShaderNodeBevel"); bev.samples = 4; bev.inputs["Radius"].default_value = .012
        dot = n.new("ShaderNodeVectorMath"); dot.operation = "DOT_PRODUCT"
        l.new(geo.outputs["Normal"], dot.inputs[0]); l.new(bev.outputs[0], dot.inputs[1])
        pos = geo.outputs["Position"]
        def noise(scale, detail=6):
            t = n.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = scale; t.inputs["Detail"].default_value = detail; l.new(pos, t.inputs["Vector"]); return t.outputs[0]
        def ramp(src, a, z, ca=(0, 0, 0, 1), cz=(1, 1, 1, 1)):
            r = n.new("ShaderNodeValToRGB"); e = r.color_ramp.elements; e[0].position, e[1].position = a, z; e[0].color, e[1].color = ca, cz; l.new(src, r.inputs[0]); return r.outputs[0]
        def mix(f, a, c):
            x = n.new("ShaderNodeMix"); x.data_type = "RGBA"
            l.new(f, x.inputs[0]) if not isinstance(f, float) else setattr(x.inputs[0], "default_value", f)
            for v, s in ((a, 6), (c, 7)):
                l.new(v, x.inputs[s]) if hasattr(v, "node") else setattr(x.inputs[s], "default_value", (*v, 1))
            return x.outputs[2]
        def math2(op, a, c):
            x = n.new("ShaderNodeMath"); x.operation = op
            for i, v in enumerate((a, c)): l.new(v, x.inputs[i]) if hasattr(v, "node") else setattr(x.inputs[i], "default_value", v)
            return x.outputs[0]
        big = ramp(noise(1.7), .35, .7); c = mix(big, tuple(v*.72 for v in col), tuple(min(1, v*1.12) for v in col))
        streak = n.new("ShaderNodeMapping"); streak.inputs["Scale"].default_value = (16, 16, .9); l.new(pos, streak.inputs[0])
        st = n.new("ShaderNodeTexNoise"); st.inputs["Scale"].default_value = 1.6; st.inputs["Detail"].default_value = 5; l.new(streak.outputs[0], st.inputs["Vector"])
        c = mix(math2("MULTIPLY", ramp(st.outputs[0], .55, .75), .55), c, (.09, .07, .04))
        ao = n.new("ShaderNodeAmbientOcclusion"); ao.samples = 4; ao.inputs["Distance"].default_value = .12
        c = mix(ramp(ao.outputs["AO"], .35, .95), tuple(v*.28 for v in col), c)
        edge = math2("MULTIPLY", math2("SUBTRACT", 1., dot.outputs["Value"]), 9.)
        chip = math2("MULTIPLY", edge, ramp(noise(26), .42, .56))
        spots = ramp(noise(9, 9), .7, .73)
        worn = math2("MULTIPLY", math2("MAXIMUM", chip, spots), wear); cl = n.new("ShaderNodeClamp"); l.new(worn, cl.inputs[0])
        c = mix(cl.outputs[0], c, (.16, .12, .08))
        if soot and CRISIS:
            sep = n.new("ShaderNodeSeparateXYZ"); l.new(pos, sep.inputs[0])
            h = ramp(math2("ADD", math2("MULTIPLY", sep.outputs[2], .3), math2("MULTIPLY", noise(2.4), .55)), .78, .98)
            c = mix(math2("MULTIPLY", h, .85), c, (.012, .01, .008))
        l.new(c, b.inputs["Base Color"])
        rr = ramp(noise(5), .3, .7, (rough*.75,)*3+(1,), (min(1, rough*1.4),)*3+(1,)); l.new(rr, b.inputs["Roughness"])
        bump = n.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = .06; bump.inputs["Distance"].default_value = .01
        l.new(noise(140, 2), bump.inputs["Height"]); l.new(bump.outputs[0], b.inputs["Normal"])
    return m

def tex(name, emit=0., rough=.35):
    m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links
    t = n.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(f"{TEX}/{name}.png"); b = n["Principled BSDF"]
    l.new(t.outputs[0], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = rough
    if emit: l.new(t.outputs[0], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = emit
    return m

OLIVE = mat("olive", (.17, .205, .125), .42, wear=1, soot=True)
GREEN = mat("graygreen", (.27, .32, .25), .4, wear=1, soot=True)
BEIGE = mat("beige", (.46, .40, .27), .45, wear=.9, soot=True)
DARK = mat("dark", (.035, .037, .033), .5, wear=.5)
STEEL = mat("steel", (.42, .42, .40), .32, 1)
CHROME = mat("chrome", (.7, .7, .68), .15, 1)
BAKE = mat("bakelite", (.018, .016, .014), .28)
GLASS = mat("screen", (.006, .009, .006), .12)
WALL = mat("wall", (.33, .33, .25), .75, wear=.7)
FLOOR = mat("floor", (.17, .18, .135), .3, wear=.8)
FLOOR2 = mat("floor2", (.105, .115, .085), .3, wear=.8)
RED = mat("redplastic", (.42, .025, .015), .35)
PLATE = mat("plate", (.62, .58, .44), .5)
WOOD = mat("wood", (.13, .07, .035), .5, wear=.6)
L = {"red": mat("lred", (1, .06, .02), emit=3.2), "amber": mat("lamber", (1, .36, .04), emit=2.4), "green": mat("lgreen", (.12, .8, .2), emit=1.3),
     "white": mat("lwhite", (1, .8, .5), emit=1.6), "off": mat("loff", (.10, .06, .035), .25)}
def lamp_mat():
    r = random.random()
    if CRISIS: return L["red"] if r < .3 else L["amber"] if r < .5 else L["white"] if r < .56 else L["off"]
    return L["green"] if r < .34 else L["white"] if r < .46 else L["amber"] if r < .5 else L["off"]

# ---------- vormen ----------
def finish(o, m, bev=0.):
    o.data.materials.append(m)
    if bev:
        b = o.modifiers.new("b", "BEVEL"); b.width = bev; b.segments = 3; b.limit_method = "ANGLE"
    return o
def mesh(verts, faces, m, bev=0., uv=None):
    d = bpy.data.meshes.new("m"); d.from_pydata(verts, [], faces); d.update(); o = bpy.data.objects.new("o", d); S.collection.objects.link(o)
    if uv:
        u = d.uv_layers.new()
        for i, c in enumerate(uv): u.data[i].uv = c
    return finish(o, m, bev)
def box(x0, x1, y0, y1, z0, z1, m, bev=.008):
    v = [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    return mesh(v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m, bev)
def quad(x0, x1, z0, z1, y, m): return mesh([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], [(0, 1, 2, 3)], m, uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
def cyl(p, r, h, m, axis="Y", verts=32, bev=0., r2=None):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r if r2 is None else r2, depth=h, location=p); o = bpy.context.object
    o.rotation_euler = {"Y": (math.pi/2, 0, 0), "X": (0, math.pi/2, 0), "Z": (0, 0, 0)}[axis]
    for q in o.data.polygons: q.use_smooth = len(q.vertices) == 4
    return finish(o, m, bev)
def ball(p, r, m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=r, location=p); o = bpy.context.object
    for q in o.data.polygons: q.use_smooth = True
    return finish(o, m)
def torus(p, R, r, m, rot=(math.pi/2, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=64, location=p, rotation=rot); o = bpy.context.object
    for q in o.data.polygons: q.use_smooth = True
    return finish(o, m)
FY = 2.2          # voorvlak van de staande panelen
def disc(x, z, r, y, m):
    k = 48; v = [(x+r*math.cos(2*math.pi*i/k), y, z+r*math.sin(2*math.pi*i/k)) for i in range(k)]
    return mesh(v, [tuple(range(k))], m, uv=[(.5+.5*math.cos(2*math.pi*i/k), .5+.5*math.sin(2*math.pi*i/k)) for i in range(k)])
def gauge(x, z, r, m, y=FY):
    cyl((x, y-.012, z), r*1.16, .03, BAKE, bev=.005, verts=48); disc(x, z, r, y-.0285, m); torus((x, y-.03, z), r*1.05, r*.055, CHROME)
def screws(x0, x1, z0, z1, y=FY):
    for x in (x0, x1):
        for z in (z0, z1): cyl((x, y-.003, z), .011, .01, STEEL, verts=12)
def lamp(x, z, r=.02, y=FY, m=None):
    cyl((x, y-.006, z), r*1.35, .014, CHROME, verts=20); ball((x, y-.014, z), r, m or lamp_mat())
def plate(x, z, w, h, y=FY): box(x-w/2, x+w/2, y-.005, y, z-h/2, z+h/2, PLATE, .001); [box(x-w*.36, x+w*(.36 if k == 0 else .1), y-.006, y-.004, z+h*(.16-.4*k)-h*.06, z+h*(.16-.4*k)+h*.06, BAKE, 0) for k in range(2)]
DIAL = [tex(f"dial{i}", .12) for i in range(6)]

# schuine lessenaar: punt (x, t) met t 0..1 van voor naar achter
A, B = Vector((0, 1.5, .88)), Vector((0, 2.16, 1.14)); tilt = math.atan2(B.z-A.z, B.y-A.y); N = Vector((0, -math.sin(tilt), math.cos(tilt)))
def on(x, t, h=0.): p = A.lerp(B, t) + N*h; return Vector((x, p.y, p.z))
def tiltcyl(x, t, r, h, m, up=0., verts=20):
    o = cyl(on(x, t, up+h/2), r, h, m, "Z", verts); o.rotation_euler = (tilt, 0, 0); return o
def switch(x, t):
    tiltcyl(x, t, .017, .012, CHROME, verts=6); o = cyl(on(x, t, .035), .0045, .05, CHROME, "Z", 10, r2=.008); o.rotation_euler = (tilt+random.choice((-.5, .5)), 0, 0)
def button(x, t, m, s=.022):
    o = box(-s, s, -s, s, 0, .02, m, .004); o.location = on(x, t); o.rotation_euler = (tilt, 0, 0)
    f = box(-s*1.2, s*1.2, -s*1.2, s*1.2, 0, .008, BAKE, .002); f.location = on(x, t); f.rotation_euler = (tilt, 0, 0)

HW = .78; TOP = 2.25
def station(x, body, idx):
    a, b = x-HW, x+HW
    # kast, lessenaar, staand paneel
    box(a+.012, b-.012, 1.62, 2.7, .1, .84, body, .012); box(a+.05, b-.05, 1.7, 2.7, 0, .1, DARK, 0)
    v = [(p[0], p[1], p[2]) for px in (a+.006, b-.006) for p in ((px, 1.46, .80), (px, 1.46, .87), (px, B.y+.04, 1.155), (px, 2.7, 1.155), (px, 2.7, .80))]
    mesh(v, [(4, 3, 2, 1, 0), (5, 6, 7, 8, 9), (0, 1, 6, 5), (1, 2, 7, 6), (2, 3, 8, 7), (3, 4, 9, 8), (4, 0, 5, 9)], body, .01)
    box(a+.006, b-.006, FY, 2.75, 1.15, TOP, body, .012)
    box(a, b, FY-.05, 2.8, TOP, TOP+.07, DARK, .012)                       # kap
    screws(a+.05, b-.05, 1.2, TOP-.05); screws(a+.06, b-.06, .16, .78, 1.62)
    for k in range(7): box(b-.36+k*0, b-.1, 1.612, 1.625, .15+k*.018, .157+k*.018, DARK, 0) if idx in (0, 3, 5) else None
    # bediening op de lessenaar
    rows = [("s", .2), ("b", .45), ("s", .7)] if idx % 2 else [("b", .2), ("s", .45), ("k", .72)]
    for kind, t in rows:
        n = 13 if kind == "s" else 11 if kind == "b" else 7
        for i in range(n):
            if random.random() < .1: continue
            px = a+.12 + (2*HW-.24)*i/(n-1)
            if kind == "s": switch(px, t)
            elif kind == "b": button(px, t, lamp_mat() if random.random() < .6 else random.choice([BAKE, PLATE, RED]))
            else: tiltcyl(px, t, .034, .03, BAKE); tiltcyl(px, t, .024, .008, CHROME, .03)
    for px in (a+.004, b-.004): box(px-.004, px+.004, 1.45, 2.2, .8, .87, DARK, 0)

XS = [(-2.5+i)*1.62 for i in range(6)]
for i, x in enumerate(XS): station(x, [OLIVE, GREEN, BEIGE, GREEN, OLIVE, GREEN][i], i)
for s in (-1, 1): box(min(s*4.86, s*5.5), max(s*4.86, s*5.5), 1.7, 2.75, 0, 2.05, DARK if s < 0 else OLIVE, .012)

# 01 alarmbord: tegels en tellervenster
x = XS[0]; box(x-.66, x+.66, FY-.04, FY, 1.5, 2.18, BAKE, .008); quad(x-.63, x+.63, 1.53, 2.15, FY-.042, tex("tiles_"+MODE, .85 if CRISIS else .4))
box(x-.3, x+.3, FY-.03, FY, 1.22, 1.44, BAKE, .01); quad(x-.26, x+.26, 1.25, 1.41, FY-.031, GLASS); gauge(x-.5, 1.33, .09, DIAL[0]); gauge(x+.5, 1.33, .09, DIAL[1])
# 02 console C-02: beeldbuis
x = XS[1]; box(x-.6, x+.6, FY-.12, FY, 1.36, 2.17, BEIGE, .05); box(x-.53, x+.53, FY-.135, FY-.1, 1.43, 2.10, BAKE, .04); quad(x-.47, x+.47, 1.49, 2.04, FY-.137, GLASS)
for k in range(7): lamp(x-.45+k*.15, 1.26, .022)
# 03 pompen: stroomschema en twee handwielen
x = XS[2]; box(x-.6, x+.6, FY-.02, FY, 1.55, 2.18, STEEL, .008); quad(x-.57, x+.57, 1.575, 2.155, FY-.022, tex("pumps", .1))
for s in (-1, 1):
    torus((x+s*.36, FY-.09, 1.36), .115, .014, RED); cyl((x+s*.36, FY-.05, 1.36), .022, .1, STEEL)
    for a in range(3): o = cyl((x+s*.36, FY-.09, 1.36), .008, .23, RED, "Z", 8); o.rotation_euler = (0, a*math.pi/3, 0)
quad(x-.17, x+.17, 1.29, 1.43, FY-.021, GLASS); box(x-.2, x+.2, FY-.02, FY, 1.26, 1.46, BAKE, .01)
# 04 patch: bandrecorder
x = XS[3]; box(x-.66, x+.66, FY-.05, FY, 1.5, 2.18, STEEL, .02); box(x-.63, x+.63, FY-.055, FY-.045, 1.53, 2.15, DARK, .01); rm = tex("reel", 0)
for s in (-1, 1): cyl((x+s*.31, FY-.07, 1.86), .26, .03, BAKE, verts=48); disc(x+s*.31, 1.86, .255, FY-.0865, rm); torus((x+s*.31, FY-.087, 1.86), .255, .006, CHROME)
box(x-.11, x+.11, FY-.1, FY-.05, 1.555, 1.62, CHROME, .01)
box(x-.4, x+.4, FY-.03, FY, 1.22, 1.44, BAKE, .01); quad(x-.36, x+.36, 1.25, 1.41, FY-.031, GLASS); lamp(x-.55, 1.33, .04, m=L["red"] if CRISIS else L["green"]); lamp(x+.55, 1.33, .04, m=L["off"])
# 05 grote drukmeter
x = XS[4]; cyl((x, FY-.02, 1.74), .47, .06, BAKE, verts=72, bev=.01); disc(x, 1.74, .42, FY-.0515, tex("pressure", .14)); torus((x, FY-.05, 1.74), .44, .02, CHROME)
for s in (-1, 1): gauge(x+s*.62, 1.3, .085, DIAL[2+(s > 0)]); lamp(x+s*.62, 1.52, .025); lamp(x+s*.62, 2.1, .025)
# 06 noodweergave: gevarenrand, dicht luik of brandend scherm
x = XS[5]; quad(x-.68, x+.68, 1.42, 2.2, FY-.012, tex("hazard")); box(x-.6, x+.6, FY-.04, FY-.005, 1.49, 2.13, BAKE, .01)
if CRISIS:
    for k in range(10): box(x-.56, x+.56, FY-.055, FY-.035, 1.52+k*.058, 1.574+k*.058, STEEL if k % 2 else GREEN, .006)
    box(x-.1, x+.1, FY-.08, FY-.05, 1.535, 1.565, CHROME, .008)
else: quad(x-.56, x+.56, 1.52, 2.1, FY-.042, GLASS)
plate(x-.42, 1.31, .26, .09); cyl((x, FY-.01, 1.31), .05, .03, CHROME); box(x-.006, x+.006, FY-.05, FY-.02, 1.28, 1.34, BAKE, 0); lamp(x+.3, 1.31, .03); lamp(x+.45, 1.31, .03)

# ---------- ruimte ----------
box(-7, 7, 4.5, 4.6, 0, 4.5, WALL, 0); box(-7, 7, -9, 4.6, 4.3, 4.4, WALL, 0)
for s in (-1, 1): box(min(s*6.2, s*6.3), max(s*6.2, s*6.3), -9, 4.6, 0, 4.4, WALL, 0)
for i in range(-13, 13):
    for j in range(-18, 10): box(i*.5, i*.5+.498, j*.5, j*.5+.498, -.02, 0, FLOOR if (i+j) % 2 else FLOOR2, 0)
box(-5.75, 5.75, 4.38, 4.5, 2.18, 4.12, DARK, .02); quad(-5.65, 5.65, 2.2, 4.06, 4.375, tex("mimic_"+MODE, .16 if CRISIS else .3))
for i in range(5):
    X = -4.4+i*2.2; on_ = (not CRISIS) or i == 1
    box(X-.75, X+.75, 3.35, 3.6, 4.02, 4.1, STEEL, .01); t = cyl((X, 3.47, 3.99), .022, 1.4, mat(f"tube{i}", (.86, 1, .84), emit=14) if on_ else L["off"], "X")
for y in (3.05, 3.2): cyl((0, y, 4.2), .05, 13, STEEL if y > 3.1 else RED, "X")
for X in (-3.3, 3.3):   # zwaailichten
    cyl((X, 3.9, 4.2), .1, .16, BAKE, "Z"); ball((X, 3.9, 4.09), .1, mat("beacon", (1, .03, .01), emit=30) if CRISIS else RED)

# ---------- voorgrond: bureau, printer, telefoon, papieren ----------
D = -2.9; box(-5, 5, D-.45, D+.45, .70, .75, WOOD, .01); box(-5, 5, D+.38, D+.42, .1, .7, OLIVE, .005); box(-5, 5, D+.43, D+.46, .69, .76, STEEL, .004)
def prop(o, loc, rz): o.location = loc; o.rotation_euler = (0, 0, rz); return o
px, py = -1.35, D
box(px-.31, px+.31, py-.2, py+.2, .755, .88, BEIGE, .02); box(px-.29, px+.29, py-.05, py+.17, .87, .94, DARK, .025); cyl((px, py+.02, .93), .028, .56, BAKE, "X"); [cyl((px+s*.325, py+.02, .92), .035, .03, BAKE, "X") for s in (-1, 1)]
pm = tex("paper", rough=.9)
prof = [(py-.42, .757), (py-.32, .76), (py-.22, .80), (py-.12, .92), (py-.02, .965), (py+.06, .985), (py+.14, 1.0), (py+.24, .97), (py+.34, .88)]
for i in range(len(prof)-1):
    (y0, z0), (y1, z1) = prof[i], prof[i+1]; u = i/(len(prof)-1); w = 1/(len(prof)-1)
    mesh([(px-.2, y0, z0), (px+.2, y0, z0), (px+.2, y1, z1), (px-.2, y1, z1)], [(0, 1, 2, 3)], pm, uv=[(0, u), (1, u), (1, u+w), (0, u+w)])
for k in range(5): lamp(px+.12+k*.03, .84, .008, py-.2)
def sheet(x, y, r, w=.21, h=.3, z=.752): prop(mesh([(-w/2, -h/2, 0), (w/2, -h/2, 0), (w/2, h/2, 0), (-w/2, h/2, 0)], [(0, 1, 2, 3)], pm, uv=[(0, 0), (1, 0), (1, .5), (0, .5)]), (x, y, z), r)
for q in [(-.5, D-.1, .2), (-.3, D+.08, -.35), (.1, D-.02, .1), (.75, D+.12, -.15), (2.15, D, .3), (-2.3, D+.05, -.2)]: sheet(*q, z=.752+random.random()*.002)
tx = 1.35; box(tx-.13, tx+.13, D-.1, D+.12, .75, .82, RED, .03); cyl((tx, D-.02, .83), .06, .02, PLATE, "Z"); box(tx-.14, tx+.14, D+.05, D+.1, .85, .885, RED, .016)
for s in (-1, 1): box(tx+s*.12-.03, tx+s*.12+.03, D+.04, D+.11, .815, .87, RED, .015)
cyl((.42, D+.05, .8), .04, .1, PLATE, "Z"); cyl((.42, D+.05, .846), .034, .01, mat("koffie", (.03, .012, .005), .1), "Z"); torus((.468, D+.05, .8), .025, .006, PLATE)
cyl((-.72, D+.18, .765), .07, .03, mat("asbak", (.2, .12, .03), .1), "Z")

# ---------- licht ----------
def light(kind, loc, power, col, size=.5, rot=(0, 0, 0), sy=None):
    d = bpy.data.lights.new("l", kind); d.energy = power; d.color = col
    if kind == "AREA": d.size = size; d.shape = "RECTANGLE" if sy else "SQUARE"; d.size_y = sy or size
    else: d.shadow_soft_size = size
    o = bpy.data.objects.new("l", d); o.location = loc; o.rotation_euler = rot; S.collection.objects.link(o)
TL = (.86, 1., .8)
for i in range(4):
    X = -4.2+i*2.8; k = 1. if not CRISIS else (.5 if i == 1 else .2)
    light("AREA", (X, .2, 4.15), 95*k, TL, 1.6, sy=.25); light("AREA", (X, -3.2, 4.15), 60*k, TL, 1.6, sy=.25)
FIRES = [(-4.3, .6), (-2.25, 1.), (-.95, .5), (.95, .8), (2.3, .55), (4.2, .95)]
if CRISIS:
    for X in (-3.3, 3.3): light("POINT", (X, 3.4, 3.8), 42, (1, .035, .015), .12)
    light("AREA", (0, -6.5, 3.9), 55, (1, .07, .03), 3, (math.radians(62), 0, 0), .5)
    for X, k in FIRES: light("POINT", (X, 2.05, TOP+.32), 20*k, (1, .34, .06), .14); light("POINT", (X, 3.0, TOP+.45), 15*k, (1, .34, .06), .14)
w = bpy.data.worlds.new("w"); S.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.5, .6, .5, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .015 if CRISIS else .06

# ---------- camera: frontaal, dus staande vlakken blijven rechthoekig ----------
VW = 10.6; DIST = 9.2
c = bpy.data.cameras.new("c"); c.sensor_width = 36; c.lens = 36*DIST/VW; c.shift_y = -.375/VW
o = bpy.data.objects.new("c", c); o.location = (0, FY-DIST, 1.75); o.rotation_euler = (math.pi/2, 0, 0); S.collection.objects.link(o); S.camera = o
R = S.render; R.engine = "CYCLES"; R.resolution_x = W; R.resolution_y = round(W*5.05/VW); R.resolution_percentage = 100
S.cycles.samples = SPP; S.cycles.use_denoising = True; S.cycles.max_bounces = 5; S.cycles.sample_clamp_indirect = 4; S.cycles.use_adaptive_sampling = True
S.view_settings.view_transform = "AgX"
try: S.view_settings.look = "AgX - Medium High Contrast"
except Exception as e: print(e)
S.view_settings.exposure = .7 if CRISIS else .35
R.filepath = OUT; R.image_settings.file_format = "PNG"
import time; t = time.time(); bpy.ops.render.render(write_still=True); print("render", round(time.time()-t))
