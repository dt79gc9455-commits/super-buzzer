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

# Affiche : écran d'accueil
aff = Image.open(os.path.join(IN, 'affiche.jpg')).convert('RGB'); aff.resize((1680, 945), Image.LANCZOS).save(os.path.join(OUT, 'affiche.webp'), quality=80, method=6)
# Icônes : l'image touche tous les bords ; un peu de marge pour les téléphones qui coupent en rond
ico = Image.open(os.path.join(IN, 'icone.jpg')).convert('RGB'); bord = ico.getpixel((40, 40)); N = 2230; rond = Image.new('RGB', (N, N), bord); g = ico.resize((2048, 2048)); masque = Image.new('L', (2048, 2048), 0); masque.paste(255, (30, 30, 2018, 2018)); masque = masque.filter(ImageFilter.GaussianBlur(14)); rond.paste(g, ((N - 2048) // 2 - 20, (N - 2048) // 2), masque)
for t in (512, 192, 180): (rond if t != 180 else ico.crop((100, 100, 1948, 1948))).resize((t, t), Image.LANCZOS).quantize(200, dither=Image.Dither.NONE if t < 200 else Image.Dither.FLOYDSTEINBERG).save(os.path.join(OUT, f'icone-{t}.png'), optimize=True)
for f in sorted(os.listdir(OUT)): print(f, os.path.getsize(os.path.join(OUT, f)) // 1024, 'Ko')
