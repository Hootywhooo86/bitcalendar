"""Draws every CalenderPix icon: a 128x128 pixel-art calendar, and a 32x32 one for tiny sizes. Web app, Android launcher /
splash / notification / widget previews, and the Windows .ico + tray icon. Run: python3 scripts/icons.py"""
import os
from PIL import Image, ImageDraw, ImageFont

BG, PANEL, LINE, PURPLE, ORANGE, TEXT, CELL, DIM, SOFT = '#0d0d1a', '#1a1a2e', '#3d3d5c', '#b388ff', '#ff9f1c', '#f5f5f5', '#24243c', '#9e9e9e', '#cfcfcf'
FONT = 'app/fonts/PressStart2P.ttf'
RES = 'android/app/src/main/res'


def art(bg=BG):
    """The calendar on a 32x32 grid. bg=None leaves it transparent."""
    im = Image.new('RGBA', (32, 32), bg or (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle([5, 7, 26, 26], fill=PANEL, outline=PURPLE)
    d.rectangle([6, 8, 25, 12], fill=ORANGE)
    for x in (10, 21):
        d.rectangle([x, 5, x + 1, 9], fill=TEXT)
    for r in range(3):
        for c in range(4):
            x, y = 8 + c * 4, 15 + r * 4
            d.rectangle([x, y, x + 2, y + 2], fill=PURPLE if (r, c) == (1, 2) else LINE)
    d.point([(17, 22)], fill=ORANGE)
    return im


def art128(bg=BG):
    """The full 128x128 version: shaded frame, dithered header, metal rings, one lit day."""
    im = Image.new('RGBA', (128, 128), bg or (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    def box(x0, y0, x1, y1, fill, cut=0):
        """A rectangle with square-cut corners."""
        for i in range(0, cut + 1, 2):
            d.rectangle([x0 + cut - i, y0 + i, x1 - cut + i, y1 - i], fill=fill)

    def dither(x0, y0, x1, y1, a, b):
        """a at the top fading to b, in 2px checks."""
        bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
        for y in range(y0, y1 + 1, 2):
            f = (y - y0) / max(1, y1 - y0)
            for x in range(x0, x1 + 1, 2):
                d.rectangle([x, y, min(x + 1, x1), min(y + 1, y1)], fill=b if f > (bayer[(y // 2) % 4][(x // 2) % 4] + .5) / 16 else a)

    if bg:
        dither(0, 0, 127, 127, '#0d0d1a', '#2a1a52')
        for x, y, c in ((14, 20, TEXT), (108, 12, PURPLE), (116, 40, TEXT), (8, 62, PURPLE), (12, 104, TEXT), (118, 92, TEXT)):
            d.rectangle([x, y, x + 1, y + 1], fill=c)
    box(24, 30, 109, 113, '#07070f', 4)                    # shadow
    box(18, 24, 105, 107, '#6a35c9', 4)                    # frame: dark edge, lit edge, face
    box(18, 24, 103, 105, '#dcc8ff', 4)
    box(20, 26, 103, 105, PURPLE, 4)
    box(24, 30, 99, 101, '#15152a', 2)
    dither(26, 32, 97, 47, '#ffc85a', '#e07a1a')
    d.rectangle([26, 32, 97, 33], fill='#ffe6a0')
    d.rectangle([26, 48, 97, 49], fill='#8a3f0a')
    for x in (40, 76):                                      # rings
        d.rectangle([x - 2, 36, x + 9, 41], fill='#6e3208')
        box(x, 14, x + 7, 39, '#8a8aa8', 2)
        d.rectangle([x + 2, 14, x + 3, 37], fill='#ffffff')
        d.rectangle([x + 4, 16, x + 5, 37], fill='#cfcfe6')
    for r in range(3):
        for c in range(4):
            x, y = 28 + c * 18, 54 + r * 16
            lit = (r, c) == (1, 2)
            box(x, y, x + 13, y + 11, '#ff9f1c' if lit else '#23233c', 0)
            box(x, y, x + 13, y + 9, '#ffc85a' if lit else '#4a4a72', 0)
            d.rectangle([x + 2, y + 2, x + 13, y + 9], fill=ORANGE if lit else LINE)
            if (r, c) in ((0, 3), (2, 0)):
                d.rectangle([x + 5, y + 4, x + 8, y + 7], fill=PURPLE)
    for x0, y0, x1, y1 in ((74, 66, 75, 85), (65, 75, 84, 76), (72, 73, 77, 78)):  # a four-point sparkle on the lit day
        d.rectangle([x0, y0, x1, y1], fill='#ffffff')
    return im


def silhouette():
    """White-on-clear version for Android's status bar (24x24 grid)."""
    im = Image.new('RGBA', (24, 24), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    w = (255, 255, 255, 255)
    d.rectangle([2, 4, 21, 21], fill=w)
    d.rectangle([4, 10, 19, 19], fill=(0, 0, 0, 0))
    for x in (6, 16):
        d.rectangle([x, 1, x + 1, 6], fill=w)
    for r in range(2):
        for c in range(4):
            x, y = 5 + c * 4, 11 + r * 4
            d.rectangle([x, y, x + 1, y + 1], fill=w)
    return im


def scaled(im, size):
    """Whole pixels when it divides evenly, evenly averaged otherwise."""
    if size % im.width == 0:
        return im.resize((size, size), Image.NEAREST)
    k = size // im.width + 1
    return im.resize((im.width * k, im.width * k), Image.NEAREST).resize((size, size), Image.BOX)


def icon(size, bg=BG):
    return scaled(art128(bg) if size >= 72 else art(bg), size)


def centered(canvas_size, frac, bg):
    w, h = canvas_size
    out = Image.new('RGBA', (w, h), bg)
    side = int(min(w, h) * frac)
    side = side // 128 * 128 or side
    out.alpha_composite(icon(side, None), ((w - side) // 2, (h - side) // 2))
    return out


def save(im, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path)


# ---- web app ----
for s in (192, 512):
    save(icon(s).convert('RGB'), f'app/icon-{s}.png')
save(icon(180).convert('RGB'), 'app/apple-touch-icon.png')

# ---- Android ----
DENS = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
for name, k in DENS.items():
    n = int(48 * k)
    save(icon(n).convert('RGB'), f'{RES}/mipmap-{name}/ic_launcher.png')
    mask = Image.new('L', (n, n), 0)
    ImageDraw.Draw(mask).ellipse([0, 0, n - 1, n - 1], fill=255)
    rnd = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    rnd.paste(centered((n, n), 0.8, BG), (0, 0), mask)
    save(rnd, f'{RES}/mipmap-{name}/ic_launcher_round.png')
    f = int(108 * k)  # adaptive icon: art inside the 66dp safe zone
    save(centered((f, f), 0.58, (0, 0, 0, 0)), f'{RES}/mipmap-{name}/ic_launcher_foreground.png')
    save(scaled(silhouette(), int(24 * k)), f'{RES}/drawable-{name}/ic_stat_bitcal.png')
for folder in sorted(os.listdir(RES)):
    p = f'{RES}/{folder}/splash.png'
    if os.path.exists(p):
        w, h = Image.open(p).size
        save(centered((w, h), 0.28, BG).convert('RGB'), p)
with open(f'{RES}/values/ic_launcher_background.xml', 'w') as fh:
    fh.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0D0D1A</color>\n</resources>\n')


def rounded(d, box, radius, fill):
    x0, y0, x1, y1 = box
    n = radius * .5
    d.rectangle([x0 + n, y0, x1 - n, y1], fill=fill)
    d.rectangle([x0, y0 + n, x1, y1 - n], fill=fill)


def widget_preview_month(w=500, h=640):
    """Same layout as MonthWidget.draw(): margins 7%/6%, header 2, letters 1, 5 weeks x 2, TODAY 5.5."""
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    rounded(d, [0, 0, w - 1, h - 1], radius=35, fill=LINE)
    rounded(d, [9, 9, w - 10, h - 10], radius=28, fill=PANEL)
    px, py, cw, ch = w * .07, h * .06, w * .86, h * .88
    u, col = ch / (3 + 10 + 5.5), cw / 7
    d.text((px + col * .1, py + u * .55), 'OCTOBER 2026', font=ImageFont.truetype(FONT, int(min(u * .55, col * .5))), fill=PURPLE)
    for k, x0 in enumerate((px + col * 5, px + col * 6)):
        s_ = min(col, 2 * u) * .7
        bx, by = x0 + (col - s_) / 2, py + (2 * u - s_) / 2
        rounded(d, [bx, by, bx + s_, by + s_], radius=6, fill='#2b2b45')
        cx, cy, a = bx + s_ / 2, by + s_ / 2, s_ * .18
        d.polygon([(cx + a * .7, cy - a), (cx + a * .7, cy + a), (cx - a * .9, cy)] if k == 0 else [(cx - a * .7, cy - a), (cx - a * .7, cy + a), (cx + a * .9, cy)], fill=TEXT)
    for i, ch_ in enumerate('SMTWTFS'):
        d.text((px + col * (i + .5), py + u * 2.5), ch_, font=ImageFont.truetype(FONT, int(min(u * .45, col * .3))), fill=DIM, anchor='mm')
    f = ImageFont.truetype(FONT, int(min(col, 2 * u) * .3))
    for i in range(35):
        day = i - 3
        x, y = px + col * (i % 7), py + u * 3 + u * 2 * (i // 7)
        g = col * .06
        other, today = not (1 <= day <= 31), day == 20
        cell = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        rounded(ImageDraw.Draw(cell), [x + g, y + g, x + col - g, y + 2 * u - g], radius=6, fill=PURPLE if today else CELL)
        if other:
            cell.putalpha(cell.getchannel('A').point(lambda a: a // 4))
        im.alpha_composite(cell)
        busy = day in (20, 25)
        d.text((x + col / 2, y + u - (u * .2 if busy else 0)), str(day + 30 if other else day), font=f, fill=BG if today else (SOFT if not other else '#4a4a5e'), anchor='mm')
        if busy:
            r, cy = min(col, 2 * u) * .065, y + 2 * u * .73
            d.rectangle([x + col / 2 - r, cy - r, x + col / 2 + r, cy + r], fill=BG if today else ORANGE)
    ty = py + u * 13.6
    rounded(d, [px, ty, px + cw, ty + u * 4.9], radius=8, fill=LINE)
    rounded(d, [px + 3, ty + 3, px + cw - 3, ty + u * 4.9 - 3], radius=6, fill='#101024')
    ft = ImageFont.truetype(FONT, int(min(u * .52, col * .27)))
    d.text((px + col * .32, ty + col * .32), 'TODAY', font=ft, fill=ORANGE)
    for k, line in enumerate(['+ Morning quest: log', 'workout', '+ Call mom back']):
        d.text((px + col * .32, ty + col * .32 + ft.size * (2.2 + k * 1.45)), line, font=ft, fill=SOFT)
    return im


def widget_preview_upnext(w=500, h=220):
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    rounded(d, [0, 0, w - 1, h - 1], radius=22, fill=LINE)
    rounded(d, [7, 7, w - 8, h - 8], radius=17, fill=PANEL)
    f, fs, ft = ImageFont.truetype(FONT, 14), ImageFont.truetype(FONT, 11), ImageFont.truetype(FONT, 15)
    d.polygon([(25, 22), (25, 34), (33, 28)], fill=ORANGE)
    d.text((40, 21), 'UP NEXT', font=f, fill=ORANGE)
    d.text((w - 25, 21), 'MON OCT 19', font=fs, fill=DIM, anchor='ra')
    rows = [('IN 25M', 'Standup', '#46d6db'), ('IN 5H 10M', 'Design review', '#9fe1e7'), ('TOMORROW', "Nana's birthday", ORANGE)]
    for i, (cd, t, c) in enumerate(rows):
        y = 56 + i * 52
        d.rectangle([25, y, 30, y + 42], fill=c)
        d.text((42, y + 2), cd, font=fs, fill=ORANGE)
        d.text((42, y + 20), t, font=ft, fill=TEXT)
    return im


save(widget_preview_month(), f'{RES}/drawable-nodpi/widget_month_preview.png')
save(widget_preview_upnext(), f'{RES}/drawable-nodpi/widget_upnext_preview.png')

# ---- Windows ----
save(icon(512), 'desktop/build/icon.png')
icon(256).save('desktop/build/icon.ico', sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
save(icon(32, None), 'desktop/build/tray.png')
save(icon(64, None), 'desktop/build/tray@2x.png')
print('icons done')
