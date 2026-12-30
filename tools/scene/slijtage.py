"""Maakt de versleten oppervlakken van de inklokpagina: roestig staal en tien gebruikte prikkaarten.
Gebruik: python tools/scene/slijtage.py   (nodig: numpy, pillow)"""
import numpy as np
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
UIT = Path(__file__).resolve().parents[2] / "src/assets/start"; UIT.mkdir(parents=True, exist_ok=True)
R = np.random.default_rng(1977)

def ruis(h, b, cel, oct=5, rek=(1, 1)):
    """Fractale ruis tussen 0 en 1; `cel` is de grootte van de grofste vlek in pixels."""
    uit = np.zeros((h, b)); s = 0; a = 1
    for _ in range(oct):
        ny, nx = max(2, int(h / cel / rek[0]) + 2), max(2, int(b / cel / rek[1]) + 2)
        im = Image.fromarray(R.random((ny, nx)).astype("f4")).resize((b, h), Image.BICUBIC); uit += a * np.asarray(im); s += a; a *= .55; cel = max(1.5, cel / 2)
    uit /= s; lo, hi = np.percentile(uit, [1, 99]); return np.clip((uit - lo) / (hi - lo), 0, 1)
glad = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, k: a * (1 - k[..., None]) + np.asarray(b, float) * k[..., None]
def rand(h, b): y, x = np.mgrid[0:h, 0:b]; return np.minimum(np.minimum(x, b - 1 - x), np.minimum(y, h - 1 - y)).astype(float)

def staal(naam, h, b, verf, mate, plekken=()):
    """Geverfd staal waarvan de verf afbladdert; roest zit vooral langs de randen en loopt in strepen omlaag."""
    r = rand(h, b); n = ruis(h, b, 170); f = ruis(h, b, 26, 4); fijn = ruis(h, b, 5, 3); y, x = np.mgrid[0:h, 0:b]
    kaal = n * .55 + f * .32 + np.exp(-r / 26) * .42 + mate
    for px, py, st in plekken: kaal += np.exp(-(((x - px * b) / (.11 * b)) ** 2 + ((y - py * h) / (.07 * h)) ** 2)) * st
    roest = glad(kaal, .70, .735); rand_verf = glad(kaal, .655, .70) * (1 - roest)
    # strepen: roest van boven loopt mee naar beneden en dooft uit
    loop = np.zeros(b); druip = np.zeros((h, b)); kol = ruis(1, b, 9, 2)[0]
    for i in range(h): loop = np.maximum(loop * .991, roest[i] * kol); druip[i] = loop
    druip = np.asarray(Image.fromarray((druip * 255).astype("u1")).filter(ImageFilter.GaussianBlur(1.6))) / 255. * (1 - roest)
    c = np.ones((h, b, 3)) * verf; c *= (.80 + .30 * ruis(h, b, 240, 4) + .07 * (fijn - .5))[..., None]
    c = mix(c, [92, 47, 22], glad(druip, .28, .95) * .62); c = mix(c, [214, 190, 160], rand_verf * .42)
    d = np.stack([88 + 92 * f, 42 + 50 * f, 20 + 18 * f], -1) * (.55 + .75 * fijn)[..., None]; d = mix(d, [38, 24, 18], glad(ruis(h, b, 40, 4), .62, .8) * .8)
    c = c * (1 - roest[..., None]) + d * roest[..., None]
    gy = np.gradient(np.asarray(Image.fromarray((roest * 255).astype("u1")).filter(ImageFilter.GaussianBlur(1)), float))[0]; c += np.clip(gy, -60, 60)[..., None] * -.55   # dikte van de verflaag
    im = Image.fromarray(np.clip(c, 0, 255).astype("u1")); g = ImageDraw.Draw(im, "RGBA")
    for _ in range(int(h * b / 26000)): X, Y, L, A = R.random() * b, R.random() * h, 20 + R.random() * 90, R.random() * 6.3; g.line([X, Y, X + np.cos(A) * L, Y + np.sin(A) * L * .5], fill=(235, 215, 195, 46), width=1)
    im.save(UIT / f"{naam}.webp", quality=76, method=6)

def kaarten(b=280, h=380):
    """Atlas van vijf bij twee kaarten. Kleur is bedoeld om over de kaart heen te vermenigvuldigen, doorzichtig is afgesleten."""
    blad = Image.new("RGBA", (b * 5, h * 2))
    for i in range(10):
        r = rand(h, b); y, x = np.mgrid[0:h, 0:b]; c = np.ones((h, b, 3)) * [250, 240, 214]
        c = mix(c, [196, 150, 88], glad(ruis(h, b, 150), .42, 1.) * .55); c = mix(c, [140, 92, 44], np.exp(-r / 13) * (.35 + .55 * ruis(h, b, 40, 3))); c *= (.94 + .09 * ruis(h, b, 3, 2))[..., None]
        for _ in range(26): px, py, s = R.random() * b, R.random() * h, .8 + R.random() ** 3 * 4.5; c = mix(c, [150, 96, 46], np.exp(-((x - px) ** 2 + (y - py) ** 2) / (2 * s * s)) * (.25 + R.random() * .4))
        for _ in range(3): px, py, s = R.random() * b, h * (.45 + R.random() * .5), 14 + R.random() * 20; c = mix(c, [120, 100, 80], np.exp(-(((x - px) ** 2 + ((y - py) * .7) ** 2) / (2 * s * s))) * .28 * (.4 + .6 * (np.sin(np.hypot(x - px, y - py) * 1.5) > 0)))   # vingerafdruk
        for _ in range(1 + i % 3):   # vouwen
            a = R.choice([0, np.pi / 2]) + R.normal() * .22 + (.7 if R.random() < .35 else 0); d = (x - b * (.2 + .6 * R.random())) * np.sin(a) + (y - h * (.25 + .6 * R.random())) * np.cos(a) + (ruis(h, b, 60, 3) - .5) * 5; c = mix(c, [118, 84, 48], np.exp(-(d / 1.1) ** 2) * .62); c = mix(c, [255, 252, 238], np.exp(-((d - 2.6) / 1.5) ** 2) * .8); c = mix(c, [170, 128, 78], np.exp(-np.abs(d) / 16) * .16)
        if i in (1, 5, 8):   # koffiekring
            px, py, s = b * (.25 + .6 * R.random()), h * (.55 + .4 * R.random()), 52; q = np.hypot(x - px, y - py) + (ruis(h, b, 50, 3) - .5) * 6; c = mix(c, [112, 62, 24], (np.exp(-((q - s) / 2.4) ** 2) * .75 + np.exp(-((q - s + 6) / 7) ** 2) * .22) * (.35 + .65 * ruis(h, b, 60, 3))); c = mix(c, [150, 100, 50], (q < s) * .12)
        if i in (3, 9): px = b * (.7 if i == 3 else .2); c = mix(c, [58, 50, 44], np.exp(-(((x - px) / 26) ** 2 + ((y - h * .8) / 60) ** 2)) * .5 * ruis(h, b, 22, 4))   # veeg smeer
        a = glad(r + (ruis(h, b, 26, 5) - .5) * 9, 1.2, 2.6)
        for hx, hy, s in [(0, 0, 9), (b, 0, 20 + 14 * R.random()), (0, h, 8), (b, h, 8)]: a *= glad(np.abs(x - hx) + np.abs(y - hy) + (ruis(h, b, 16, 3) - .5) * 12, s, s + 2)   # afgebroken hoeken
        if i in (2, 6): px = b * (.35 + .4 * R.random()); a *= glad(np.abs(x - px) * 2.4 + (y - (h - 0)) * -1 - 0 + (ruis(h, b, 12, 3) - .5) * 9, 24, 26)   # scheur onderin
        if i in (4, 7): px = b * .84; py = h * .36; a *= glad(np.hypot((x - b) * 1., (y - py) * 1.5) + (ruis(h, b, 12, 3) - .5) * 9, 22, 24)   # hap uit de zijkant
        blad.paste(Image.fromarray(np.dstack([np.clip(c, 0, 255), a * 255]).astype("u1"), "RGBA"), (i % 5 * b, i // 5 * h))
    blad.save(UIT / "kaarten.webp", quality=74, alpha_quality=80, method=6)

staal("roest", 1000, 640, [148, 46, 34], -.015, [(.1, .04, .3), (.92, .5, .28), (.15, .93, .34), (.8, .97, .3), (.55, .60, .16)])
staal("rek", 620, 1000, [74, 90, 85], -.05, [(.03, .96, .3), (.97, .05, .3), (.7, .99, .25)])
kaarten()
# afgesleten verf voor de titel: alleen doorzichtigheid
n = ruis(260, 1100, 34, 5); f = ruis(260, 1100, 7, 3); Image.fromarray(np.dstack([np.zeros((260, 1100, 3)), 255 * (1 - glad(n * .7 + f * .4, .70, .80) * .85)]).astype("u1"), "RGBA").save(UIT / "verf.webp", quality=60, alpha_quality=70, method=6)
