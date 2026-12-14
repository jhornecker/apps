"""Schéma en PNG (Pillow), pour le dossier Word : même disposition que le pptx, mêmes couleurs."""

from io import BytesIO

from PIL import Image, ImageDraw, ImageFont

from .libelles import traduire
from .modeles import Disposition
from .schemas import propre

FONDS = {
    "personne": ((0xDB, 0xEA, 0xFE), (0x1F, 0x29, 0x37)),
    "systeme": ((0x1D, 0x4E, 0x89), (0xFF, 0xFF, 0xFF)),
    "externe": ((0xE5, 0xE7, 0xEB), (0x1F, 0x29, 0x37)),
    "application": ((0x1D, 0x4E, 0x89), (0xFF, 0xFF, 0xFF)),
    "composant": ((0x3B, 0x6E, 0xA8), (0xFF, 0xFF, 0xFF)),
    "base": ((0xE0, 0xE7, 0xFF), (0x1F, 0x29, 0x37)),
}
ENCRE = (0x1F, 0x29, 0x37)
DISCRET = (0x6B, 0x72, 0x80)
MAX_PIXELS = 3200


def _coupe(texte: str, maximum: int) -> str:
    return texte if len(texte) <= maximum else texte[: maximum - 1] + "…"


def _pointilles(dessin: ImageDraw.ImageDraw, x0: float, y0: float, x1: float, y1: float, k: float) -> None:
    for (ax, ay, bx, by) in ((x0, y0, x1, y0), (x1, y0, x1, y1), (x1, y1, x0, y1), (x0, y1, x0, y0)):
        longueur = max(abs(bx - ax), abs(by - ay))
        pas = 10 * k
        n = int(longueur / pas)
        for i in range(0, n, 2):
            t0, t1 = i / max(n, 1), min(i + 1, n) / max(n, 1)
            dessin.line([(ax + (bx - ax) * t0, ay + (by - ay) * t0), (ax + (bx - ax) * t1, ay + (by - ay) * t1)], fill=DISCRET, width=max(int(k), 1))


def _fleche(dessin: ImageDraw.ImageDraw, ax: float, ay: float, bx: float, by: float, k: float) -> None:
    import math

    angle = math.atan2(by - ay, bx - ax)
    taille = 10 * k
    gauche = (bx - taille * math.cos(angle - 0.4), by - taille * math.sin(angle - 0.4))
    droite = (bx - taille * math.cos(angle + 0.4), by - taille * math.sin(angle + 0.4))
    dessin.polygon([(bx, by), gauche, droite], fill=ENCRE)


def png_schema(d: Disposition, langue: str) -> bytes:
    k = min(1.4, MAX_PIXELS / max(d.largeur, d.hauteur))
    image = Image.new("RGB", (max(int(d.largeur * k), 1), max(int(d.hauteur * k), 1)), (255, 255, 255))
    dessin = ImageDraw.Draw(image)
    f_nom = ImageFont.load_default(size=max(int(15 * k), 8))
    f_petit = ImageFont.load_default(size=max(int(12 * k), 7))
    f_tech = ImageFont.load_default(size=max(int(10 * k), 6))

    if d.perimetre is not None:
        p = d.perimetre
        _pointilles(dessin, p.x * k, p.y * k, (p.x + p.l) * k, (p.y + p.h) * k, k)
        dessin.text(((p.x + 12) * k, (p.y + 8) * k), traduire(langue, "texte", "perimetre"), font=f_petit, fill=DISCRET)

    for n in d.noeuds:
        fond, texte = FONDS.get(n.type, FONDS["externe"])
        dessin.rounded_rectangle([n.x * k, n.y * k, (n.x + n.l) * k, (n.y + n.h) * k], radius=10 * k, fill=fond, outline=DISCRET, width=max(int(k), 1))
        cx = (n.x + n.l / 2) * k
        dessin.text((cx, (n.y + 28) * k), _coupe(propre(n.nom), 26), font=f_nom, fill=texte, anchor="mm")
        if n.description:
            dessin.text((cx, (n.y + 50) * k), _coupe(propre(n.description), 34), font=f_petit, fill=texte, anchor="mm")
        if n.technologies:
            dessin.text((cx, (n.y + 63) * k), _coupe(propre(n.technologies), 40), font=f_tech, fill=texte, anchor="mm")
        dessin.text((cx, (n.y + (78 if n.technologies else 74)) * k), f"[{traduire(langue, 'type_element', n.type)}]", font=f_petit, fill=texte, anchor="mm")

    for lien in d.liens:
        etapes = [(lien.x1, lien.y1), *([(lien.via.x, lien.via.y)] if lien.via else []), (lien.x2, lien.y2)]
        pts = [(x * k, y * k) for x, y in etapes]
        dessin.line(pts, fill=ENCRE, width=max(int(1.5 * k), 1))
        _fleche(dessin, pts[-2][0], pts[-2][1], pts[-1][0], pts[-1][1], k)
        texte = _coupe(propre(lien.libelle) + (f" [{propre(lien.technologie)}]" if lien.technologie else ""), 40)
        boite = dessin.textbbox((lien.lx * k, lien.ly * k - 6 * k), texte, font=f_petit, anchor="mm")
        dessin.rectangle(boite, fill=(255, 255, 255))
        dessin.text((lien.lx * k, lien.ly * k - 6 * k), texte, font=f_petit, fill=ENCRE, anchor="mm")

    sortie = BytesIO()
    image.save(sortie, format="PNG")
    return sortie.getvalue()
