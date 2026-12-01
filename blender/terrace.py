"""TERRACE lots: brick over a painted timber shopfront, door at one end, the shop window beside it.
Used for Sunrise Bakery (one floor up) and Field Studio (two floors up)."""
import math
from mathutils import Matrix
from wcb import *

BR = 2.2                   # brick texture repeat, metres


def terrace(cfg):
    W, DOORX, COL, NAME, floors = cfg['w'], cfg['doorX'], cfg['color'], cfg['name'], cfg.get('floors', 1)
    X0, X1 = -W / 2 - DOORX, W / 2 - DOORX; CX = (X0 + X1) / 2
    GH, FA = 3.2, .9; Y1 = GH + FA + .15
    YA = 7.05                                          # top of the arched floor
    YT = YA + (3.05 if floors == 2 else 0)             # top of the brick
    YP = YT + .45
    WL, WR = 1.0, X1 - .55; WW, WX = WR - WL, (WL + WR) / 2

    paint, paintD, signC = C(COL, .42), C(shade(COL, -.14), .42), C(shade(COL, -.34), .5)
    cream, stone, dark, wood, woodD = C('#efe6d2', .55), C('#e4dccd', .85), C('#1d2126', .4), C('#b98a5c', .6), C('#7c5636', .65)
    brick = tiled('brick', 'brick', 'brick_nor', tint=cfg.get('brick', '#f0d9c8'), rough=.92)
    brickS = tiled('brickS', 'brick', 'brick_nor', tint=cfg.get('brick', '#f0d9c8'), rough=.92, baked=False)
    pic = picture('picture', cfg['image']); cloth = stripes('awning', COL)
    F, X, G, SH, DR = Builder('Facade'), Builder('Extras'), Builder('Glass'), Builder('Shell'), Builder('Door')

    # shell: side walls, back wall, roof, a lid over the room so no light leaks in from above
    for sx in (X0 + .08, X1 - .08): box(SH, brickS, .16, YT + .25, D - T, sx, 0, -(T + D) / 2, tile=BR)
    box(SH, brickS, W, YT + .25, .16, CX, 0, -D + .08, tile=BR)
    box(SH, 'roof', W - .3, .08, D - T - .16, CX, YT + .15, -(T + D) / 2); box(SH, 'roof', W - .32, .1, D - T - .2, CX, 3.3, -(T + D) / 2)

    # shopfront: three pilasters, the stall riser, the header
    for px, pw in ((X0 + (-.65 - X0) / 2, -.65 - X0), (.825, .35), (WR + (X1 - WR) / 2, X1 - WR)):
        box(F, paint, pw, GH, T, px, 0, -T / 2); fw = pw - .13
        box(F, paintD, fw + .08, .3, .15, px, 0, .075, bevel=.02); box(F, paintD, fw, GH - .3, .09, px, .3, .045, bevel=.012)
        if fw > .3:
            box(F, paint, fw - .16, 1.75, .03, px, .62, .1, bevel=.012); box(F, paintD, fw - .24, 1.63, .02, px, .68, .118, bevel=.008)
        box(F, paintD, fw + .06, .1, .13, px, GH - .34, .065, bevel=.015)
    box(F, paint, WW, .55, T, WX, 0, -T / 2); box(F, paintD, WW, .16, .06, WX, 0, .03, bevel=.012)
    for i in range(3):
        px = WL + WW * (i + .5) / 3
        box(F, paintD, WW / 3 - .26, .3, .035, px, .2, .0175, bevel=.012); box(F, paint, WW / 3 - .44, .16, .02, px, .27, .04, bevel=.008)
    box(F, paint, W, GH - 2.9, T, CX, 2.9, -T / 2)

    # shop window joinery: sill, mullions, transom, arched bay heads, small top lights
    box(F, cream, WW + .12, .06, T + .14, WX, .55, -T / 2 + .07, bevel=.015); ZW = -.12
    for jx in (WL + .03, WR - .03): box(F, paint, .06, 2.29, .1, jx, .61, ZW, bevel=.01)
    box(F, paint, WW, .06, .1, WX, 2.84, ZW, bevel=.01); box(F, paint, WW, .07, .1, WX, 2.36, ZW, bevel=.012)
    for i in (1, 2): box(F, paint, .07, 2.29, .1, WL + WW * i / 3, .61, ZW, bevel=.012)
    for i in range(3):
        xl, xr = WL + WW * i / 3 + (.035 if i else .06), WL + WW * (i + 1) / 3 - (.035 if i < 2 else .06); r = .32
        prism(F, paint, [(xl, 2.36)] + arc(xl + r, 2.36 - r, r, math.pi / 2, math.pi, 7), ZW - .03, ZW + .03)
        prism(F, paint, [(xr, 2.36)] + arc(xr - r, 2.36 - r, r, 0, math.pi / 2, 7)[::-1], ZW - .03, ZW + .03)
        for k in range(1, 4): box(F, paint, .025, .41, .05, xl + (xr - xl) * k / 4, 2.43, ZW)
    panel(G, 'glass', WW - .1, 2.25, WX, .6, ZW)

    # doorway: step, architrave, transom, fanlight
    box(F, stone, 1.64, .07, .62, 0, 0, .06, bevel=.02)
    for sx in (-1, 1): box(F, paintD, .09, 2.95, .05, sx * .725, 0, .025, bevel=.012)
    box(F, paintD, 1.54, .09, .06, 0, 2.9, .03, bevel=.012); box(F, paint, 1.3, .09, .12, 0, 2.27, -.26, bevel=.012)
    for sx in (-1, 1): box(F, paint, .05, .54, .1, sx * .625, 2.36, -.26)
    panel(X, 'lit', 1.2, .54, 0, 2.36, -.27, uv=(.2, .35, .8, .7))
    for k in (-1, 0, 1): box(F, paint, .025, .54, .05, k * .3, 2.36, -.255)

    # fascia: board, gold beading, the name in raised gold letters, a console bracket at each end
    box(F, paintD, W, FA, .16, CX, GH, .02); SWd = W - 1.25
    box(F, signC, SWd, FA - .2, .03, CX, GH + .1, .115, bevel=.012)
    for by in (GH + .13, GH + FA - .16): box(F, 'brass', SWd - .1, .022, .022, CX, by, .135)
    for bx in (CX - SWd / 2 + .05, CX + SWd / 2 - .05): box(F, 'brass', .022, FA - .26, .022, bx, GH + .13, .135)
    text3d(F, 'brass', NAME, .46, CX, GH + .24, .13, depth=.05, max_w=SWd - .5, font=cfg.get('font', 'serif'))
    for bx in (X0 + .31, X1 - .31):
        prism(F, paintD, [(0, GH - .32), (.1, GH - .32), (.13, GH - .2), (.15, GH + .05), (.2, GH + .34), (.27, GH + .58), (.34, GH + .72), (.38, GH + .8), (.38, GH + FA), (0, GH + FA)], bx - .17, bx + .17, plane='zy')
        prism(F, paint, [(.05, GH - .18), (.16, GH - .1), (.24, GH + .4), (.33, GH + .7), (.05, GH + .7)], bx - .19, bx + .19, plane='zy')
        sph(F, 'brass', .05, bx, GH - .36, .08)
    prism(F, cream, [(0, 4.07), (.14, 4.07), (.17, 4.1), (.2, 4.125), (.27, 4.14), (.33, 4.165), (.39, 4.2), (.42, 4.21), (.42, 4.27), (0, 4.27)], X0, X1, plane='zy')
    for gx in (CX - W * .3, CX, CX + W * .3): gooseneck(F, X, gx, 4.6, dark)

    # striped awning with a little sag and a scalloped edge
    AL, AR, AY, OUTZ, DROP = WL - .15, WR + .15, GH - .04, 1.25, .62
    tb = new_tb(); uvl = tb.loops.layers.uv['UVMap']; nu, nv = 18, 6; grid = []
    for j in range(nv + 1):
        t = j / nv; row = []
        for i in range(nu + 1):
            s = i / nu; sag = .05 * math.sin(math.pi * t) * (1 + .5 * math.sin(math.pi * s))
            row.append(tb.verts.new(S2B(AL + (AR - AL) * s, AY - DROP * t - sag, .02 + OUTZ * t)))
        grid.append(row)
    for j in range(nv):
        for i in range(nu):
            f = tb.faces.new([grid[j][i], grid[j + 1][i], grid[j + 1][i + 1], grid[j][i + 1]])
            for l, (ii, jj) in zip(f.loops, [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]): l[uvl].uv = (ii / 2, 1 - jj / nv)
    for i in range(nu):
        xa, xb = AL + (AR - AL) * i / nu, AL + (AR - AL) * (i + 1) / nu; yb = AY - DROP; z = .02 + OUTZ
        pts = [(xa, yb), (xa, yb - .1)] + [(xa + (xb - xa) * (.5 - .5 * math.cos(a)), yb - .1 - .14 * math.sin(a)) for a in [math.pi * k / 6 for k in range(1, 6)]] + [(xb, yb - .1), (xb, yb)]
        f = tb.faces.new([tb.verts.new(S2B(px, py, z)) for px, py in pts])
        for l, (px, py) in zip(f.loops, pts): l[uvl].uv = ((i + (px - xa) / (xb - xa)) / 2, .05)
    X.add(tb, cloth, uv='keep', recalc=False, smooth=True)
    for ax in (AL + .02, AR - .02):
        box(F, dark, .03, .03, OUTZ, ax, AY - DROP - .03, .02 + OUTZ / 2); tube(F, dark, [(ax, AY - 1.5, .03), (ax, AY - DROP - .02, OUTZ * .8)], .012, seg=5)

    # first floor: brick with three arched windows
    WXS = (CX - W * .313, CX, CX + W * .313); AW, SILL, SPR, AR_ = 1.0, 5.0, 6.1, .5
    box(F, brick, W, SILL - Y1, T, CX, Y1, -T / 2, tile=BR)
    edges = [X0] + [e for c in WXS for e in (c - AW / 2, c + AW / 2)] + [X1]
    for a, b2 in zip(edges[0::2], edges[1::2]): box(F, brick, b2 - a, YA - SILL, T, (a + b2) / 2, SILL, -T / 2, tile=BR)
    for c in WXS:
        prism(F, brick, [(c - AR_, SPR)] + arc(c, SPR, AR_, math.pi, 0, 14)[1:] + [(c + AR_, YA), (c - AR_, YA)], -T, 0, tile=BR)
        arched_window(F, X, c, SILL, SPR, AR_, cream, stone)
    flower_box(F, WXS[1], SILL - .37, 1.14, paintD)
    box(F, stone, W, .1, .09, CX, Y1, .03, bevel=.015)
    # second floor (Field Studio): square-headed windows under stone lintels
    if floors == 2:
        box(F, stone, W, .1, .09, CX, YA, .03, bevel=.015)
        storey(F, brick, X0, X1, YA, YT - YA, [(c, .95, .95, 1.5) for c in WXS], tile=BR)
        for c in WXS: sash_window(F, X, c, YA + .95, .95, 1.5, cream, stone, lintel=stone)

    # top: dentil cornice, parapet, coping, an emblem in the middle, ball finials
    box(F, stone, W, .045, .06, CX, YT - .21, .03); k = round(W * 2.94)
    for i in range(k): box(F, stone, .14, .11, .09, X0 + .17 + i * (W - .34) / (k - 1), YT - .16, .045)
    y = YT - .05
    prism(F, stone, [(0, y), (.1, y), (.12, y + .05), (.16, y + .085), (.24, y + .1), (.3, y + .14), (.35, y + .2), (.38, y + .22), (.38, y + .3), (0, y + .3)], X0, X1, plane='zy')
    box(F, brick, W, YP - YT - .25, T, CX, YT + .25, -T / 2, tile=BR); box(F, stone, W, .07, T + .1, CX, YP, -T / 2 + .02, bevel=.02)
    SY = YP + .07
    prism(F, stone, arc(CX, SY, .47, 0, math.pi, 18), -.22, -.02); prism(F, stone, arc(CX, SY, .47, 0, math.pi, 18) + arc(CX, SY, .41, math.pi, 0, 18), -.02, .03)
    if cfg.get('emblem', 'sun') == 'sun':
        prism(F, 'brass', arc(CX, SY, .13, 0, math.pi, 10), -.02, .02)
        for i in range(7):
            a = math.pi * (i + .5) / 7; dx, dy, nx, ny = math.cos(a), math.sin(a), -math.sin(a), math.cos(a)
            prism(F, 'brass', [(CX + .17 * dx - .012 * nx, SY + .17 * dy - .012 * ny), (CX + .37 * dx - .03 * nx, SY + .37 * dy - .03 * ny), (CX + .37 * dx + .03 * nx, SY + .37 * dy + .03 * ny), (CX + .17 * dx + .012 * nx, SY + .17 * dy + .012 * ny)], -.02, .0)
    else:                                                                    # a camera lens: rings and aperture blades
        torus(F, 'brass', .2, .028, CX, SY + .21, .0, seg=20, tube=6); torus(F, 'brass', .11, .018, CX, SY + .21, .01, seg=16, tube=5)
        for i in range(6):
            a = math.pi / 3 * i; prism(F, dark, [(CX + .03 * math.cos(a), SY + .21 + .03 * math.sin(a)), (CX + .17 * math.cos(a - .5), SY + .21 + .17 * math.sin(a - .5)), (CX + .17 * math.cos(a + .1), SY + .21 + .17 * math.sin(a + .1))], -.02, -.005)
    for fx in (X0 + .22, X1 - .22):
        box(F, stone, .26, .12, .26, fx, SY, -.15, bevel=.02); sph(F, stone, .12, fx, SY + .22, -.15)
    CHX, CHZ = X0 + .78, -1.5; terra = C('#a8563a', .85)
    box(F, brick, .8, 1.25, .55, CHX, YT + .15, CHZ, tile=BR); box(F, stone, .92, .09, .67, CHX, YT + 1.4, CHZ, bevel=.02)
    for sx in (-.2, .2): cyl(F, terra, .1, .085, .34, CHX + sx, YT + 1.49, CHZ, seg=10); cyl(F, terra, .11, .11, .04, CHX + sx, YT + 1.81, CHZ, seg=10)

    wall_lantern(F, X, -.82, 2.1, dark)

    # the window display, the project picture, three pendant lamps
    ZD = -T - .33
    box(F, wood, WW - .1, .05, .7, WX, .58, ZD - .02)
    if cfg.get('display', 'bread') == 'bread':
        box(F, wood, 1.7, .04, .3, 2.15, 1.0, ZD - .22)
        for sx in (1.4, 2.9): box(F, woodD, .05, .37, .26, sx, .63, ZD - .22)
        cr, crL, crD = C('#b9773a', .7), C('#d9a561', .7), C('#8f5527', .7)
        for i, (px, sc) in enumerate(((1.45, 1.0), (2.0, 1.12), (2.55, .95))):
            sph(F, crL if i == 1 else cr, .15, px, .63 + .095 * sc, ZD + .12, scale=(1.5 * sc, .66 * sc, .95), rot=RY(.25 * (i - 1)))
            for k2 in (-1, 0, 1): box(F, crL, .02, .012, .16, px + k2 * .11, .63 + .185 * sc, ZD + .12, rot=RY(.5))
        for i, px in enumerate((1.55, 2.1, 2.65)): sph(F, (crD, cr, crL)[i], .14, px, 1.04 + .1, ZD - .22, scale=(1, .74, 1))
        cyl(F, woodD, .14, .17, .32, 3.2, .63, ZD - .05, seg=14)
        for i, (ax, az) in enumerate(((-.05, .05), (.06, -.03), (.0, -.08), (.07, .07))):
            cyl(F, (crL, cr)[i % 2], .036, .03, .62, 3.2 + ax, .72, ZD - .05 + az, seg=8, rot=RX(az * 1.6) @ Matrix.Rotation(ax * 1.6, 4, 'Y'))
    else:                                                                    # a camera on a tripod, a studio light, prints on the wall
        tx, tz = 1.75, ZD + .05
        for a in (0, 2.09, 4.19): tube(F, dark, [(tx + .32 * math.cos(a), .63, tz + .32 * math.sin(a)), (tx, 1.55, tz)], .016, seg=6)
        cyl(F, dark, .035, .035, .12, tx, 1.52, tz, seg=8); box(F, dark, .3, .2, .16, tx, 1.64, tz, bevel=.02); box(F, dark, .12, .07, .1, tx - .03, 1.84, tz, bevel=.015)
        cyl(F, 'steel', .075, .085, .16, tx, 1.74 - .08, tz + .15, seg=14, rot=AXZ); cyl(F, 'glass', .06, .06, .01, tx, 1.735, tz + .235, seg=14, rot=AXZ)
        sph(F, C(COL, .4), .02, tx + .11, 1.86, tz, seg=6, rings=4)
        lx, lz = 2.85, ZD - .2
        for a in (0, 2.09, 4.19): tube(F, dark, [(lx + .25 * math.cos(a), .63, lz + .25 * math.sin(a)), (lx, .95, lz)], .012, seg=5)
        cyl(F, dark, .014, .014, 1.05, lx, .95, lz, seg=6); box(F, dark, .52, .52, .22, lx, 1.78, lz, bevel=.03, rot=RY(.5)); panel(X, glow('#fff1d6', 2.6), .44, .44, 0, -.22, .112, xf=TR(lx, 2.04, lz) @ RY(.5))
    PW = min(2.3, WW * .45); PX, PY = WR - .2 - PW / 2 - .06, .86
    picture_board(F, X, pic, PX, PY, PW, -T - .2, dark)
    for px in (WL + WW * .18, WX, WL + WW * .83): pendant(F, X, px, 2.84, .32, -.7)

    tub(F, -1.767 + 2.717, .5, kind=cfg.get('tub', 'ball'))
    a_board(F, X1 - 1.05, 1.15, cfg['board'], ink=shade(COL, -.34), accent=COL)

    door_leaf(DR, 1.2, 2.2, shade(COL, -.3), dirx=1)
    finish(cfg['slug'], F, X, G, SH, DR, door_origin=(-.6, 0, -.26))
