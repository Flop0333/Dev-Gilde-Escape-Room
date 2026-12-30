"""Tekent de wijzerplaten, schema's en tegels die room.py op de panelen plakt."""
import math, os, random, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
F = "/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf"
if not os.path.exists(F): F = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
font = lambda s: ImageFont.truetype(F, s) if os.path.exists(F) else ImageFont.load_default(s)
random.seed(77)

def text(d, xy, t, s, fill, anchor="mm"): d.text(xy, t, font=font(s), fill=fill, anchor=anchor)

def dial(name, label, unit, val, needle=True, lo=0, hi=100, red=.8, size=512, step=10, cream=(226, 218, 190)):
    im = Image.new("RGB", (size, size), cream); d = ImageDraw.Draw(im); c = size / 2
    a0, a1 = 225, -45
    pol = lambda r, a: (c + r * math.cos(math.radians(a)), c - r * math.sin(math.radians(a)))
    ang = lambda f: a0 + (a1 - a0) * f
    d.arc([c*.17, c*.17, 2*c-c*.17, 2*c-c*.17], -ang(red), -a1, fill=(168, 36, 24), width=int(size*.035))
    n = round((hi - lo) / step)
    for i in range(n * 5 + 1):
        f = i / (n * 5); big = i % 5 == 0
        d.line([pol(c*.83, ang(f)), pol(c*(.68 if big else .76), ang(f))], fill=(25, 25, 22), width=int(size*(.012 if big else .006)))
        if big: text(d, pol(c*.55, ang(f)), str(round(lo + step*i/5)), int(size*.066), (25, 25, 22))
    text(d, (c, c*1.42), label, int(size*.06), (25, 25, 22)); text(d, (c, c*1.6), unit, int(size*.055), (90, 40, 30))
    if needle:
        a = ang((val-lo)/(hi-lo)); q = a + 90
        d.polygon([pol(c*.76, a), (c+6*math.cos(math.radians(q)), c-6*math.sin(math.radians(q))), pol(-c*.18, a), (c-6*math.cos(math.radians(q)), c+6*math.sin(math.radians(q)))], fill=(20, 18, 16))
        d.ellipse([c-size*.045]*2 + [c+size*.045]*2, fill=(30, 28, 26))
    im.save(f"{OUT}/{name}.png")

for i in range(6):
    v = [22, 58, 91, 40, 73, 12][i]
    dial(f"dial{i}", ["DEBIET", "TEMP", "DRUK", "NIVEAU", "STROOM", "TOEREN"][i], ["m3/h", "°C", "bar", "cm", "A", "x100"][i], v, size=256)
dial("pressure", "", "", 0, needle=False, lo=30, hi=60, red=.67, step=5, size=1024)

def tiles(name, lit):
    W, H = 1000, 640; im = Image.new("RGB", (W, H), (12, 12, 10)); d = ImageDraw.Draw(im)
    words = ["DRUK HOOG", "POMP 1 UIT", "KOELING", "TURBINE", "KLEP OPEN", "NIVEAU LAAG", "BRAND", "SPANNING", "STAVEN", "GENERATOR", "STOOM", "FILTER", "VENTILATIE", "ACCU", "SENSOR", "TOEVOER", "AFVOER", "DEUR 4", "LEK", "RESERVE"]
    for i, w in enumerate(words):
        x, y = i % 5 * 200, i // 5 * 160
        col = random.choice([(255, 70, 30), (255, 70, 30), (255, 170, 50), (255, 225, 170)]) if lit and random.random() < .7 else (74, 68, 52)
        if not lit and i in (3, 9, 13): col = (150, 200, 120)
        d.rectangle([x+7, y+7, x+193, y+153], fill=col)
        for k, l in enumerate(w.split()): text(d, (x+100, y+80+(k-(len(w.split())-1)/2)*36), l, 27, (20, 14, 8))
    im.filter(ImageFilter.GaussianBlur(.8)).save(f"{OUT}/{name}.png")
tiles("tiles_crisis", True); tiles("tiles_calm", False)

def pumps():
    W, H = 1000, 720; im = Image.new("RGB", (W, H), (176, 176, 150)); d = ImageDraw.Draw(im)
    k = (28, 32, 28)
    for y, c, n in [(190, (38, 92, 120), "1"), (500, (150, 60, 34), "2")]:
        d.line([(40, y), (660, y), (660, 345), (960, 345)], fill=c, width=20, joint="curve")
        d.ellipse([180, y-85, 350, y+85], fill=(208, 204, 178), outline=k, width=9)
        d.polygon([(225, y-50), (225, y+50), (330, y)], fill=c, outline=k)
        text(d, (265, y+112), "POMP-" + n, 40, k)
        d.polygon([(450, y-42), (450, y+42), (540, y-42), (540, y+42)], fill=(208, 204, 178), outline=k, width=6)
    d.rectangle([760, 240, 930, 450], fill=(208, 204, 178), outline=k, width=9); text(d, (845, 345), "C-03", 44, k)
    im.save(f"{OUT}/pumps.png")
pumps()

def mimic(name, crisis):
    W, H = 3200, 560; im = Image.new("RGB", (W, H), (120, 126, 104)); d = ImageDraw.Draw(im); k = (24, 28, 24)
    for x in range(0, W, 200): d.line([(x, 0), (x, H)], fill=(96, 102, 84), width=3)
    for y in range(0, H, 187): d.line([(0, y), (W, y)], fill=(96, 102, 84), width=3)
    # reactorkern: raster van kanalen in een cirkel
    for cx in (1600,):
        d.ellipse([cx-262, 18, cx+262, 542], fill=(30, 32, 28), outline=(190, 186, 160), width=8)
        for i in range(-11, 12):
            for j in range(-11, 12):
                if i*i + j*j < 125:
                    r = random.random()
                    col = ((235, 60, 30) if r < .34 else (240, 160, 40) if r < .5 else (96, 92, 66)) if crisis else ((240, 200, 90) if r < .1 else (110, 170, 110) if r < .4 else (104, 104, 82))
                    d.rectangle([cx+i*21-8, 280+j*21-8, cx+i*21+8, 280+j*21+8], fill=col)
    lamp = lambda x, y: d.ellipse([x-13, y-13, x+13, y+13], fill=random.choice([(240, 60, 30), (240, 60, 30), (240, 170, 50)]) if crisis and random.random() < .7 else ((120, 200, 120) if not crisis and random.random() < .7 else (70, 66, 50)), outline=k, width=4)
    for s in (-1, 1):
        X = lambda v: 1600 + s*v
        for y, c in [(120, (150, 60, 34)), (250, (196, 160, 60)), (400, (38, 92, 120)), (480, (38, 92, 120))]:
            d.line([(X(262), 280 + (y-280)*.55), (X(420), y), (X(1500), y)], fill=c, width=13)
        for v, t in [(560, "STOOMVAT"), (1010, "TURBINE"), (1370, "GENERATOR")]:
            x = X(v)
            if t == "TURBINE": d.polygon([(x-90, 150), (x-90, 320), (x+90, 380), (x+90, 90)], fill=(196, 192, 164), outline=k, width=7)
            elif t == "GENERATOR": d.ellipse([x-80, 155, x+80, 315], fill=(196, 192, 164), outline=k, width=7); text(d, (x, 235), "G", 90, k)
            else: d.rounded_rectangle([x-70, 70, x+70, 340], 60, fill=(196, 192, 164), outline=k, width=7)
            text(d, (x, 440), t, 32, (235, 230, 205))
        for v in (420, 700, 790, 880, 1150, 1240, 1480):
            for y in (120, 250, 400, 480): lamp(X(v), y)
    im.save(f"{OUT}/{name}.png")
mimic("mimic_crisis", True); mimic("mimic_calm", False)

def reel():
    S = 512; im = Image.new("RGB", (S, S), (56, 40, 30)); d = ImageDraw.Draw(im); c = S/2
    for r in range(130, 250, 5): d.ellipse([c-r, c-r, c+r, c+r], outline=(66+r % 3*4, 48, 36))
    d.ellipse([c-130]*2+[c+130]*2, fill=(196, 194, 180))
    for a in range(0, 360, 120):
        x, y = c+80*math.cos(math.radians(a)), c+80*math.sin(math.radians(a)); d.ellipse([x-32, y-32, x+32, y+32], fill=(40, 38, 34))
    d.ellipse([c-32]*2+[c+32]*2, fill=(120, 30, 22)); im.save(f"{OUT}/reel.png")
reel()

def hazard():
    im = Image.new("RGB", (1000, 100), (206, 158, 40)); d = ImageDraw.Draw(im)
    for x in range(-100, 1100, 100): d.polygon([(x, 100), (x+50, 100), (x+150, 0), (x+100, 0)], fill=(24, 22, 18))
    im.save(f"{OUT}/hazard.png")
hazard()

def paper():
    im = Image.new("RGB", (500, 900), (222, 216, 192)); d = ImageDraw.Draw(im)
    for y in range(0, 900, 60): d.rectangle([0, y, 500, y+30], fill=(204, 212, 186))
    for y in range(20, 890, 15):
        x = 50
        while x < 300 + random.random()*160:
            w = random.randint(8, 50); d.rectangle([x, y, x+w, y+6], fill=(70, 66, 80)); x += w + 9
    for y in range(8, 900, 22):
        for x in (12, 488): d.ellipse([x-5, y-5, x+5, y+5], fill=(40, 40, 36))
    im.save(f"{OUT}/paper.png")
paper()
