"""GALLERY lot: a glass front under a plain rendered wall, sculpture and the picture inside, tall letters above,
north-light roof windows. Used for North Light Gallery. The door is the right-hand end bay."""
import math
from wcb import *


def gallery(cfg):
    W, DOORX, COL, NAME, BAY = cfg['w'], cfg['doorX'], cfg['color'], cfg['name'], cfg['doorWidth']
    X0, X1 = -W / 2 - DOORX, W / 2 - DOORX; CX = (X0 + X1) / 2
    GH, UH = 3.5, 3.6; TOP = GH + UH
    GW = W - 1.0; GL, GR = CX - GW / 2, CX + GW / 2; nb = round(GW / BAY); WL, WR = GL, GR - BAY      # the fixed glass runs WL..WR, the door bay is WR..GR

    wallC = '#ece6da'
    wall, frame, accent, accentD = C(wallC, .9), C('#17191d', .35), C(COL, .45), C(shade(COL, -.14), .45)
    stone, dark, white, cap = C('#b9b0a2', .85), C('#1d2126', .4), C('#f4f1ea', .7), C('#d9d2c4', .8)
    plain('wallS', wallC, .9); pic = picture('picture', cfg['image'], emit=.55)
    F, X, G, SH, DR = Builder('Facade'), Builder('Extras'), Builder('Glass'), Builder('Shell'), Builder('Door')

    for sx in (X0 + .08, X1 - .08): box(SH, 'wallS', .16, TOP, D - T, sx, 0, -(T + D) / 2)
    box(SH, 'wallS', W, TOP, .16, CX, 0, -D + .08); box(SH, 'roof', W - .3, .08, D - T - .16, CX, TOP - .1, -(T + D) / 2); box(SH, 'roof', W - .32, .1, D - T - .2, CX, 3.3, -(T + D) / 2)

    # ground floor: a low upstand under the glass, none at the door
    storey(F, wall, X0, X1, 0, GH, [((WL + WR) / 2, WR - WL, .12, GH - .42), (0, BAY, 0, GH - .3)])
    ZG = -.12
    for i in range(nb + 1): box(F, frame, .06, GH - .42 if i < nb - 1 else GH - .3, .1, GL + i * BAY, .12 if i < nb - 1 else 0, ZG)
    box(F, frame, WR - WL, .06, .1, (WL + WR) / 2, .12, ZG); box(F, frame, GW, .06, .1, CX, GH - .36, ZG)
    panel(G, 'glass', WR - WL - .06, GH - .54, (WL + WR) / 2, .18, ZG)
    box(F, stone, BAY + .3, .07, .62, 0, 0, .06, bevel=.02)
    box(F, frame, BAY, .09, .12, 0, 2.32, -.26); panel(G, 'glass', BAY - .1, GH - .3 - 2.41, 0, 2.41, -.26)

    # a slim canopy on tie rods over the door, a fin in the project's colour with a banner
    box(F, accent, BAY + .7, .12, 1.3, 0, 2.9, .65, bevel=.02)
    for sx in (-1, 1): tube(F, frame, [(sx * (BAY / 2 + .2), 3.0, 1.15), (sx * (BAY / 2 + .2), 3.9, .02)], .012, seg=5)
    for px in (-.6, 0, .6): cyl(F, frame, .06, .06, .03, px, 2.87, .7, seg=10); sph(X, 'lamp', .04, px, 2.87, .7, seg=8, rings=6)
    FX = X1 - .11
    box(F, accent, .22, TOP + .2, .5, FX, 0, .25, bevel=.02)
    box(F, frame, .04, .04, .8, FX, GH + 2.45, .85); box(F, frame, .04, .04, .8, FX, GH + .74, .85)
    box(F, accentD, .03, 1.65, .55, FX, GH + .78, .95)
    fg = '#1c1d21' if luma(COL) > .32 else '#f4efe2'
    for sgn in (1, -1):
        text3d(F, C(fg, .5), NAME[0], .46, 0, .35, .02, depth=.012, font='serif', xf=TR(FX, GH + 1.6, .95) @ RY(sgn * math.pi / 2))
        text3d(F, C(fg, .5), 'OPEN', .11, 0, -.45, .02, depth=.012, font='caps', spacing=1.2, xf=TR(FX, GH + 1.6, .95) @ RY(sgn * math.pi / 2))

    # inside the glass: sculpture on plinths, the picture on a white partition, spotlights on a track
    ZI = -T - .75; px0 = WL + BAY * .5
    box(F, white, .46, .95, .46, px0, .05, ZI, bevel=.01)
    for i, (r, c) in enumerate(((.2, 'brass'), (.15, accent), (.1, 'brass'))): sph(F, c, r, px0 + (.04 if i == 1 else 0), 1.0 + (.2, .52, .74)[i], ZI, seg=16, rings=10)
    pcx = WL + BAY * 1.5; pw = 2.3
    box(F, white, pw + .5, 2.75, .12, pcx, .05, ZI - .5, bevel=.01); panel(X, pic, pw, pw * .75, pcx, .78, ZI - .435)
    box(F, frame, pw + .08, .03, .02, pcx, .74, ZI - .43); box(F, 'brass', .3, .05, .01, pcx + pw / 2 - .15, .6, ZI - .435)
    px2 = WL + BAY * 2.5
    box(F, white, .46, .8, .46, px2 - .35, .05, ZI, bevel=.01); torus(F, accent, .26, .07, px2 - .35, 1.2, ZI, seg=28, tube=8, rot=RY(.5))
    box(F, white, .4, 1.15, .4, px2 + .4, .05, ZI - .5, bevel=.01)
    for i in range(7): box(F, C(shade(COL, -.1 + i * .08), .5), .26 - i * .012, .09, .26 - i * .012, px2 + .4, 1.2 + i * .09, ZI - .5, rot=RY(i * .3), bevel=.008)
    box(F, dark, WR - WL - .6, .04, .06, (WL + WR) / 2, 3.0, ZI + .3)
    for sx in (px0, pcx - .5, pcx + .5, px2 - .35, px2 + .4):
        cyl(F, dark, .05, .07, .14, sx, 2.86, ZI + .3, seg=10); sph(X, 'lamp', .04, sx, 2.85, ZI + .3, seg=8, rings=6)

    # upper wall: the name in tall raised letters washed by a strip of light, a ribbon window
    RXc, RW = CX - .4, W - 2.6
    storey(F, wall, X0, X1, GH, UH, [(RXc, RW, 2.0, .95)])
    panel(X, 'lit', RW - .04, .91, RXc, GH + 2.02, -.2, uv=(.05, .3, .95, .7))
    for i in range(6): box(F, frame, .05, .95, .08, RXc - RW / 2 + i * RW / 5, GH + 2.0, -.16)
    box(F, frame, RW, .05, .08, RXc, GH + 2.0, -.16); box(F, frame, RW, .05, .08, RXc, GH + 2.9, -.16)
    LW = W - 2.4
    text3d(F, C('#1c1d21', .4), NAME.upper(), .62, CX - .35, GH + .72, .05, depth=.09, max_w=LW, font='caps', spacing=1.14)
    box(F, frame, LW + .1, .05, .14, CX - .35, GH + .5, .07); box(X, glow('#ffe9c4', 2.2), LW, .02, .06, CX - .35, GH + .55, .1)

    # coping, and three north-light roof windows: the saw-tooth outline the gallery is named for
    box(F, cap, W, .14, T + .12, CX, TOP, -T / 2 + .02, bevel=.02)
    tw = (W - .9) / 3
    for i in range(3):
        xa = X0 + .45 + i * tw
        prism(F, wall, [(xa, TOP + .1), (xa + tw - .15, TOP + .1), (xa, TOP + 1.0)], -D + .8, -.7, smooth=False)
        quad(X, 'lit', [(xa - .01, TOP + .18, -.8), (xa - .01, TOP + .18, -D + .9), (xa - .01, TOP + .92, -D + .9), (xa - .01, TOP + .92, -.8)])
        for k in range(5): box(F, frame, .03, .78, .04, xa - .015, TOP + .16, -.8 - k * (D - 1.7) / 4)

    tub(F, -BAY / 2 - .5, .5, pot='#2b2d32', kind='ball')

    # the door: one wide glass leaf in a steel frame, hinge on the right, a long pull handle
    LWd, LH = BAY - .1, 2.25; fm = plain('doorFrame', '#17191d', .35, .6)
    for xx in (-.04, -(LWd - .04)): box(DR, fm, .08, LH, .05, xx, .07, 0)
    for yy in (.07, LH - .03): box(DR, fm, LWd, .1, .05, -LWd / 2, yy, 0)
    panel(DR, 'glass', LWd - .16, LH - .2, -LWd / 2, .17, 0)
    for sgn in (1, -1):
        hx = -(LWd - .24); cyl(DR, 'brass', .018, .018, 1.1, hx, .75, sgn * .07, seg=8)
        for yy in (.9, 1.7): cyl(DR, 'brass', .012, .012, .07, hx, yy - .035, sgn * .035, seg=6, rot=AXZ)
    finish(cfg['slug'], F, X, G, SH, DR, door_origin=(BAY / 2 - .05, 0, -.26))
