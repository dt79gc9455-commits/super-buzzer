#!/usr/bin/env python3
"""Prépare les images de Zinzin Aventure à partir des dessins d'origine (aventure/dessins/), dans aventure/img/.
   python3 scripts/dessins-aventure.py      (demande Pillow et numpy)
   Le fond de Plage Mangue est découpé en planches : chaque nuage et chaque île est détaché du ciel et de la mer, puis rangé dans fond1.webp.
   Le jeu les repose à des distances différentes : rien ne se répète bord à bord, donc aucun raccord ne se voit.
   Les places dans la planche sont écrites dans aventure/js/fond.js."""
import json, os
import numpy as np
from PIL import Image, ImageFilter
ICI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'aventure'); IN = os.path.join(ICI, 'dessins'); OUT = os.path.join(ICI, 'img'); os.makedirs(OUT, exist_ok=True)
smooth = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

im = Image.open(os.path.join(IN, 'fond.jpg')).convert('RGB').resize((2000, 1125), Image.LANCZOS); W = 2000
A = np.asarray(im).astype(float); A = np.concatenate([A, A[:, :400]], 1)  # les bords se touchent : l'île et le nuage coupés en deux redeviennent entiers
HOR = 562
# Couleur du ciel et de la mer, ligne par ligne, sans les nuages ni les îles
ciel = np.where(np.arange(A.shape[0])[:, None] > 300, np.median(A[:, 800:980], 1), np.median(np.concatenate([A[:, 730:840], A[:, 1290:1300], A[:, 1690:1815]], 1), 1))
for c in range(3): ciel[:HOR - 1, c] = np.convolve(np.pad(ciel[:HOR - 1, c], 8, 'edge'), np.ones(17) / 17, 'valid')
fond = np.repeat(ciel[:, None], A.shape[1], 1)

def coeur(al, r, seuil=.6): # ne garde que ce qui touche une partie bien pleine : les poussières du dessin s'effacent
    m = Image.fromarray(((al > seuil) * 255).astype('uint8')).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(r)).filter(ImageFilter.GaussianBlur(2)); return al * np.asarray(m) / 255.
def nuage(x0, y0, x1, y1):
    a = A[y0:y1, x0:x1]; b = fond[y0:y1, x0:x1]; k = np.max((a - b) / (252 - b), 2); al = coeur(smooth(k, .1, .36), 21); pur = np.clip((a - b * (1 - al[..., None])) / np.maximum(al[..., None], .05), 0, 255); return np.dstack([np.where(al[..., None] > .02, pur, 250), al * 255])
def ile(x0, y0, x1, y1, sans=(), cote=None, seuil=26, plein=()): # sans : zones à enlever (un voisin) ; cote : colonne où la mer est nue
    a = A[y0:y1, x0:x1]; b = fond[y0:y1, x0:x1].copy(); h = HOR - y0
    if y1 > HOR: b[h:] = np.median(A[HOR:y1, cote:cote + 10], 1)[:, None]
    al = smooth(np.sqrt(((a - b) ** 2).sum(2)), seuil * .5, seuil * 1.5)
    for (u0, v0, u1, v1) in sans: al[max(0, v0 - y0):max(0, v1 - y0), max(0, u0 - x0):max(0, u1 - x0)] = 0
    if y1 > HOR: al[h - 5:h + 6] = np.minimum(al[h - 5:h + 6], np.minimum(al[h - 7], al[h + 8])[None] if y1 > HOR + 12 else 1) # l'horizon lui-même ne fait pas partie de l'île
    for (u0, v0, u1, v1) in plein: al[v0 - y0:v1 - y0, u0 - x0:u1 - x0] = 1
    al = coeur(al, 15); bord = np.minimum(np.linspace(0, 1, x1 - x0), np.linspace(1, 0, x1 - x0))[None] * 14; al = al * np.clip(bord, 0, 1) * np.clip(np.linspace(1, 0, y1 - y0)[:, None] * 20, 0, 1)
    pur = np.clip((a - b * (1 - al[..., None])) / np.maximum(al[..., None], .25), 0, 255); return np.dstack([np.where(al[..., None] > .02, pur, a), al * 255])

# nom : (morceau, hauteur de la ligne d'eau dans le morceau, 0 = bas)
P = {
    'n1': (nuage(292, 85, 625, 260), 0), 'n2': (nuage(836, 142, 1132, 302), 0), 'n3': (nuage(1812, 138, 2130, 302), 0), 'n4': (nuage(552, 242, 722, 326), 0), 'n5': (nuage(1164, 96, 1286, 160), 0),
    'ilot': (ile(330, 455, 598, 636, [(330, 0, 366, 566)], 590), 604), 'phare': (ile(598, 440, 796, 594, (), 790, 26, [(694, 486, 721, 556)]), 572), 'dune': (ile(1110, 466, 1500, 606, [(1110, 0, 1166, 562), (1466, 0, 1500, 566)], 1104), 584),
    'deux': (ile(1442, 474, 1672, 646, [(1442, 0, 1499, 594), (1646, 0, 1672, 600)], 1676), 612), 'grande': (ile(1738, 444, 2262, 704, [(1738, 0, 1828, 590), (1974, 0, 2020, 588), (2174, 0, 2262, 590)], 1700), 655),
    'mont': (ile(176, 520, 372, 562, [(344, 0, 372, 546)], None, 14), 562),
}
TOP = {'ilot': 455, 'phare': 440, 'dune': 466, 'deux': 474, 'grande': 444, 'mont': 520}
L = 1024; feuille = Image.new('RGBA', (L, 1024), (255, 255, 255, 0)); x = y = haut = 0; place = {}
for n, (q, eau) in sorted(P.items(), key=lambda i: -i[1][0].shape[0]):
    h, w = q.shape[:2]
    if x + w + 4 > L: x, y, haut = 0, y + haut + 4, 0
    s = Image.fromarray(q.astype('uint8'), 'RGBA'); feuille.paste(s, (x + 2, y + 2)); place[n] = [x + 2, y + 2, w, h, (TOP[n] + h - eau) if n in TOP else 0]; x += w + 4; haut = max(haut, h)
H = y + haut + 4; H = (H + 3) // 4 * 4; feuille.crop((0, 0, L, H)).save(os.path.join(OUT, 'fond1.webp'), quality=84, alpha_quality=88, method=6)
hexa = lambda c: '#%02x%02x%02x' % tuple(int(v) for v in c)
mer = np.median(A[:, :W], 1)
print('planche', L, H, json.dumps(place)); print('ciel', [hexa(ciel[int(HOR * k)]) for k in (0, .15, .3, .45, .6, .75, .9, .985)]); print('mer', [hexa(mer[int(HOR + 4 + (1120 - HOR) * k)]) for k in (0, .08, .2, .35, .5, .65, .8, .98)])

# Glacier Menthe : fond2.webp = la chaîne de montagnes et ses rives, détachée du ciel (posée une fois à l'endroit, une fois en miroir : les bords se touchent toujours) ; fond2b.webp = les aurores et deux rives de sapins
G2 = Image.open(os.path.join(IN, 'fond-2.jpg')).convert('RGB').resize((2000, 1125), Image.LANCZOS); B = np.asarray(G2).astype(float); LAC = 750
# La ligne des sommets, à la main (x, y sur 1500 de large), puis calée au plus près sur le bord du dessin
CRETE = [(0, 303), (62, 283), (120, 305), (150, 314), (182, 285), (205, 265), (235, 260), (275, 232), (322, 270), (345, 283), (372, 314), (400, 316), (430, 345), (458, 374), (533, 349), (580, 378), (617, 398), (680, 379), (750, 400), (805, 380), (845, 375), (905, 338), (975, 374), (1005, 371), (1050, 381), (1092, 358), (1165, 336), (1182, 310), (1210, 300), (1262, 262), (1315, 291), (1365, 345), (1390, 337), (1433, 318), (1500, 347)]
gris = B @ [.3, .5, .2]; lis = np.stack([np.convolve(gris[:, x], np.ones(5) / 5, 'same') for x in range(2000)], 1); lis = np.apply_along_axis(lambda r: np.convolve(r, np.ones(5) / 5, 'same'), 1, lis); crete = np.interp(np.arange(2000), [x * 4 / 3 for x, _ in CRETE], [y * 4 / 3 for _, y in CRETE])
N2 = 14; cout = np.empty((2000, 2 * N2 + 1)); vient = np.zeros_like(cout, int)  # le chemin le plus net, sans saut
for x in range(2000):
    r = int(crete[x]) + np.arange(-N2, N2 + 1); here = -np.abs(lis[r + 2, x] - lis[r - 2, x]) + np.abs(r - crete[x]) * .15
    if x == 0: cout[0] = here; continue
    q = int(crete[x - 1]) + np.arange(-N2, N2 + 1); saut = cout[x - 1][None] + np.maximum(0, np.abs(r[:, None] - q[None]) - 1) * 6 + np.abs(r[:, None] - q[None]) * .3; vient[x] = saut.argmin(1); cout[x] = here + saut.min(1)
fin = np.empty(2000); k = cout[-1].argmin()
for x in range(1999, -1, -1): fin[x] = int(crete[x]) - N2 + k; k = vient[x][k]
fin = np.convolve(np.pad(fin, 2, 'edge'), np.ones(5) / 5, 'valid'); HAUT = 300; BAS = 796
al = np.clip((np.arange(HAUT, BAS)[:, None] - fin[None] - 1) / 3, 0, 1); rive = np.interp(np.arange(2000), [0, 180, 300, 560, 632, 700, 1360, 1424, 1500, 1720, 1800, 2000], [792, 790, 778, 776, 770, 754, 754, 768, 772, 779, 786, 794]); al *= np.clip((rive[None] - np.arange(HAUT, BAS)[:, None]) / 9, 0, 1)
bande = Image.fromarray(np.dstack([B[HAUT:BAS], al * 255]).astype('uint8'), 'RGBA').resize((1536, 380), Image.LANCZOS); bande.save(os.path.join(OUT, 'fond2.webp'), quality=82, alpha_quality=88, method=6)
# Aurores : ce qui dépasse du dégradé du ciel
C2 = np.array([np.percentile(B[y], 22, axis=0) for y in range(LAC)]); C2 = np.stack([np.convolve(np.pad(C2[:, c], 30, 'edge'), np.ones(61) / 61, 'valid') for c in range(3)], 1); H2 = 420
q = B[:H2]; d = np.clip(q[..., 1] - C2[:H2, None, 1], 0, 80) / 80; masque = np.clip((fin[None] - np.arange(H2)[:, None] - 6) / 30, 0, 1) * np.clip(np.linspace(9, 0, H2)[:, None], 0, 1) * np.clip(np.minimum(np.arange(2000), 1999 - np.arange(2000))[None] / 160, 0, 1); a = smooth(d, .05, .55) * masque; a = np.asarray(Image.fromarray((a * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(3))).astype(float)
aur = Image.fromarray(np.dstack([np.clip(q * 1.03, 0, 255), a]).astype('uint8'), 'RGBA').resize((1024, 215), Image.LANCZOS)
# Rives : la butte de neige et ses sapins (chaque sapin est un triangle)
from PIL import ImageDraw
def rives(x0, y0, x1, y1, butte, sapins):
    m = Image.new('L', (2000, 1125), 0); D = ImageDraw.Draw(m); k = 4 / 3; D.polygon([(x * k, y * k) for x, y in butte], fill=255)
    for (x, haut, bas, r) in sapins: D.polygon([(x * k, haut * k - 3), ((x + r) * k, (bas - 14) * k), ((x + r * .5) * k, bas * k), ((x - r * .5) * k, bas * k), ((x - r) * k, (bas - 14) * k)], fill=255)
    m = np.asarray(m.filter(ImageFilter.GaussianBlur(1.6))).astype(float); b = [int(v * k) for v in (x0, y0, x1, y1)]; bord = np.clip(np.minimum(np.arange(b[2] - b[0]), 999), 0, 1); return Image.fromarray(np.dstack([B, m])[b[1]:b[3], b[0]:b[2]].astype('uint8'), 'RGBA')
r1 = rives(0, 396, 480, 602, [(0, 516), (60, 528), (170, 524), (250, 528), (340, 547), (430, 566), (474, 578), (420, 583), (220, 590), (130, 598), (0, 598)], [(83, 401, 541, 37), (129, 430, 556, 32), (160, 447, 530, 17), (193, 462, 538, 18), (239, 474, 535, 17), (386, 479, 560, 21), (349, 505, 552, 13), (423, 520, 565, 12), (38, 432, 520, 18), (13, 430, 520, 18)])
r2 = rives(1060, 402, 1500, 604, [(1068, 577), (1112, 552), (1200, 540), (1300, 528), (1420, 527), (1500, 516), (1500, 600), (1400, 592), (1310, 584), (1180, 580)], [(1445, 407, 541, 35), (1383, 432, 556, 32), (1322, 458, 536, 18), (1159, 473, 554, 21), (1126, 505, 558, 13), (1194, 490, 548, 13), (1486, 434, 526, 18), (1292, 505, 535, 9)])
F2 = Image.new('RGBA', (1024, 512), (235, 245, 245, 0)); F2.paste(aur, (0, 0)); F2.paste(r1.resize((512, round(512 * r1.height / r1.width)), Image.LANCZOS), (0, 218)); F2.paste(r2.resize((508, round(508 * r2.height / r2.width)), Image.LANCZOS), (516, 218)); F2.save(os.path.join(OUT, 'fond2b.webp'), quality=82, alpha_quality=88, method=6)
hexa = lambda c: '#%02x%02x%02x' % tuple(int(v) for v in c)
print('rives', r1.size, r2.size); print('ciel 2', [hexa(np.median(B[int(k)], 0)) for k in (4, 90, 180, 260, 330, 400, 450, 490)]); print('lac', [hexa(np.median(B[int(k)], 0)) for k in (755, 790, 830, 880, 940, 1000, 1060, 1118)])

# Nuit Foraine : fond3.webp = la fête au loin (posée à l'endroit puis en miroir) ; fond3b.webp = la lune, trois nuages et deux groupes de chapiteaux pour les plans proches
C3 = np.asarray(Image.open(os.path.join(IN, 'fond-3.jpg')).convert('RGB').resize((2000, 1125), Image.LANCZOS)).astype(float); ciel3 = np.array([np.median(C3[y, 1040:1110] if y > 400 else C3[y, 600:900], 0) for y in range(700)]); ciel3 = np.stack([np.convolve(np.pad(ciel3[:, c], 12, 'edge'), np.ones(25) / 25, 'valid') for c in range(3)], 1)
fete = C3.copy()
for x0, x1, bas in ((0, 440, 462), (1470, 2000, 462)): # les nuages coupés par les bords : remplacés par le ciel
    k = np.clip((bas - np.arange(300, bas)) / 14, 0, 1)[:, None, None]; fete[300:bas, x0:x1] = fete[300:bas, x0:x1] * (1 - k) + ciel3[300:bas][:, None] * k
al = np.clip((np.arange(340, 992) - 340) / 40, 0, 1) * np.clip((992 - np.arange(340, 992)) / 16, 0, 1); Image.fromarray(np.dstack([fete[340:992], np.repeat(al[:, None], 2000, 1) * 255]).astype('uint8'), 'RGBA').resize((1536, 500), Image.LANCZOS).save(os.path.join(OUT, 'fond3.webp'), quality=82, alpha_quality=86, method=6)
def nuage(x0, y0, x1, y1): # ce qui est plus clair que le ciel
    q = C3[y0:y1, x0:x1]; d = np.clip((q - ciel3[y0:y1][:, None]).mean(2), 0, 90); a = np.clip((d - 5) / 14, 0, 1) * 255; return Image.fromarray(np.dstack([q, np.asarray(Image.fromarray(a.astype('uint8')).filter(ImageFilter.MedianFilter(5)))]).astype('uint8'), 'RGBA')
yy, xx = np.mgrid[0:300, 0:300]; r = np.hypot(xx - 150, yy - 150); q = C3[48:348, 849:1149]; lune = Image.fromarray(np.dstack([q, np.where(r < 79, 255, np.clip((145 - r) / 66, 0, 1) ** 1.6 * 200)]).astype('uint8'), 'RGBA')
def groupe(pts, x0, y0, x1, y1): m = Image.new('L', (2000, 1125), 0); ImageDraw.Draw(m).polygon(pts, fill=255); return Image.fromarray(np.dstack([C3, np.asarray(m.filter(ImageFilter.GaussianBlur(1.3)))])[y0:y1, x0:x1].astype('uint8'), 'RGBA')
g3 = groupe([(166, 924), (182, 775), (176, 742), (362, 568), (362, 486), (374, 486), (440, 512), (440, 526), (373, 531), (373, 566), (506, 682), (640, 576), (640, 512), (651, 512), (710, 534), (706, 545), (652, 552), (652, 576), (812, 722), (812, 748), (806, 776), (828, 808), (840, 790), (912, 790), (921, 822), (916, 850), (916, 898), (836, 904), (816, 916), (708, 922), (706, 938), (560, 944), (478, 950), (478, 930), (300, 932)], 160, 480, 926, 956)
d3 = groupe([(1100, 922), (1100, 830), (1094, 820), (1112, 788), (1190, 788), (1204, 816), (1207, 676), (1214, 660), (1222, 676), (1222, 726), (1280, 682), (1280, 642), (1318, 652), (1286, 664), (1390, 742), (1566, 584), (1566, 512), (1578, 512), (1643, 538), (1641, 547), (1579, 552), (1579, 584), (1758, 744), (1754, 776), (1774, 918), (1700, 930), (1430, 934), (1428, 942), (1292, 942), (1292, 904), (1226, 906), (1224, 924)], 1088, 505, 1780, 948)
F3 = Image.new('RGBA', (1024, 792), (120, 100, 160, 0)); pose = {}
for nom, im, x, y, w in (('gauche', g3, 0, 0, 640), ('lune', lune, 660, 0, 300), ('droite', d3, 0, 404, 600), ('n1', nuage(150, 130, 590, 262), 648, 310, 372), ('n3', nuage(1300, 130, 1566, 200), 648, 440, 260)): im = im.resize((w, round(w * im.height / im.width)), Image.LANCZOS); F3.paste(im, (x, y)); pose[nom] = [x, y, w, im.height]
F3.save(os.path.join(OUT, 'fond3b.webp'), quality=82, alpha_quality=88, method=6); print('foire', json.dumps(pose)); print('ciel 3', [hexa(ciel3[k]) for k in (4, 80, 160, 240, 320, 400, 480, 560, 640)]); print('sol 3', [hexa(np.median(C3[k, 940:1080], 0)) for k in (900, 950, 990, 1020, 1060, 1118)])

# Volcan Grenadine : fond4.webp = le volcan, sa fumée, son ciel et ses montagnes (posé à l'endroit puis en miroir) ; fond4b.webp = les collines de devant, pour les plans proches
D4 = np.asarray(Image.open(os.path.join(IN, 'fond-4.jpg')).convert('RGB').resize((2000, 1125), Image.LANCZOS)).astype(float); cote = np.concatenate([D4[:, 2:28], D4[:, 1972:1998]], 1); ciel4 = np.median(cote, 1); ciel4[606:] = ciel4[596:606].mean(0); ciel4 = np.stack([np.convolve(np.pad(ciel4[:, c], 10, 'edge'), np.ones(21) / 21, 'valid') for c in range(3)], 1)
al = np.repeat((smooth(np.arange(1125), 0, 170) * 255)[:, None], 2000, 1) # le haut se fond dans le ciel du jeu ; tout le reste du dessin est gardé
Image.fromarray(np.dstack([D4, al]).astype('uint8'), 'RGBA').resize((1536, 864), Image.LANCZOS).save(os.path.join(OUT, 'fond4.webp'), quality=80, alpha_quality=84, method=6)
# La crête des collines : le trait sombre, suivi de gauche à droite
g4 = D4.mean(2); crete4 = np.empty(2000); y = 878
for k in range(2000): r = np.arange(max(860, int(y) - 4), min(1040, int(y) + 5)); y = r[(g4[r, k] + np.abs(r - y) * 2).argmin()]; crete4[k] = y
crete4 = np.convolve(np.pad(crete4, 14, 'edge'), np.ones(29) / 29, 'valid'); al = np.clip(np.arange(860, 1125)[:, None] - crete4[None] + .5, 0, 1); Image.fromarray(np.dstack([D4[860:], al * 255]).astype('uint8'), 'RGBA').resize((1024, 136), Image.LANCZOS).save(os.path.join(OUT, 'fond4b.webp'), quality=82, alpha_quality=88, method=6)
print('ciel 4', [hexa(ciel4[k]) for k in (4, 100, 200, 300, 400, 500, 600)], 'terre 4', [hexa(np.median(D4[k], 0)) for k in (900, 960, 1010, 1060, 1118)], 'crete', crete4[[0, 500, 1000, 1500, 1999]])

# Jungle Tambour : fond5.webp = la forêt entière (posée à l'endroit puis en miroir) ; le haut se fond dans les feuilles sombres, le bas dans la brume
D5 = np.asarray(Image.open(os.path.join(IN, 'fond-5.jpg')).convert('RGB').resize((2000, 1125), Image.LANCZOS)).astype(float); y5 = np.arange(1125); al = np.repeat((smooth(y5, 0, 150) * (1 - smooth(y5, 960, 1120)) * 255)[:, None], 2000, 1)
Image.fromarray(np.dstack([D5, al]).astype('uint8'), 'RGBA').resize((1536, 864), Image.LANCZOS).save(os.path.join(OUT, 'fond5.webp'), quality=80, alpha_quality=84, method=6)
print('jungle', [hexa(np.median(D5[k], 0)) for k in (4, 60, 150, 400, 700, 900, 1000, 1100)], 'brume', hexa(np.median(D5[1000:1090, 1000:1300], (0, 1))))

# Planète Bonbon : fond6.webp = tout l'espace du dessin (posé à l'endroit puis en miroir) ; le haut et le bas se fondent dans le ciel ; un peu éclairci, pour que le chemin ressorte
D6 = np.asarray(Image.open(os.path.join(IN, 'fond-6.jpg')).convert('RGB').resize((2000, 1125), Image.LANCZOS)).astype(float); D6 = D6 * .9 + np.array([226, 208, 232]) * .1; y6 = np.arange(1125); al = np.repeat((smooth(y6, 0, 120) * (1 - smooth(y6, 1010, 1122)) * 255)[:, None], 2000, 1)
Image.fromarray(np.dstack([D6, al]).astype('uint8'), 'RGBA').resize((1536, 864), Image.LANCZOS).save(os.path.join(OUT, 'fond6.webp'), quality=80, alpha_quality=84, method=6)
print('bonbon', [hexa(np.median(D6[k], 0)) for k in (4, 60, 200, 500, 800, 1000, 1100)])

# Affiche : écran d'accueil
aff = Image.open(os.path.join(IN, 'affiche.jpg')).convert('RGB'); aff.resize((1680, 945), Image.LANCZOS).save(os.path.join(OUT, 'affiche.webp'), quality=80, method=6)
# Icônes : l'image touche tous les bords ; un peu de marge pour les téléphones qui coupent en rond
ico = Image.open(os.path.join(IN, 'icone.jpg')).convert('RGB'); bord = ico.getpixel((40, 40)); N = 2230; rond = Image.new('RGB', (N, N), bord); g = ico.resize((2048, 2048)); masque = Image.new('L', (2048, 2048), 0); masque.paste(255, (30, 30, 2018, 2018)); masque = masque.filter(ImageFilter.GaussianBlur(14)); rond.paste(g, ((N - 2048) // 2 - 20, (N - 2048) // 2), masque)
for t in (512, 192, 180): (rond if t != 180 else ico.crop((100, 100, 1948, 1948))).resize((t, t), Image.LANCZOS).quantize(200, dither=Image.Dither.NONE if t < 200 else Image.Dither.FLOYDSTEINBERG).save(os.path.join(OUT, f'icone-{t}.png'), optimize=True)
for f in sorted(os.listdir(OUT)): print(f, os.path.getsize(os.path.join(OUT, f)) // 1024, 'Ko')
