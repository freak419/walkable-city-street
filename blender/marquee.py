"""MARQUEE lot: a deco front with a lit canopy carrying the name, the picture as a framed screen above it,
neon on the fins and a neon cup on the roof. Used for Corner Cup. The street keeps its own double doors
(MODELS.md allows one `Door` object only), so this model has none."""
import math
from wcb import *


def marquee(cfg):
    W, COL, NAME = cfg['w'], cfg['color'], cfg['name']
    X0, X1 = -W / 2, W / 2
    GH, CH, UH = 3.3, .8, 4.4; Y1 = GH + CH; TOP = Y1 + UH; MW, OUT = W - .9, 1.75

    wallC = '#efe4cc'
    wall, black, accent, accentD = C(wallC, .9), C('#17181b', .25), C(COL, .45), C(shade(COL, -.14), .45)
    cream, stone, dark, wood, face = C('#f6ead8', .5), C('#b9b0a2', .85), C('#1d2126', .4), C('#b98a5c', .6), C('#f4e4c2', .6)
    ink = '#2a1c12' if luma(COL) > .3 else shade(COL, -.12)
    neon, neonW = glow('#ffb347', 5.0), glow('#fff1d6', 4.0)
    plain('wallS', wallC, .9); pic = picture('picture', cfg['image'], emit=.6)
    F, X, G, SH = Builder('Facade'), Builder('Extras'), Builder('Glass'), Builder('Shell')

    for sx in (X0 + .08, X1 - .08): box(SH, 'wallS', .16, TOP, D - T, sx, 0, -(T + D) / 2)
    box(SH, 'wallS', W, TOP, .16, 0, 0, -D + .08); box(SH, 'roof', W - .3, .08, D - T - .16, 0, TOP - .1, -(T + D) / 2); box(SH, 'roof', W - .32, .1, D - T - .2, 0, 3.3, -(T + D) / 2)

    # ground floor: glossy black, brass lines, the double doorway, a cafe window either side
    WC, WWd = 1.25 + (W - 2.5) / 4, 1.9
    storey(F, black, X0, X1, 0, GH, [(-WC, WWd, .75, 1.9), (0, 2.5, 0, 2.75), (WC, WWd, .75, 1.9)])
    box(F, accent, W, .1, .03, 0, 2.86, .015); box(F, 'brass', W, .03, .035, 0, 2.99, .0175)
    for xa, xb in ((X0, -1.3), (1.3, X1)): box(F, 'brass', xb - xa, .03, .035, (xa + xb) / 2, .5, .0175)
    box(F, stone, 2.84, .07, .62, 0, 0, .06, bevel=.02)
    for sx in (-1, 1): box(F, 'brass', .06, 2.78, .1, sx * 1.28, 0, .02)
    box(F, 'brass', 2.62, .06, .1, 0, 2.75, .02); box(F, 'brass', 2.5, .09, .12, 0, 2.32, -.26); panel(X, 'lit', 2.4, .34, 0, 2.41, -.27, uv=(.1, .4, .9, .62))
    for k in range(-2, 3): box(F, 'brass', .02, .34, .04, k * .48, 2.41, -.255)
    for sgn in (-1, 1):
        c = sgn * WC; ZW = -.12
        for sx in (-1, 1): box(F, 'brass', .05, 1.9, .1, c + sx * (WWd / 2 - .025), .75, ZW)
        for yy in (.75, 2.6): box(F, 'brass', WWd, .05, .1, c, yy, ZW)
        for sx in (-1, 1):                                                   # rounded top corners
            xe = c + sx * (WWd / 2 - .05); r = .3
            prism(F, black, [(xe, 2.6)] + (arc(xe - r, 2.6 - r, r, 0, math.pi / 2, 7)[::-1] if sx > 0 else arc(xe + r, 2.6 - r, r, math.pi / 2, math.pi, 7)), ZW - .03, ZW + .04)
        panel(G, 'glass', WWd - .1, 1.8, c, .8, ZW)
        ZD = -T - .28; box(F, wood, WWd - .1, .05, .55, c, .76, ZD)
        if sgn < 0:                                                          # a cake under a dome, cups and saucers
            cyl(F, cream, .05, .03, .16, c - .45, .81, ZD, seg=10); cyl(F, cream, .19, .19, .02, c - .45, .97, ZD, seg=20)
            cyl(F, C('#f1dcc0', .5), .13, .13, .1, c - .45, .99, ZD, seg=20); cyl(F, C('#7a4a2e', .5), .132, .132, .025, c - .45, 1.03, ZD, seg=20)
            for i in range(6): sph(F, C('#b8324a', .4), .022, c - .45 + .08 * math.cos(i * 1.05), 1.1, ZD + .08 * math.sin(i * 1.05), seg=6, rings=4)
            sph(G, 'glass', .18, c - .45, 1.02, ZD, scale=(1, 1.1, 1), seg=16, rings=10)
            for i, px in enumerate((c + .05, c + .35, c + .62)):
                cyl(F, cream, .075, .075, .012, px, .81, ZD + .05 * (i - 1), seg=14); cyl(F, C(COL, .4) if i == 1 else cream, .032, .046, .065, px, .822, ZD + .05 * (i - 1), seg=12)
                torus(F, C(COL, .4) if i == 1 else cream, .022, .006, px + .052, .855, ZD + .05 * (i - 1), seg=10, tube=4)
        else:                                                                # an espresso machine and jars of beans
            mx = c - .3
            box(F, 'steel', .62, .36, .36, mx, .81, ZD, bevel=.03); box(F, dark, .62, .05, .38, mx, .81, ZD + .01); box(F, 'steel', .5, .08, .3, mx, 1.17, ZD, bevel=.02)
            for hx in (-.16, .16): cyl(F, dark, .035, .03, .07, mx + hx, .92, ZD + .2, seg=10); cyl(F, 'brass', .012, .012, .12, mx + hx, .96, ZD + .26, seg=6, rot=AXZ)
            cyl(F, 'brass', .03, .03, .012, mx, 1.09, ZD + .185, seg=12, rot=AXZ)
            for i in range(3): cyl(F, cream, .03, .042, .06, mx - .16 + i * .16, 1.25, ZD, seg=10)
            for i, px in enumerate((c + .32, c + .54, c + .74)):
                cyl(G, 'glass', .075, .075, .22 + .04 * (i % 2), px, .81, ZD, seg=14); cyl(F, C(('#4a2c1a', '#6b4226', '#3a2416')[i], .6), .068, .068, .15 + .03 * (i % 2), px, .815, ZD, seg=14)
                cyl(F, 'brass', .08, .08, .025, px, 1.03 + .04 * (i % 2), ZD, seg=14)
        pendant(F, X, c, 2.6, .3, -.5)

    # the canopy: the name in raised letters on a lit face, rows of bulbs underneath and round the sign
    box(F, black, MW, CH, OUT, 0, GH, OUT / 2, bevel=.03)
    for yy in (GH + CH - .02, GH - .07): box(F, accent, MW + .08, .09, OUT + .08, 0, yy, OUT / 2, bevel=.02)
    box(F, face, MW - .3, CH - .2, .03, 0, GH + .1, OUT + .012, bevel=.01)
    text3d(F, C(ink, .4), NAME.upper(), .4, 0, GH + .2, OUT + .03, depth=.03, max_w=MW - 1.2, font='caps', spacing=1.16)
    for sgn in (-1, 1):
        box(F, face, .03, CH - .2, OUT - .3, sgn * (MW / 2 + .012), GH + .1, OUT / 2)
        text3d(F, C(ink, .4), 'OPEN', .34, 0, -.17, .03, depth=.02, font='caps', spacing=1.2, xf=TR(sgn * (MW / 2 + .012), GH + .4, OUT / 2) @ RY(sgn * math.pi / 2))
    n = round(MW / .42)
    for i in range(n + 1):
        x = -MW / 2 + .12 + i * (MW - .24) / n; sph(X, 'lamp', .05, x, GH - .09, OUT - .12, seg=6, rings=4)
        if i % 2 == 0:
            for z in (.5, 1.05): sph(X, 'lamp', .045, x, GH - .09, z, seg=6, rings=4)
    nb = round((MW - .3) / .3)
    for i in range(nb + 1):
        x = -(MW - .3) / 2 + i * (MW - .3) / nb
        for yy in (GH + .06, GH + CH - .14): sph(X, 'lamp', .028, x, yy, OUT + .03, seg=6, rings=4)

    # upper front: the screen with a border of bulbs, fluted fins with neon either side
    box(F, wall, W, CH + UH, T, 0, GH, -T / 2); box(F, accent, W, .12, .05, 0, Y1 + .02, .025)
    pw = min(3.8, W - 4.2); ph = pw * .75; py = Y1 + .7
    box(F, black, pw + .5, ph + .5, .1, 0, py - .25, .05, bevel=.03); panel(X, pic, pw, ph, 0, py, .105)
    for i in range(14):
        bx = -pw / 2 - .13 + i / 13 * (pw + .26)
        for yy in (py - .13, py + ph + .13): sph(X, 'lamp', .04, bx, yy, .11, seg=6, rings=4)
    for i in range(1, 9):
        yy = py - .13 + i * (ph + .26) / 9
        for k in (-1, 1): sph(X, 'lamp', .04, k * (pw / 2 + .13), yy, .11, seg=6, rings=4)
    for k in (-1, 1):
        for i in range(3):
            fx = k * (pw / 2 + .75 + i * .3); fh = UH - .5 - i * .35; mid = i == 1
            box(F, accent if mid else accentD, .2, fh, .22 if mid else .14, fx, Y1 + .2, .11 if mid else .07, bevel=.04)
            box(F, accent if mid else accentD, .26, .08, .26 if mid else .18, fx, Y1 + .2 + fh, .12 if mid else .08, bevel=.02)
            tube(X, neon, [(fx, Y1 + .45, (.23 if mid else .15)), (fx, Y1 + fh, (.23 if mid else .15))], .018, seg=6)

    # stepped crown with a line of neon on each step
    for i, (sw, sh, y) in enumerate(((1.0, .5, 0), (.62, .6, .5), (.3, .55, 1.1))):
        box(F, wall, W * sw, sh, .5, 0, TOP + y, -.25); box(F, accent, W * sw + .06, .08, .56, 0, TOP + y + sh, -.25, bevel=.02)
        tube(X, neon, [(-W * sw / 2 + .15, TOP + y + sh - .14, .02), (W * sw / 2 - .15, TOP + y + sh - .14, .02)], .018, seg=6)
    box(F, stone, W, .07, .2, 0, TOP - .04, .05, bevel=.02)

    # a neon coffee cup on the roof
    CY = TOP + 1.73; ZN = -.2
    for sx in (-.55, .55): box(F, dark, .04, 1.25, .04, sx, CY, ZN - .04)
    for yy in (CY + .1, CY + 1.2): box(F, dark, 1.14, .03, .03, 0, yy, ZN - .04)
    cup = [(-.36, CY + .78), (-.33, CY + .5), (-.24, CY + .33), (-.1, CY + .25), (.1, CY + .25), (.24, CY + .33), (.33, CY + .5), (.36, CY + .78)]
    tube(X, neon, [(x, y, ZN) for x, y in cup] + [(-.36, CY + .78, ZN)], .022, seg=6)
    tube(X, neon, [(x, y, ZN) for x, y in arc(.4, CY + .56, .14, math.pi * .62, -math.pi * .62, 10)], .02, seg=6)
    tube(X, neon, [(-.46, CY + .18, ZN), (.46, CY + .18, ZN)], .022, seg=6)
    for sx in (-.15, 0, .15):
        tube(X, neonW, [(sx + .04 * math.sin(t * 5.2), CY + .86 + t * .32, ZN) for t in [k / 8 for k in range(9)]], .014, seg=5)

    for k in (-1, 1): tub(F, k * (MW / 2 - .1), 1.2, pot='#17181b', kind='ball')
    finish(cfg['slug'], F, X, G, SH)
