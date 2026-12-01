"""GABLE lots: a half-timbered house with its gable to the street, a bay window, the picture framed upstairs.
Used for Paper Lantern Books (variant 'books') and Oak and Iron (variant 'oak')."""
import math
from mathutils import Matrix
from wcb import *


def gable(cfg):
    W, DOORX, COL, NAME, V = cfg['w'], cfg['doorX'], cfg['color'], cfg['name'], cfg['variant']
    books = V == 'books'
    X0, X1 = -W / 2 - DOORX, W / 2 - DOORX; CX = (X0 + X1) / 2
    GH, FH = 3.3, 3.0; Y1 = GH + .8; Y2 = Y1 + FH; RH = W * .43; APEX = Y2 + RH
    BX, SX, JZ = X1 - 2.0, X0 + 1.05, .08               # bay centre, side window centre, how far the upper floor steps out
    WXO = W / 2 - 1.2                                    # upstairs windows, either side of the middle

    wallC = '#efe2c8' if books else '#e8dcc6'
    wall, paint, paintD = C(wallC, .9), C(COL, .45), C(shade(COL, -.14), .45)
    timber = C(shade(COL, -.52) if books else '#3d2b1f', .7); signC = C(shade(COL, -.36), .5)
    cream, stone, dark, wood, woodD, lead = C('#efe6d2', .55), C('#b9b0a2', .85), C('#1d2126', .4), C('#b98a5c', .6), C('#7c5636', .65), C('#4d5258', .5)
    ground = wall if books else tiled('stoneT', 'stonewall', tint='#e9dccb', rough=.9)
    plain('wallS', wallC, .9); tile = tiled('tile', 'rooftile', tint='#c8b8ae' if books else '#b89a8a', rough=.85, baked=False)
    pic = picture('picture', cfg['image'])
    F, X, G, SH, DR = Builder('Facade'), Builder('Extras'), Builder('Glass'), Builder('Shell'), Builder('Door')

    # shell: side walls, back wall with its gable, the tiled roof, a lid over the room
    for sx in (X0 + .08, X1 - .08): box(SH, 'wallS', .16, Y2, D - T, sx, 0, -(T + D) / 2)
    box(SH, 'wallS', W, Y2, .16, CX, 0, -D + .08); prism(SH, 'wallS', [(X0, Y2), (X1, Y2), (CX, APEX)], -D, -D + .16, smooth=False)
    box(SH, 'roof', W - .32, .1, D - T - .2, CX, 3.3, -(T + D) / 2)
    a = math.atan2(RH, W / 2); ca, sa = math.cos(a), math.sin(a); OV, TH = .3, .14
    EL, ER, R = (X0 - OV * ca, Y2 - OV * sa), (X1 + OV * ca, Y2 - OV * sa), (CX, APEX)
    nL, nR = (-sa, ca), (sa, ca); up = lambda p, n, k: (p[0] + n[0] * k, p[1] + n[1] * k)
    prism(SH, tile, [EL, R, up(R, nL, TH), up(EL, nL, TH)], -D - .1, .5, tile=2.4, smooth=False)
    prism(SH, tile, [R, ER, up(ER, nR, TH), up(R, nR, TH)], -D - .1, .5, tile=2.4, smooth=False)
    box(SH, 'roof', .18, .1, D + .62, CX, APEX + .1, -D / 2 + .2)

    # ground floor wall with its three openings, a stone plinth that leaves the doorway clear
    storey(F, ground, X0, X1, 0, GH, [(SX, .9, 1.0, 1.5), (0, 1.3, 0, 2.75), (BX, 2.5, .6, 2.1)], tile=2.0)
    for xa, xb in ((X0, -.65), (.65, X1)): box(F, stone, xb - xa, .5, .06, (xa + xb) / 2, 0, .03, bevel=.015)
    for px in (X0 + .11, X1 - .11): box(F, timber, .22, GH, .1, px, 0, .05, bevel=.012)

    # doorway: step, timber frame, a small lead canopy on curved brackets, a fanlight
    box(F, stone, 1.64, .07, .62, 0, 0, .06, bevel=.02)
    for sx in (-1, 1): box(F, timber, .14, 2.75, .08, sx * .72, 0, .04, bevel=.012)
    box(F, timber, 1.72, .16, .12, 0, 2.75, .06, bevel=.02)
    box(F, timber, 1.3, .1, .12, 0, 2.27, -.26, bevel=.012); panel(X, 'lit', 1.2, .37, 0, 2.37, -.27, uv=(.2, .4, .8, .65))
    for k in (-1, 0, 1): box(F, timber, .025, .37, .05, k * .3, 2.37, -.255)
    for sx in (-1, 1):
        prism(F, timber, arc(.52, 2.42, .52, math.pi, math.pi / 2, 8) + arc(.52, 2.42, .43, math.pi / 2, math.pi, 8), sx * .82 - .04, sx * .82 + .04, plane='zy')
    box(F, timber, 1.9, .07, .58, 0, 2.94, .3, bevel=.012); box(F, lead, 1.98, .03, .64, 0, 3.01, .31, bevel=.01)
    wall_lantern(F, X, .85, 2.0, dark, z0=.02)

    # small window beside the door
    sash_window(F, X, SX, 1.0, .9, 1.5, paint, stone)
    if books: flower_box(F, SX, .63, 1.0, paintD)

    # the bay: a canted glazed box standing proud of the wall, with its own little lead roof
    plan = lambda g, zf=0: [(BX - 1.25 - g, 0), (BX + 1.25 + g, 0), (BX + 1.0 + g * .7, .5 + g + zf), (BX - 1.0 - g * .7, .5 + g + zf)]
    prism(F, paint, plan(.04), 0, .6, plane='xz', smooth=False); prism(F, cream, plan(.08), .6, .66, plane='xz', smooth=False)
    prism(F, paint, plan(.06), 2.7, 2.86, plane='xz', smooth=False); prism(F, lead, plan(.12), 2.86, 2.91, plane='xz', smooth=False)
    prism(F, lead, [(BX - 1.2, 0), (BX + 1.2, 0), (BX + .8, .36), (BX - .8, .36)], 2.91, 3.0, plane='xz', smooth=False)
    for i in (-1, 0, 1): box(F, paintD, .5, .32, .03, BX + i * .62, .14, .555, bevel=.01)
    for sx in (-1, 1):
        box(F, paint, .08, 2.04, .08, BX + sx * 1.0, .66, .47, bevel=.01); box(F, paint, .08, 2.04, .08, BX + sx * 1.24, .66, .03); box(F, paint, .05, 2.04, .06, BX + sx * .34, .66, .48)
        quad(G, 'glass', [(BX + sx * 1.24, .66, .04), (BX + sx * 1.0, .66, .47), (BX + sx * 1.0, 2.7, .47), (BX + sx * 1.24, 2.7, .04)])
    box(F, paint, 2.0, .05, .06, BX, 2.2, .48); panel(G, 'glass', 1.94, 2.04, BX, .66, .47)
    box(F, wood, 1.96, .04, .78, BX, .66, .08)
    if books:                                            # stacks of books, a row between bookends, a globe, a reading lamp
        spines = ['#b5433a', '#2f5d7c', '#d8a531', '#3f6b3a', '#7a4a8c', '#e6dccb', '#c9573b', '#2b3a4e']
        for s, (sx, n) in enumerate(((BX - .72, 5), (BX - .38, 3), (BX + .7, 4))):
            for i in range(n): box(F, C(spines[(s * 3 + i) % 8], .6), .24 - .02 * (i % 2), .05, .17, sx, .7 + i * .05, .16, rot=RY(.35 * ((i * 7 + s) % 3 - 1)))
        for i in range(9): box(F, C(spines[(i * 5 + 1) % 8], .6), .045, .22 + .03 * (i % 3), .16, BX - .1 + i * .05, .7, .2, rot=RY(.04 * (i % 2)))
        for bx in (BX - .15, BX + .35): box(F, 'brass', .02, .2, .12, bx, .7, .2)
        cyl(F, 'brass', .06, .04, .04, BX + .28, .7, -.1, seg=10); cyl(F, 'brass', .01, .01, .12, BX + .28, .74, -.1, seg=6); sph(F, C('#2f6f7c', .5), .1, BX + .28, .95, -.1)
        for i in range(4): sph(F, C('#7fae6a', .6), .035, BX + .28 + .07 * math.cos(i * 1.7), .95 + .05 * math.sin(i * 2.3), -.1 + .07 * math.sin(i * 1.7), scale=(1, 1, 1), seg=6, rings=4)
    else:                                                # a stool, a small chair, a side table with a turned bowl
        sx = BX - .62
        cyl(F, wood, .17, .17, .04, sx, 1.1, .1, seg=16)
        for k in range(3): tube(F, woodD, [(sx + .16 * math.cos(k * 2.09), .7, .1 + .16 * math.sin(k * 2.09)), (sx + .07 * math.cos(k * 2.09), 1.1, .1 + .07 * math.sin(k * 2.09))], .018, seg=6)
        cx = BX + .05
        box(F, wood, .36, .04, .34, cx, 1.05, .08, bevel=.01)
        for kx in (-1, 1):
            for kz in (-1, 1): box(F, woodD, .035, .35 if kz > 0 else .85, .035, cx + kx * .15, .7, .08 + kz * .14)
        for i in range(3): box(F, wood, .3, .05, .02, cx, 1.22 + i * .1, -.06)
        tx = BX + .68
        box(F, wood, .42, .04, .32, tx, 1.18, .1, bevel=.01)
        for kx in (-1, 1): box(F, woodD, .04, .48, .26, tx + kx * .16, .7, .1)
        cyl(F, C('#c7a06c', .5), .06, .13, .08, tx, 1.22, .1, seg=14)
    pendant(F, X, BX, 2.7, .22, .22)

    # the upper floor steps out on a carved beam; the name runs across it in raised letters
    box(F, wall, W, Y1 - GH, T + JZ, CX, GH, (JZ - T) / 2)
    box(F, timber, W, .24, .2, CX, GH - .02, .12, bevel=.02)
    for bx in (X0 + .22, -.98, .98, X1 - .22):
        prism(F, timber, [(0, GH - .34), (.07, GH - .34), (.12, GH - .22), (.2, GH - .1), (.2, GH - .02), (0, GH - .02)], bx - .06, bx + .06, plane='zy')
    SWd = W - .9
    box(F, signC, SWd, .5, .04, CX, GH + .26, JZ + .02, bevel=.012)
    for by in (GH + .28, GH + .715): box(F, 'brass', SWd - .08, .018, .018, CX, by, JZ + .045)
    text3d(F, 'brass' if books else cream, NAME if books else NAME.upper(), .3 if books else .27, CX, GH + .36, JZ + .05, depth=.04, max_w=SWd - .5, font='script' if books else 'caps', spacing=1.0 if books else 1.12)
    for k in (-1, 1): gooseneck(F, X, CX + k * W * .22, Y1 + .45, dark, zf=JZ)

    # first floor: two windows, the picture in a frame between them, the timber frame
    storey(F, wall, X0, X1, Y1, FH, [(CX - WXO, .95, .7, 1.6), (CX + WXO, .95, .7, 1.6)], z0=-T, z1=JZ)
    ZT = JZ + .03
    for px in (X0 + .1, X1 - .1): box(F, timber, .2, Y2 - GH - .22, .06, px, GH + .22, ZT, bevel=.01)
    box(F, timber, W, .14, .06, CX, Y1, ZT, bevel=.01); box(F, timber, W, .18, .08, CX, Y2 - .09, ZT + .01, bevel=.012)
    pw = min(2.5, W - 4.85); ph = pw * .75; py = Y1 + .62
    for c in (CX - WXO, CX + WXO):
        sash_window(F, X, c, Y1 + .7, .95, 1.6, cream, timber, shutters=paint if books else None, zf=JZ)
        flower_box(F, c, Y1 + .7 - .34, 1.05, paintD if books else timber, z=JZ + .17)
        if not books:
            for sx in (-1, 1): box(F, timber, .11, FH - .14, .06, c + sx * .56, Y1 + .14, ZT)
            box(F, timber, 1.0, .11, .06, c, Y1 + 2.34, ZT)
    for sx in (-1, 1): box(F, timber, .12, FH - .14, .06, CX + sx * (pw / 2 + .26), Y1 + .14, ZT)
    if not books:                                        # crossed braces under the picture
        for sgn in (-1, 1): box(F, timber, .09, .62, .05, CX, Y1 + .1, ZT, rot=RZ(sgn * .95))
    box(F, timber, pw + .22, ph + .22, .09, CX, py - .11, JZ + .045, bevel=.02); panel(X, pic, pw, ph, CX, py, JZ + .095)
    box(F, 'brass', .5, .07, .012, CX, py - .2, JZ + .09)
    for k in (-1, 1): gooseneck(F, X, CX + k * pw * .28, py + ph + .5, dark, zf=JZ)

    # the gable: plaster, a collar beam and posts, a round window, bargeboards and a finial
    prism(F, wall, [(X0, Y2), (X1, Y2), (CX, APEX)], -T, JZ, smooth=False)
    yb = Y2 + RH * .44; hw = W / 2 * (1 - .44)
    box(F, timber, 2 * hw - .12, .15, .06, CX, yb, ZT, bevel=.01); box(F, timber, .16, RH * .56 - .25, .06, CX, yb, ZT)
    for sx in (-1, 1):
        box(F, timber, .13, RH * .44 - .1, .06, CX + sx * 1.35, Y2 + .09, ZT)
        box(F, timber, .1, 1.05, .05, CX + sx * (hw * .45), yb + .1, ZT, rot=RZ(sx * .7))
        if not books: box(F, timber, .1, 1.5, .05, CX + sx * 2.25, Y2 + .05, ZT, rot=RZ(-sx * .75))
    yc = Y2 + RH * .2
    shape_panel(X, 'lit', arc(CX, yc, .4, 0, 2 * math.pi, 24)[:-1], JZ + .012); torus(F, cream, .42, .05, CX, yc, JZ + .03, seg=28)
    box(F, cream, .04, .8, .03, CX, yc - .4, JZ + .03); box(F, cream, .8, .04, .03, CX, yc - .02, JZ + .03)
    prism(F, paint, [up(EL, nL, TH), up(EL, nL, -.24), up(R, nL, -.24), up(R, nL, TH)], .5, .56, smooth=False)
    prism(F, paint, [up(R, nR, TH), up(R, nR, -.24), up(ER, nR, -.24), up(ER, nR, TH)], .5, .56, smooth=False)
    box(F, paint, .12, .75, .12, CX, APEX - .32, .56, bevel=.02); sph(F, 'brass', .08, CX, APEX + .5, .56)
    chx = CX + W * .26
    box(F, wall, .7, 2.2, .6, chx, Y2 + RH * .2, -D * .5); box(F, stone, .82, .09, .72, chx, Y2 + RH * .2 + 2.2, -D * .5, bevel=.02)
    cyl(F, C('#a8563a', .85), .11, .09, .36, chx, Y2 + RH * .2 + 2.29, -D * .5, seg=10)

    # a hanging sign on an iron bracket, seen from both ways along the street
    hx, hy, hz = X0 + .25, GH + 1.75, .72
    box(F, dark, .04, .04, 1.05, hx, hy + .58, hz - .2 + JZ); tube(F, dark, [(hx, hy + .05, JZ), (hx, hy + .3, JZ + .2), (hx, hy + .56, JZ + .5)], .014, seg=6)
    for dz in (-.2, .2): box(F, dark, .015, .16, .015, hx, hy + .42, hz + dz)
    cyl(F, dark, .45, .45, .035, hx, hy - .0175, hz, seg=28, rot=AXX); cyl(F, C(shade(COL, -.06), .5), .42, .42, .05, hx, hy - .025, hz, seg=28, rot=AXX)
    ini = ''.join(w[0] for w in NAME.split() if w[0].isupper())[:2]
    for sgn in (1, -1): text3d(F, 'brass', ini, .34, 0, -.17, .03, depth=.02, font='serif', xf=TR(hx, hy, hz) @ RY(sgn * math.pi / 2))

    for sx in (-1, 1): tub(F, sx * .98, .45, pot=shade(COL, -.25), kind='flowers' if books else 'cone')

    door_leaf(DR, 1.2, 2.2, shade(COL, -.22) if books else '#5a3b26', dirx=-1, style='plank', glass=(.72, 1.3, .5))
    finish(cfg['slug'], F, X, G, SH, DR, door_origin=(.6, 0, -.26))
