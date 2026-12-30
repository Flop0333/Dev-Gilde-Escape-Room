"""Bouwt de ronde controlekamer in Blender (bpy), bakt het licht en schrijft de geometrie weg.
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
  muur=(.36,.35,.26), vloer=(.15,.16,.12), plafond=(.30,.30,.24), rood=(.42,.03,.02), plaat=(.62,.58,.44), hout=(.14,.075,.035), leer=(.05,.028,.018), beton=(.30,.29,.25), messing=(.62,.40,.13), koper=(.62,.27,.12), noten=(.20,.095,.04), staalblauw=(.13,.21,.29), wit=(.66,.68,.66), petrol=(.04,.17,.18), antraciet=(.07,.075,.08), geel=(.70,.42,.02), buisblauw=(.05,.15,.21), buisrood=(.33,.07,.04),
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
FY = -.6; HW = 1.27; TOP = 2.43
PLAAT = (1.2, 1.22, 2.351)   # halve breedte, onder en boven van het bedieningsvlak; daar tekent de webpagina het paneel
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
    """Grove, van veraf leesbare knoppen."""
    for soort, t in ([("s", .28), ("b", .70)] if idx % 2 else [("b", .28), ("k", .70)]):
        n = {"s": 10, "b": 11, "k": 7}[soort]
        for i in range(n):
            with In(op(-HW+.16+(2*HW-.32)*i/(n-1), t)):
                if soort == "s":
                    cyl((0, 0, .008), .032, .016, "chroom", "Z", 8)
                    with In(Matrix.Rotation(random.choice((-.5, .5)), 4, "X")): draai([(.010, .005), (.017, .09)], (0, 0, 0), "Z", "plaat", 6)
                elif soort == "b": box(-.05, .05, -.05, .05, 0, .012, "bakeliet", klein=True); box(-.04, .04, -.04, .04, .012, .035, lampsoort() if random.random() < .75 else random.choice(["plaat", "rood"]), klein=True)
                else: cyl((0, 0, .025), .062, .05, "bakeliet", "Z", 10); box(-.008, .008, 0, .06, .05, .056, "plaat", klein=True)
def kast(lak, idx):
    a, b = -HW, HW
    box(a+.012, b-.012, -1.18, 0, .1, .84, lak, .012); box(a+.05, b-.05, -1.1, 0, 0, .1, "donker")
    v = [p for px in (a+.006, b-.006) for p in ((px, -1.34, .80), (px, -1.34, .87), (px, -.6, 1.155), (px, 0, 1.155), (px, 0, .80))]
    mesh(v, [(4,3,2,1,0),(5,6,7,8,9),(0,1,6,5),(1,2,7,6),(2,3,8,7),(3,4,9,8),(4,0,5,9)], lak, bev=.01, dicht=True)
    box(a+.006, b-.006, FY, 0, 1.15, TOP, lak, .012); box(a, b, FY-.05, .02, TOP, TOP+.07, "donker", .012)
    for x in (a+.05, b-.05):
        for z in (1.2, TOP-.05): cyl((x, FY-.003, z), .011, .01, "staal", n=6)
    lessenaar(idx); bots(a, b, -1.34, .02)
def bij(x, y, rot): return In(Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.radians(rot), 4, "Z"))
PANEEL = {}
def paneel(nr, x, y, rot, lak):
    PANEEL[nr] = dict(x=x, y=y, rot=rot)
    with bij(x, y, rot):
        kast(lak, nr); f = FY; b, z0, z1 = PLAAT
        for x0, x1, a0, a1 in ((-b-.05, b+.05, z1, z1+.045), (-b-.05, b+.05, z0-.045, z0), (-b-.05, -b, z0, z1), (b, b+.05, z0, z1)): box(x0, x1, f-.05, f, a0, a1, RAND[nr], .01)
        # gebogen wangen met chromen rand, lichtlijst onder de kap en koelsleuven
        for q in (-1, 1):
            w = [(-1.42, .80), (-1.42, .93), (-.80, 1.24), (-.74, TOP+.02), (.02, TOP+.02), (.02, 0), (-1.24, 0), (-1.24, .72)]
            x0, x1 = sorted((q*(HW-.006), q*(HW+.05))); n = len(w)
            mesh([(x, a, c) for x in (x0, x1) for a, c in w], [tuple(range(n))[::-1], tuple(range(n, 2*n))]+[(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)], WANG[nr], bev=.008, dicht=True)
            for (a, c), (d, e) in zip(w[:4], w[1:4]):
                l = math.hypot(d-a, e-c)
                with In(Matrix.Translation((q*(HW+.022), (a+d)/2, (c+e)/2)) @ Matrix.Rotation(math.atan2(e-c, d-a), 4, "X")): cyl((0, 0, 0), .017, l, RAND[nr], "Y", 8)
        box(-HW+.04, HW-.04, f-.13, f, TOP-.005, TOP+.075, "donker", .012); box(-HW+.12, HW-.12, f-.115, f-.075, TOP-.018, TOP-.004, "lampD", klein=True)
        for q in range(9): box(-.9+q*.22, -.76+q*.22, -1.186, -1.175, .3, .34, "bakeliet", klein=True); box(-.9+q*.22, -.76+q*.22, -1.186, -1.175, .4, .44, "bakeliet", klein=True)
        opbouw(nr)
        # verlicht bord boven op de kast
        for q in (-1, 1): box(q*.5-.025, q*.5+.025, -.42, -.38, TOP+.07, TOP+.24, "staal")
        box(-.76, .76, -.46, -.34, TOP+.22, TOP+.68, "donker", .01)
def opbouw(nr):
    """Eigen silhouet per console. De brand zit bij oneven panelen links, dus de opbouw staat aan de andere kant."""
    s = 1 if nr % 2 else -1; z = TOP+.07; x = s*1.02
    if nr == 1:     # alarmcentrale: twee hoorns en een bel
        for q, h in ((0, .28), (.0, .62)):
            cyl((x, -.3, z+h/2), .02, h, "chroom", "Z", 8); draai([(.05, .10), (.06, 0), (.10, -.10), (.19, -.20), (.21, -.205)], (x, -.3, z+h), "Y", "rood", 20)
        cyl((-x*.62, -.63, TOP+.035), .07, .05, "chroom", "Y", 20)
    elif nr == 2:   # radio-telex: schotel en antennes
        cyl((x, -.25, z+.2), .025, .4, "messing", "Z", 8); draai([(.02, .06), (.12, .04), (.22, -.03), (.27, -.10)], (x, -.32, z+.5), "Y", "plaat", 24); cyl((x, -.42, z+.5), .012, .22, "messing", "Y", 6); bol((x, -.53, z+.5), .025, "rood")
        for q in (.18, .26): cyl((x+s*q, -.2, z+.45), .007, .9, "chroom", "Z", 6)
    elif nr == 3:   # pompregeling: leidingen met afsluiters naar het plafond
        for q, m in ((-.14, "buisblauw"), (.14, "buisrood")):
            cyl((x+q, -.25, (z+H)/2), .075, H-z, m, "Z", 14); [cyl((x+q, -.25, z+w), .105, .05, "staal", "Z", 14) for w in (.06, .95)]
            ring((x+q, -.44, z+.48), .10, .014, "geel", N=20); cyl((x+q, -.38, z+.48), .02, .14, "staal")
    elif nr == 4:   # keuringslab: schermkast met koelribben
        box(x-.24, x+.24, -.42, -.05, z, z+.62, "wit", .03); [box(x-.2, x+.2, -.445, -.42, z+.08+q*.07, z+.11+q*.07, "staalblauw", klein=True) for q in range(6)]; lamp(x-.1, z+.55, .022, "lampC", y=-.42); lamp(x+.1, z+.55, .022, "lampA", y=-.42)
    elif nr == 5:   # ketelbediening: koperen ketel met manometer
        draai([(.05, 0), (.2, .05), (.2, .5), (.12, .62), (.04, .66)], (x, -.27, z), "Z", "koper", 24); [ring((x, -.27, z+w), .203, .014, "messing", "Z", N=28) for w in (.08, .28, .48)]; cyl((x, -.27, (z+.66+H)/2), .04, H-z-.66, "messing", "Z", 10); meter(x, z+.28, .11, 2, -.49)
    else:           # noodpaneel: gele kooi met sirenes
        for a in (-.22, .22):
            for b in (-.46, -.06): cyl((x+a, b, z+.32), .018, .64, "geel", "Z", 8)
        for w in (.02, .33, .64): [cyl((x, b, z+w), .016, .46, "geel", "X", 8) for b in (-.46, -.06)]
        cyl((x, -.26, z+.05), .13, .1, "donker", "Z", 16); draai([(.12, 0), (.12, .18), (.08, .27), (.01, .3)], (x, -.26, z+.1), "Z", "lampA", 18)
RAND = {1: "staal", 2: "messing", 3: "chroom", 4: "wit", 5: "messing", 6: "geel"}; WANG = {1: "donker", 2: "hout", 3: "buisblauw", 4: "staalblauw", 5: "koper", 6: "rood"}
def rek(k):
    """Smal instrumentenrek in de hoek tussen twee panelen."""
    box(-.38, .38, -.42, 0, 0, 2.3, "groen" if k % 2 else "beige", .015); quad(-.32, .32, 1.86, 2.22, -.424, "t_tegels")
    for q in (-1, 1): meter(q*.17, 1.66, .13, k+(q > 0)*3, -.42)
    for a in range(5):
        for b in range(3): lamp(-.26+a*.13, 1.24+b*.1, .024, y=-.42)

# ---------- ronde zaal: zeven vakken om de speler heen, zes panelen en een deur ----------
R, H, VAK = 4.25, 4.0, 2*pi/7
def richting(nr): return -pi + VAK*nr            # met de klok mee vanaf het noorden; vak 0 is de deur
hoeken = [((R+.14)/math.cos(VAK/2)*math.sin(-pi+VAK*(k+.5)), (R+.14)/math.cos(VAK/2)*math.cos(-pi+VAK*(k+.5))) for k in range(7)]
mesh([(x, y, 0) for x, y in hoeken][::-1], [tuple(range(7))], "vloer"); mesh([(x, y, H) for x, y in hoeken], [tuple(range(7))], "plafond")
for k in range(1, 7): a, b = hoeken[k-1], hoeken[k]; mesh([(*a, 0), (*b, 0), (*b, H), (*a, H)], [(0,1,2,3)], "muur")
for nr, lak in enumerate(("olijf", "noten", "staalblauw", "wit", "petrol", "antraciet"), 1):
    t = richting(nr); paneel(nr, R*math.sin(t), R*math.cos(t), -math.degrees(t), lak)
# leidingen en kabelgoten tussen de panelen
for k in range(7):
    t = -pi + VAK*(k+.5); x, y = math.sin(t), math.cos(t)
    for d, q, r, m in ((4.57, -.46, .08, "buisrood"), (4.57, .46, .08, "buisblauw")): cyl((x*d+y*q, y*d-x*q, H/2), r, H, m, "Z", 12, False)
    with bij(x*4.5, y*4.5, -math.degrees(t)): rek(k)
for k in range(7):   # ring van buizen onder het plafond
    a = Vector((*hoeken[k-1], 0))*.86; b = Vector((*hoeken[k], 0))*.86; m = (a+b)/2; g = math.atan2(b.y-a.y, b.x-a.x)
    with In(Matrix.Translation((m.x, m.y, 0)) @ Matrix.Rotation(g, 4, "Z")): cyl((0, 0, 3.72), .08, (b-a).length+.08, "buisrood", "X", 10, False); cyl((0, .2, 3.80), .06, (b-a).length, "buisblauw", "X", 10, False)
# vak 0: venster op de reactorhal (de hal zelf staat in src/kamer3d/reactor.ts) en een smalle deur
RAAM = (-1.75, .85, .95, 2.45)   # x0, x1, z0, z1 in het vak
with bij(0, -R-.14, 180):
    b = (R+.14)*math.tan(VAK/2); x0, x1, z0, z1 = RAAM
    for a, c, d, e in ((-b, x0, 0, H), (x1, b, 0, H), (x0, x1, 0, z0), (x0, x1, z1, H)): quad(a, c, d, e, 0, "muur")
    for a, c, d, e in ((x0-.14, x1+.14, z1, z1+.14), (x0-.14, x1+.14, z0-.14, z0), (x0-.14, x0, z0, z1), (x1, x1+.14, z0, z1), (-.49, -.41, z0, z1)): box(a, c, -.10, .16, d, e, "staal", .015)
    for q in range(12): cyl((x0-.07+(x1-x0+.14)*q/11, -.105, z1+.07), .022, .03, "chroom", n=6); cyl((x0-.07+(x1-x0+.14)*q/11, -.105, z0-.07), .022, .03, "chroom", n=6)
    quad(x0-.14, x1+.14, z0-.36, z0-.18, -.006, "t_hazard")
    # tafel onder het venster met matrixprinter en rode telefoon
    box(-1.7, .8, -.62, -.02, .60, .66, "staal", .012); [box(q-.03, q+.03, -.55, -.49, 0, .6, "staal") for q in (-1.6, -.45, .7)]
    box(-1.45, -.95, -.55, -.12, .665, .83, "beige", .02); mesh([(-1.38,-.58,.70),(-1.02,-.58,.70),(-1.02,-.34,.86),(-1.38,-.34,.86),(-1.02,-.17,1.02),(-1.38,-.17,1.02)], [(0,1,2,3),(3,2,4,5)], "t_paper", True, [(0,0),(1,0),(1,.5),(0,.5),(0,.5),(1,.5),(1,1),(0,1)])
    box(.2, .5, -.46, -.14, .665, .75, "rood", .02); box(.17, .53, -.32, -.22, .78, .85, "rood", .015)
    # deur
    box(1.13, 1.95, -.1, 0, 0, 2.3, "staal", .02); box(1.2, 1.88, -.15, -.1, .05, 2.22, "olijf", .012); ring((1.54, -.25, 1.1), .2, .026, "rood", N=20); cyl((1.54, -.18, 1.1), .045, .16, "staal"); cyl((1.54, -.16, 1.72), .14, .03, "chroom", n=16); cyl((1.54, -.17, 1.72), .10, .03, "glas", n=16)
    box(1.2, 1.88, -.06, 0, 2.38, 2.6, "t_hazard")
    # rand om de kernkaart
    ring((-.45, -.03, 3.2), .60, .05, "chroom", N=48, n=8); cyl((-.45, -.02, 3.2), .58, .04, "donker", n=48)
# verlichting als voorwerp
TL = [(1.6*math.sin(k*2*pi/3), 1.6*math.cos(k*2*pi/3)) for k in range(3)]
for k, (x, y) in enumerate(TL):
    with bij(x, y, -120*k+90): box(-.14, .14, -.8, .8, 3.78, 3.88, "staal", .008); [cyl((s*.07, 0, 3.75), .03, 1.5, "tl", "Y", 6) for s in (-1, 1)]; [box(-.01, .01, s*.4-.01, s*.4+.01, 3.88, H, "staal", klein=True) for s in (-1, 1)]
ZW = [(4.1*math.sin(-pi+VAK*(k+.5)), 4.1*math.cos(-pi+VAK*(k+.5))) for k in (0, 2, 4, 6)]
for x, y in ZW: cyl((x*.93, y*.93, 2.52), .12, .06, "bakeliet", "Z", 10); bol((x*.93, y*.93, 2.60), .11, "zwaai", 10); box(x*.93-.1, x*.93+.1, y*.93-.1, y*.93+.1, 2.3, 2.5, "bakeliet")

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
    m = Matrix.Rotation(math.radians(p["rot"]), 4, "Z"); d = m @ Vector((1.02*(-1)**nr, -.3, 0)); vuurplek[nr] = (p["x"]+d.x, p["y"]+d.y, TOP+.07)
LICHTEN = [[licht("AREA", (x, y, 3.7), 72, .4, (0, 0, math.radians(-120*k+90)), 1.5) for k, (x, y) in enumerate(TL)],
           [licht("POINT", (x*.86, y*.86, 2.75), 22, .1) for x, y in ZW],
           [licht("POINT", (x*.94, y*.94, z+.4), 22, .14) for x, y, z in vuurplek.values()]]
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
SCH = 6000.   # int16: tot 5,4 m van het midden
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
json.dump(dict(schaal=SCH, licht=schaal, delen=delen, panelen=PANEEL, vuur=vuurplek, tl=TL, zwaai=ZW, raam=RAAM, ruimte=[2.4, H], plaat=[2*PLAAT[0], PLAAT[1], PLAAT[2], -FY+.012]), open(f"{OUT}/kamer.json", "w"))
print("klaar", len(blob)//1024, "kB", len(delen), "delen")
