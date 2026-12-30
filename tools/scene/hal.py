"""Bouwt de beloopbare controlekamer in Blender (bpy), bakt het licht en schrijft de geometrie weg.
Gebruik: hal.py <uitmap> [lightmapmaat] [samples]
Uitvoer: kamer.pak (geometrie, gzip), kamer.json (indeling, botsvakken, panelen) en licht.png.
Lichtkaart: R = tl-buizen, G = zwaailichten, B = vuur; als wortel opgeslagen. Kleine onderdelen krijgen hetzelfde per hoekpunt."""
import bpy, bmesh, json, math, os, random, sys, time
import numpy as np
from mathutils import Matrix, Vector
OUT = sys.argv[1]; MAAT = int(sys.argv[2]) if len(sys.argv) > 2 else 2048; SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 64
os.makedirs(OUT, exist_ok=True); random.seed(1977)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
pi = math.pi

# ---------- verzamelen: per materiaal, groot (lichtkaart) of klein (licht per hoekpunt) ----------
KLEUR = dict(olijf=(.17,.205,.125), groen=(.27,.32,.25), beige=(.46,.40,.27), donker=(.035,.037,.033), staal=(.42,.42,.40), chroom=(.6,.6,.58), bakeliet=(.02,.018,.016), glas=(.01,.012,.01),
  muur=(.36,.35,.26), vloer=(.15,.16,.12), plafond=(.30,.30,.24), rood=(.42,.03,.02), plaat=(.62,.58,.44), hout=(.14,.075,.035), leer=(.05,.028,.018), beton=(.30,.29,.25), buisblauw=(.05,.15,.21), buisrood=(.33,.07,.04),
  lampA=(.3,.1,.05), lampB=(.3,.2,.05), lampC=(.1,.2,.1), lampD=(.4,.35,.25), tl=(.8,.8,.8), zwaai=(.5,.05,.03))
MAT = {}
def mat(n):
    if n not in MAT:
        m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (*KLEUR.get(n, (.45,.42,.33)), 1); b.inputs["Roughness"].default_value = 1; b.inputs["Specular IOR Level"].default_value = 0; MAT[n] = m
    return MAT[n]
M = Matrix.Identity(4); GROOT, KLEIN = [], []; BOTS = []
def reg(o, m, klein): o.data.materials.clear(); o.data.materials.append(mat(m)); (KLEIN if klein else GROOT).append(o); return o
def mesh(v, f, m, klein=False, uv=None, bev=0., dicht=False):
    d = bpy.data.meshes.new("m"); d.from_pydata([M @ Vector(p) for p in v], [], f)
    if dicht: h = bmesh.new(); h.from_mesh(d); bmesh.ops.recalc_face_normals(h, faces=h.faces); h.to_mesh(d); h.free()
    d.update(); o = bpy.data.objects.new("o", d); S.collection.objects.link(o)
    u = d.uv_layers.new(name="uv0")
    if uv:
        for i, c in enumerate(uv): u.data[i].uv = c
    if bev:
        b = o.modifiers.new("b", "BEVEL"); b.width = bev; b.segments = 2; b.limit_method = "ANGLE"
    return reg(o, m, klein)
def box(x0, x1, y0, y1, z0, z1, m, bev=0., klein=False):
    v = [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    return mesh(v, [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)], m, klein, bev=bev)
def quad(x0, x1, z0, z1, y, m, klein=False): return mesh([(x0,y,z0),(x1,y,z0),(x1,y,z1),(x0,y,z1)], [(0,1,2,3)], m, klein, [(0,0),(1,0),(1,1),(0,1)])
def draai(prof, p, as_, m, n=12, klein=True, glad=True):
    """Omwentelingslichaam: prof = [(straal, hoogte)], langs X, Y of Z."""
    v, f = [], []
    A = {"Z": lambda r,a,h: (r*math.cos(a), r*math.sin(a), h), "Y": lambda r,a,h: (r*math.cos(a), h, -r*math.sin(a)), "X": lambda r,a,h: (h, r*math.cos(a), r*math.sin(a))}[as_]
    for r, h in prof: v += [tuple(Vector(p)+Vector(A(r, 2*pi*i/n, h))) for i in range(n)]
    for k in range(len(prof)-1): f += [(k*n+i, k*n+(i+1)%n, (k+1)*n+(i+1)%n, (k+1)*n+i) for i in range(n)]
    if prof[0][0] > 0: f.append(tuple(range(n))[::-1])
    if prof[-1][0] > 0: f.append(tuple((len(prof)-1)*n+i for i in range(n)))
    o = mesh(v, f, m, klein)
    if glad:
        for q in o.data.polygons: q.use_smooth = len(q.vertices) == 4
    return o
def cyl(p, r, h, m, as_="Y", n=12, klein=True): return draai([(r, -h/2), (r, h/2)], p, as_, m, n, klein)
def bol(p, r, m, n=10): return draai([(max(.001, r*math.sin(a)), -r*math.cos(a)) for a in [pi*k/4 for k in range(5)]], p, "Z", m, n)
def ring(p, R, r, m, as_="Y", N=36, n=6):
    v = []; f = []
    for i in range(N):
        a = 2*pi*i/N
        for j in range(n):
            b = 2*pi*j/n; q = R+r*math.cos(b); c = {"Y": (q*math.cos(a), r*math.sin(b), q*math.sin(a)), "Z": (q*math.cos(a), q*math.sin(a), r*math.sin(b)), "X": (r*math.sin(b), q*math.cos(a), q*math.sin(a))}[as_]; v.append(tuple(Vector(p)+Vector(c)))
            f.append((i*n+j, i*n+(j+1)%n, ((i+1)%N)*n+(j+1)%n, ((i+1)%N)*n+j))
    o = mesh(v, f, m, True)
    for q in o.data.polygons: q.use_smooth = True
    return o
def schijf(x, z, r, y, m, n=32):
    return mesh([(x+r*math.cos(2*pi*i/n), y, z+r*math.sin(2*pi*i/n)) for i in range(n)], [tuple(range(n))], m, True, [(.5+.5*math.cos(2*pi*i/n), .5+.5*math.sin(2*pi*i/n)) for i in range(n)])
def bots(x0, x1, y0, y1):
    p = [M @ Vector((x, y, 0)) for x in (x0, x1) for y in (y0, y1)]; BOTS.append([round(f(q[i] for q in p), 3) for i, f in ((0, min), (0, max), (1, min), (1, max))])

# ---------- paneelkast; oorsprong midden-achter op de vloer, voorkant naar -y ----------
FY = -.6; HW = .8; TOP = 2.25
A, B = Vector((0, -1.3, .88)), Vector((0, -.64, 1.14)); kant = math.atan2(B.z-A.z, B.y-A.y); N = Vector((0, -math.sin(kant), math.cos(kant)))
def op(x, t): p = A.lerp(B, t); return Matrix.Translation((x, p.y, p.z)) @ Matrix.Rotation(kant, 4, "X")
class In:
    def __init__(s, m): s.m = m
    def __enter__(s): global M; s.o = M; M = M @ s.m
    def __exit__(s, *a): global M; M = s.o
lampsoort = lambda: random.choice(["lampA", "lampA", "lampB", "lampC", "lampD", "bakeliet", "bakeliet"])
def lamp(x, z, r=.02, m=None, y=FY): cyl((x, y-.006, z), r*1.35, .014, "chroom", n=12); bol((x, y-.012, z), r, m or lampsoort(), 8)
def meter(x, z, r, k, y=FY): cyl((x, y-.012, z), r*1.16, .03, "bakeliet", n=24); schijf(x, z, r, y-.0285, f"t_dial{k%6}"); ring((x, y-.03, z), r*1.05, r*.055, "chroom", N=28)
def lessenaar(idx):
    for soort, t in ([("s", .2), ("b", .45), ("s", .7)] if idx % 2 else [("b", .2), ("s", .45), ("k", .72)]):
        n = {"s": 13, "b": 11, "k": 7}[soort]
        for i in range(n):
            if random.random() < .12: continue
            with In(op(-HW+.12+(2*HW-.24)*i/(n-1), t)):
                if soort == "s":
                    cyl((0, 0, .006), .017, .012, "chroom", "Z", 6)
                    with In(Matrix.Rotation(random.choice((-.5, .5)), 4, "X")): draai([(.0045, .005), (.008, .055)], (0, 0, 0), "Z", "chroom", 6)
                elif soort == "b": box(-.026, .026, -.026, .026, 0, .008, "bakeliet", klein=True); box(-.021, .021, -.021, .021, .008, .02, lampsoort() if random.random() < .7 else random.choice(["plaat", "rood"]), klein=True)
                else: cyl((0, 0, .015), .034, .03, "bakeliet", "Z", 14); cyl((0, 0, .034), .024, .008, "chroom", "Z", 14)
def kast(lak, idx):
    a, b = -HW, HW
    box(a+.012, b-.012, -1.18, 0, .1, .84, lak, .012); box(a+.05, b-.05, -1.1, 0, 0, .1, "donker")
    v = [p for px in (a+.006, b-.006) for p in ((px, -1.34, .80), (px, -1.34, .87), (px, -.6, 1.155), (px, 0, 1.155), (px, 0, .80))]
    mesh(v, [(4,3,2,1,0),(5,6,7,8,9),(0,1,6,5),(1,2,7,6),(2,3,8,7),(3,4,9,8),(4,0,5,9)], lak, bev=.01, dicht=True)
    box(a+.006, b-.006, FY, 0, 1.15, TOP, lak, .012); box(a, b, FY-.05, .02, TOP, TOP+.07, "donker", .012)
    for x in (a+.05, b-.05):
        for z in (1.2, TOP-.05): cyl((x, FY-.003, z), .011, .01, "staal", n=6)
    lessenaar(idx); bots(a, b, -1.34, .02)
def sier(soort):
    """Vulling van een paneel zonder puzzel."""
    if soort == 0:
        for i in range(4):
            for j in range(2): meter(-.54+i*.36, 1.48+j*.42, .13, i+j*3)
    elif soort == 1:
        box(-.66, .66, FY-.02, FY, 1.55, 2.15, "staal", .008); quad(-.62, .62, 1.59, 2.11, FY-.022, "t_tegels")
        for i in range(9): lamp(-.56+i*.14, 1.35)
    elif soort == 2:
        for i in range(3): box(-.6+i*.42, -.24+i*.42, FY-.03, FY, 1.45, 2.1, "plaat", .008); quad(-.57+i*.42, -.27+i*.42, 1.62, 2.07, FY-.032, "t_paper"); cyl((-.42+i*.42, FY-.04, 1.53), .03, .03, "bakeliet")
        for i in range(7): lamp(-.45+i*.15, 1.3, .016)
    else:
        for i in range(12):
            for j in range(5): lamp(-.6+i*.109, 1.62+j*.12, .017)
        for i in range(3): meter(-.45+i*.45, 1.38, .1, i+2)
def bij(x, y, rot): return In(Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.radians(rot), 4, "Z"))
PANEEL = {}
def paneel(nr, x, y, rot, lak):
    PANEEL[nr] = dict(x=x, y=y, rot=rot)
    with bij(x, y, rot):
        kast(lak, nr); f = FY
        if nr == 1:
            box(-.68, .68, f-.04, f, 1.5, 2.18, "bakeliet", .008); quad(-.63, .63, 1.53, 2.15, f-.042, "t_tegels"); box(-.3, .3, f-.03, f, 1.22, 1.44, "bakeliet", .01); meter(-.5, 1.33, .09, 0); meter(.5, 1.33, .09, 1)
        elif nr == 2:
            box(-.6, .6, f-.14, f, 1.36, 2.17, "beige", .04); box(-.53, .53, f-.155, f-.1, 1.43, 2.10, "bakeliet", .02)
            for k in range(7): lamp(-.45+k*.15, 1.26, .022)
        elif nr == 3:
            box(-.6, .6, f-.02, f, 1.55, 2.18, "staal", .008); quad(-.57, .57, 1.575, 2.155, f-.022, "t_pumps"); box(-.2, .2, f-.02, f, 1.26, 1.46, "bakeliet", .01)
            for s in (-1, 1):
                ring((s*.42, f-.09, 1.36), .115, .014, "rood"); cyl((s*.42, f-.05, 1.36), .022, .1, "staal")
                for a in range(3):
                    with In(Matrix.Translation((s*.42, f-.09, 1.36)) @ Matrix.Rotation(a*pi/3, 4, "Y")): cyl((0, 0, 0), .008, .23, "rood", "Z", 6)
        elif nr == 4:
            box(-.66, .66, f-.05, f, 1.5, 2.18, "staal", .015); box(-.63, .63, f-.055, f-.045, 1.53, 2.15, "donker")
            box(-.4, .4, f-.03, f, 1.22, 1.44, "bakeliet", .01); lamp(-.55, 1.33, .04, "lampA"); lamp(.55, 1.33, .04, "bakeliet"); box(-.11, .11, f-.1, f-.05, 1.555, 1.62, "chroom", .01)
        elif nr == 5:
            cyl((0, f-.02, 1.74), .47, .06, "bakeliet", n=56); schijf(0, 1.74, .417, f-.0515, "t_pressure", 56); ring((0, f-.05, 1.74), .44, .02, "chroom", N=56, n=8)
            for s in (-1, 1): meter(s*.62, 1.3, .085, 3+s); lamp(s*.62, 1.52, .025); lamp(s*.62, 2.1, .025)
        else:
            quad(-.7, .7, 1.42, 2.2, f-.012, "t_hazard"); box(-.6, .6, f-.04, f-.005, 1.49, 2.13, "bakeliet", .01); box(-.55, -.29, f-.005, f, 1.27, 1.36, "plaat", klein=True)
            cyl((0, f-.01, 1.31), .05, .03, "chroom"); lamp(.3, 1.31, .03); lamp(.45, 1.31, .03)
        # hangbord erboven
        for s in (-1, 1): cyl((s*.5, -.45, 3.72), .012, .95, "staal", "Z", 6)
        box(-.68, .68, -.49, -.41, 2.86, 3.26, "donker", .01)

# ---------- de zaal: x -8..8, y -6.5..6.5, hoogte 4.2 ----------
RX, RY, H = 8, 6.5, 4.2
mesh([(-RX,-RY,0),(RX,-RY,0),(RX,RY,0),(-RX,RY,0)], [(0,1,2,3)], "vloer"); mesh([(-RX,-RY,H),(RX,-RY,H),(RX,RY,H),(-RX,RY,H)], [(3,2,1,0)], "plafond")
for a, b in (((-RX,RY),(RX,RY)), ((RX,RY),(RX,-RY)), ((RX,-RY),(-RX,-RY)), ((-RX,-RY),(-RX,RY))): mesh([(*a,0),(*b,0),(*b,H),(*a,H)], [(0,1,2,3)], "muur")
for x in (-4, 0, 4): box(x-.12, x+.12, -RY, RY, H-.25, H, "beton", .01)
paneel(1, -2.4, 6.2, 0, "olijf"); paneel(2, 3.4, -.7, 0, "groen"); paneel(3, -7.7, 1.2, 90, "beige"); paneel(4, -5.9, -6.2, 180, "groen"); paneel(5, 7.7, 2.6, -90, "olijf"); paneel(6, 5.9, -6.2, 180, "groen")
i = 0
for x in (-7.2+1.6*0, -5.6, -4.0, -.8, .8, 2.4, 4.0, 5.6):
    if x < -7: continue
    with bij(x, 6.2, 0): kast(["groen", "olijf", "groen", "beige", "olijf"][i % 5], i); sier(i % 4)
    i += 1
for x, y, r in ((7.7, 1.0, -90), (7.7, 4.2, -90), (5.0, -.7, 0), (-7.7, 2.8, 90), (4.3, -6.2, 180)):
    with bij(x, y, r): kast(["beige", "groen", "olijf"][i % 3], i); sier((i+1) % 4)
    i += 1
# overzichtsbord noordwand
box(-5.9, 5.9, RY-.12, RY, 2.42, 3.86, "donker", .02); mesh([(-5.8, RY-.125, 2.48),(5.8, RY-.125, 2.48),(5.8, RY-.125, 3.80),(-5.8, RY-.125, 3.80)], [(0,1,2,3)], "t_mimic", uv=[(0,0),(1,0),(1,1),(0,1)])
# rekenkasten: gangpad naar paneel 04
def rek(x, y, r, k):
    with bij(x, y, r):
        box(-.44, .44, -.7, 0, .08, 2.0, ["beige", "groen"][k % 2], .012); box(-.42, .42, -.66, 0, 0, .08, "donker"); box(-.38, .38, -.715, -.7, .25, 1.9, "donker", .005); bots(-.44, .44, -.71, 0)
        if k % 3 == 0:
            for z in (1.55, .98): cyl((0, -.73, z), .25, .03, "bakeliet", n=32); schijf(0, z, .236, -.7465, "t_reel"); ring((0, -.747, z), .245, .006, "chroom")
        else:
            for zz in range(6): box(-.34, .34, -.725, -.715, .42+zz*.24, .6+zz*.24, "staal" if zz % 2 else "bakeliet", klein=True); [lamp(-.28+q*.08, .51+zz*.24, .009, y=-.725) for q in range(8) if random.random() < .7]
for k in range(4): rek(-7.7, -4.55+k*.9, 90, k)
for k in range(4): rek(-3.75, -4.75+k*.9, -90, k+1)
for k in range(4):   # achterkant gangpadrij
    with bij(-3.75, -4.75+k*.9, 90): box(-.4, .4, -.03, 0, .2, 1.9, "donker", .004); [box(-.3, .3, -.036, -.03, .4+q*.07, .425+q*.07, "staal", klein=True) for q in range(18)]
# pompen bij paneel 03
for k, (y, m) in enumerate(((-.62, "buisblauw"), (4.55, "buisrood"))):
    with bij(-7.0, y, 0):
        box(-.55, .55, -.36, .36, 0, .16, "beton", .02); cyl((0, 0, .55), .3, .8, m, "X", 28, False); cyl((-.45, 0, .55), .24, .1, "staal", "X", 28); cyl((.45, 0, .55), .36, .12, m, "X", 28, False); cyl((.45, 0, 1.6), .09, 2.0, m, "Z", 16, False); cyl((.45, 0, 1.12), .14, .05, "staal", "Z", 16); ring((.45, -.2, 1.5), .13, .014, "rood"); cyl((.45, -.1, 1.5), .02, .2, "staal", "Y", 8); bots(-.6, .62, -.4, .4)
        cyl((.45, 0, 2.9), .09, .8, m, "Z", 16, False)
for z, m, x in ((3.45, "buisblauw", -6.55), (3.3, "buisrood", -6.8), (3.6, "staal", -7.3)): cyl((x, 0, z), .09, 13, m, "Y", 16, False)
for y in range(-5, 7, 2): box(-7.5, -6.4, y-.03, y+.03, 3.12, 3.18, "staal")
box(6.6, 7.5, -RY, RY, 3.3, 3.75, "staal", .02)   # luchtkanaal
for y in range(-6, 7, 2): box(6.57, 7.53, y-.03, y+.03, 3.27, 3.78, "donker")
# bureau in het midden
def vel(x, y, r, z=.763):
    with In(Matrix.Translation((x, y, z)) @ Matrix.Rotation(r, 4, "Z")): mesh([(-.105,-.15,0),(.105,-.15,0),(.105,.15,0),(-.105,.15,0)], [(0,1,2,3)], "t_paper", True, [(0,0),(1,0),(1,.5),(0,.5)])
with bij(-.9, 1.7, 0):
    box(-1.9, 1.9, -.45, .45, .70, .76, "hout", .01); box(-1.85, -1.75, -.42, .42, 0, .7, "olijf", .01); box(1.35, 1.85, -.42, .42, 0, .7, "olijf", .01); box(-1.75, 1.35, .36, .4, .1, .7, "olijf"); bots(-1.9, 1.9, -.45, .45)
    x = -1.1; box(x-.31, x+.31, -.2, .2, .765, .89, "beige", .02); box(x-.29, x+.29, -.05, .17, .88, .95, "donker", .02); cyl((x, .02, .94), .028, .62, "bakeliet", "X")
    pr = [(-.42,.767),(-.32,.77),(-.22,.81),(-.12,.93),(-.02,.975),(.06,.995),(.14,1.01),(.24,.98),(.34,.89)]
    for q in range(8): (y0,z0),(y1,z1) = pr[q], pr[q+1]; mesh([(x-.2,y0,z0),(x+.2,y0,z0),(x+.2,y1,z1),(x-.2,y1,z1)], [(0,1,2,3)], "t_paper", True, [(0,q/8),(1,q/8),(1,(q+1)/8),(0,(q+1)/8)])
    for q in ((-.4,-.1,.2),(-.1,.1,-.35),(.3,-.05,.1),(1.5,.12,-.15)): vel(*q, z=.762+random.random()*.003)
    x = .9; box(x-.13, x+.13, -.1, .12, .76, .83, "rood", .025); cyl((x, -.02, .84), .06, .02, "plaat", "Z", 20); box(x-.14, x+.14, .05, .1, .86, .895, "rood", .012); [box(x+s*.12-.03, x+s*.12+.03, .04, .11, .82, .88, "rood", .01) for s in (-1, 1)]
    cyl((.55, .1, .81), .04, .1, "plaat", "Z", 18); cyl((.55, .1, .857), .034, .008, "bakeliet", "Z", 16)
    cyl((1.65, .2, .775), .08, .03, "olijf", "Z", 18); cyl((1.65, .2, .95), .01, .34, "chroom", "Z", 8); draai([(.12, 0), (.05, .09)], (1.6, .12, 1.1), "Z", "olijf", 18)
def stoel(x, y, r):
    with bij(x, y, r):
        box(-.24, .24, -.24, .24, .46, .54, "leer", .03); box(-.22, .22, -.30, -.24, .66, 1.06, "leer", .025); box(-.03, .03, -.31, -.28, .48, .75, "staal"); cyl((0,0,.27), .03, .38, "staal", "Z"); bots(-.26, .26, -.3, .26)
        for a in range(5):
            with In(Matrix.Rotation(a*math.tau/5, 4, "Z")): box(-.02, .02, 0, .28, .06, .09, "staal", klein=True)
stoel(-1.6, .75, 8); stoel(.3, .6, -30); stoel(3.7, -2.75, 25); stoel(5.9, 1.9, -75)
# pilaren, deur, brandkast, klok, radiator
for x, y in ((-1.7, -2.4), (1.4, -2.4)): box(x-.22, x+.22, y-.22, y+.22, 0, H, "beton", .02); box(x-.225, x+.225, y-.225, y+.225, .9, 1.02, "t_hazard"); bots(x-.22, x+.22, y-.22, y+.22)
with bij(0, -6.5, 180):
    box(-1.0, 1.0, -.1, 0, 0, 2.35, "staal", .02); box(-.9, -.01, -.14, -.1, .04, 2.26, "olijf", .012); box(.01, .9, -.14, -.1, .04, 2.26, "olijf", .012); ring((.0, -.22, 1.1), .2, .018, "rood"); cyl((0, -.17, 1.1), .03, .12, "staal")
    for s in (-1, 1): cyl((s*.6, -.15, 1.7), .13, .03, "chroom", n=24); cyl((s*.6, -.155, 1.7), .1, .03, "glas", n=24)
    box(-.5, .5, -.08, 0, 2.5, 2.75, "bakeliet", .01)
with bij(1.9, -6.5, 180): box(-.3, .3, -.22, 0, .9, 1.7, "rood", .015); cyl((0, -.225, 1.3), .2, .02, "plaat", n=28); ring((0, -.235, 1.3), .1, .05, "bakeliet", N=20, n=8)
with bij(-1.9, -6.5, 180): cyl((0, -.14, .75), .09, .5, "rood", "Z", 18, False); cyl((0, -.14, 1.05), .03, .1, "bakeliet", "Z", 8)
# hek rond paneel 06
for x in (4.75, 7.05): cyl((x, -3.9, .5), .03, 1.0, "rood", "Z", 10); cyl((x, -3.9, .02), .11, .03, "bakeliet", "Z", 16)
bots(4.68, 4.82, -3.97, -3.83); bots(6.98, 7.12, -3.97, -3.83)
# verlichting als voorwerp
TL = [(x, y) for x in (-6, -2, 2, 6) for y in (-4.4, 0, 4.4)]
for x, y in TL: box(x-.16, x+.16, y-.8, y+.8, 3.86, 3.93, "staal", .008); [cyl((x+s*.07, y, 3.84), .02, 1.5, "tl", "Y", 8) for s in (-1, 1)]; [box(x-.01, x+.01, y+s*.6-.01, y+s*.6+.01, 3.93, H, "staal", klein=True) for s in (-1, 1)]
ZW = [(-7.85, -2.6), (7.85, -1.6), (-3.2, 6.38), (4.8, 6.38), (-2.7, -6.38), (3.2, -6.38)]
for x, y in ZW: cyl((x, y, 3.0 if abs(y) < 6 or y < 0 else 4.0), .1, .08, "bakeliet", "Z", 16); bol((x, y, 3.08 if abs(y) < 6 or y < 0 else 4.06), .09, "zwaai", 14)

# ---------- samenvoegen ----------
def samen(lijst, naam):
    bpy.ops.object.select_all(action="DESELECT")
    for o in lijst: o.select_set(True)
    bpy.context.view_layer.objects.active = lijst[0]; bpy.ops.object.convert(target="MESH"); bpy.ops.object.join(); o = bpy.context.object; o.name = naam
    t = o.modifiers.new("t", "TRIANGULATE"); bpy.ops.object.convert(target="MESH"); return o
g = samen(GROOT, "groot"); k = samen(KLEIN, "klein"); print("driehoeken", len(g.data.polygons), len(k.data.polygons), flush=True)
bpy.ops.object.select_all(action="DESELECT"); g.select_set(True); bpy.context.view_layer.objects.active = g
u1 = g.data.uv_layers.new(name="uv1"); g.data.uv_layers.active = u1; t0 = time.time()
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=1.6/MAAT, margin_method="FRACTION", scale_to_bounds=False); bpy.ops.object.mode_set(mode="OBJECT"); print("uv", round(time.time()-t0), flush=True)
k.data.uv_layers.new(name="uv1")
kc = k.data.color_attributes.new("licht", "FLOAT_COLOR", "CORNER"); k.data.color_attributes.active_color = kc

# ---------- licht bakken ----------
S.render.engine = "CYCLES"; S.cycles.samples = SPP; S.cycles.max_bounces = 4; S.cycles.diffuse_bounces = 3; S.cycles.use_adaptive_sampling = False; S.cycles.sample_clamp_indirect = 3
w = bpy.data.worlds.new("w"); S.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[1].default_value = 0
def licht(soort, p, e, maat, rot=(0,0,0), sy=None):
    d = bpy.data.lights.new("l", soort); d.energy = e
    if soort == "AREA": d.shape = "RECTANGLE"; d.size = maat; d.size_y = sy
    else: d.shadow_soft_size = maat
    o = bpy.data.objects.new("l", d); o.location = p; o.rotation_euler = rot; S.collection.objects.link(o); return o
vuurplek = {}
for nr, p in PANEEL.items():
    m = Matrix.Rotation(math.radians(p["rot"]), 4, "Z"); d = m @ Vector((.32*(-1)**nr, -.28, 0)); vuurplek[nr] = (p["x"]+d.x, p["y"]+d.y, 2.32)
LICHTEN = [[licht("AREA", (x, y, 3.81), 62, .3, sy=1.5) for x, y in TL],
           [licht("POINT", (x*(.955 if abs(x) > 7.5 else 1), y*(.965 if abs(y) > 6 else 1), 3.1 if abs(y) < 6 or y < 0 else 4.0), 45, .1) for x, y in ZW],
           [licht("POINT", (x, y, z+.4), 60, .16) for x, y, z in vuurplek.values()]]
img = bpy.data.images.new("licht", MAAT, MAAT, float_buffer=True, alpha=False); img.colorspace_settings.name = "Non-Color"
for m in g.data.materials: n = m.node_tree.nodes.new("ShaderNodeTexImage"); n.image = img; m.node_tree.nodes.active = n
kaart = np.zeros((MAAT, MAAT, 3), np.float32); hoek = np.zeros((len(k.data.loops), 3), np.float32)
for c, groep in enumerate(LICHTEN):
    t0 = time.time()
    for q in LICHTEN:
        for l in q: l.hide_render = q is not groep
    kw = dict(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, use_clear=True)
    bpy.ops.object.select_all(action="DESELECT"); g.select_set(True); bpy.context.view_layer.objects.active = g; bpy.ops.object.bake(**kw, margin=4, margin_type="EXTEND")
    kaart[..., c] = np.array(img.pixels[:], np.float32).reshape(MAAT, MAAT, -1)[..., :3].mean(-1)
    bpy.ops.object.select_all(action="DESELECT"); k.select_set(True); bpy.context.view_layer.objects.active = k; bpy.ops.object.bake(**kw, target="VERTEX_COLORS")
    a = np.zeros(len(k.data.loops)*4, np.float32); kc.data.foreach_get("color", a); hoek[:, c] = a.reshape(-1, 4)[:, :3].mean(-1); print("bak", c, round(time.time()-t0), flush=True)
# ruis wegfilteren binnen elk uv-eiland; randen worden daarna iets uitgesmeerd zodat er geen naden ontstaan
from scipy import ndimage as nd
dek = kaart.sum(-1) > 1e-6; laag = nd.median_filter(kaart, size=(5, 5, 1)); laag = np.where(nd.binary_erosion(dek, iterations=2)[..., None], laag, kaart)
def glad(a, m, s): w = nd.gaussian_filter(m.astype(np.float32), s); return np.stack([nd.gaussian_filter(a[..., c]*m, s)/np.maximum(w, 1e-4) for c in range(3)], -1)
zacht = glad(laag, dek, 1.6*MAAT/2048); diep = nd.binary_erosion(dek, iterations=3); kaart = np.where(diep[..., None], zacht, np.where(dek[..., None], laag, glad(laag, dek, 1.5)))
schaal = [float(np.percentile(kaart[..., c], 99.7)) for c in range(3)]; print("schaal", schaal)
code = lambda a: np.clip(np.sqrt(np.clip(a/np.array(schaal, np.float32), 0, 1))*255+.5, 0, 255).astype(np.uint8)
from PIL import Image
Image.fromarray(code(kaart)[::-1]).save(f"{OUT}/licht.png")

# ---------- geometrie wegschrijven ----------
delen, blob = [], bytearray()
def put(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return o
SCH = 4000.
for ob, kl in ((g, hoek*0), (k, hoek)):
    d = ob.data; L = len(d.loops); vi = np.zeros(L, np.int32); d.loops.foreach_get("vertex_index", vi); co = np.zeros(len(d.vertices)*3, np.float32); d.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    no = np.zeros(L*3, np.float32); d.corner_normals.foreach_get("vector", no); no = no.reshape(-1, 3)
    uv = []
    for n in ("uv0", "uv1"): a = np.zeros(L*2, np.float32); d.uv_layers[n].uv.foreach_get("vector", a); uv.append(np.clip(a.reshape(-1, 2), 0, 1))
    pm = np.zeros(len(d.polygons), np.int32); d.polygons.foreach_get("material_index", pm); lm = np.repeat(pm, 3)
    klr = code(kl) if ob is k else np.zeros((L, 3), np.uint8)
    rij = np.concatenate([np.round(co[vi]*SCH).astype(np.int32), np.round(no*127).astype(np.int32), np.round(uv[0]*65535).astype(np.int32), np.round(uv[1]*65535).astype(np.int32), klr.astype(np.int32)], 1)
    for m in range(len(d.materials)):
        r = rij[lm == m]
        if not len(r): continue
        u, inv = np.unique(r, axis=0, return_inverse=True); inv = inv.reshape(-1); n = len(u)
        pad = lambda a, t: np.concatenate([a, np.zeros((n, 1), a.dtype)], 1).astype(t)
        delen.append(dict(mat=d.materials[m].name, klein=ob is k, n=n, i=len(inv), pos=put(pad(u[:, 0:3], np.int16)), nor=put(pad(u[:, 3:6], np.int8)), uv0=put(u[:, 6:8].astype(np.uint16)) if d.materials[m].name.startswith("t_") else None, uv1=None if ob is k else put(u[:, 8:10].astype(np.uint16)), licht=put(pad(u[:, 10:13], np.uint8)) if ob is k else None, idx=put(inv.astype(np.uint32 if n > 65535 else np.uint16)), idx32=bool(n > 65535)))
import gzip
open(f"{OUT}/kamer.pak", "wb").write(gzip.compress(bytes(blob), 9))
json.dump(dict(schaal=SCH, licht=schaal, delen=delen, bots=BOTS, panelen=PANEEL, vuur=vuurplek, tl=TL, zwaai=ZW, ruimte=[RX, RY, H]), open(f"{OUT}/kamer.json", "w"))
print("klaar", len(blob)//1024, "kB", len(delen), "delen")
