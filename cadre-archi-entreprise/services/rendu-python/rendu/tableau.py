"""Tableau groupé à pastilles d'état : brique commune à toutes les slides de type tableau (formes natives, hauteurs de ligne fixes)."""

from dataclasses import dataclass

from pptx.dml.color import RGBColor
from pptx.enum.text import MSO_ANCHOR
from pptx.slide import Slide

from .charte import BLANC, CM, ENCRE, barre, filet, couper, ecrire, forme, pastille, zone

FOND_ALTERNE = RGBColor.from_string("F7F8FA")


@dataclass
class Cellule:
    texte: str = ""
    ton: str | None = None  # renseigné : la cellule est une pastille de ce ton
    ratio: float | None = None  # renseigné : une barre de progression
    inline: bool = False  # barre à gauche, texte à droite (sinon : texte au-dessus, barre dessous)


@dataclass
class Colonne:
    titre: str
    poids: float = 1.0
    gras: bool = False


@dataclass
class Ligne:
    cellules: list[Cellule | str]
    groupe: str | None = None  # valeur de la colonne de groupe ; affichée sur la première ligne d'une série


@dataclass
class Tableau:
    colonnes: list[Colonne]
    lignes: list[Ligne]
    colonne_groupe: Colonne | None = None  # si présent, première colonne : le groupe, en gras, une fois par série
    hauteur_ligne: int = int(1.15 * CM)
    hauteur_entete: int = int(1.1 * CM)
    pt: float = 13
    lignes_texte: int = 1
    alternance: bool = True
    total: Ligne | None = None


def hauteur(t: Tableau) -> int:
    return t.hauteur_entete + t.hauteur_ligne * (len(t.lignes) + (1 if t.total else 0))


def dessiner_tableau(slide: Slide, t: Tableau, x: int, y: int, w: int) -> int:
    """Dessine le tableau dans la largeur `w` à partir de (x, y) ; renvoie le y de fin."""
    toutes = ([t.colonne_groupe] if t.colonne_groupe else []) + t.colonnes
    somme = sum(c.poids for c in toutes)
    largeurs = [int(w * c.poids / somme) for c in toutes]
    xs = [x + sum(largeurs[:i]) for i in range(len(toutes))]

    forme(slide, x, y, w, t.hauteur_entete, ENCRE, nom="tableau-entete")
    for c, cx, cw in zip(toutes, xs, largeurs):
        zone(slide, cx, y, cw, t.hauteur_entete, couper(c.titre, cw - int(0.2 * CM), t.pt - 1, 2, True), pt=t.pt - 1, couleur=BLANC, gras=True)
    cur = y + t.hauteur_entete

    precedent: str | None = None
    for i, ligne in enumerate(t.lignes + ([t.total] if t.total else [])):
        est_total = t.total is not None and ligne is t.total
        if t.alternance and i % 2 == 0 and not est_total:
            forme(slide, x, cur, w, t.hauteur_ligne, FOND_ALTERNE, nom="tableau-ligne")
        debut_groupe = bool(t.colonne_groupe) and ligne.groupe is not None and ligne.groupe != precedent
        if i and (debut_groupe or est_total):
            filet(slide, x, cur, x + w, cur)
        cases: list[Cellule | str] = ([ligne.groupe or ""] if t.colonne_groupe else []) + list(ligne.cellules)
        for j, (cell, cx, cw) in enumerate(zip(cases, xs, largeurs)):
            c = cell if isinstance(cell, Cellule) else Cellule(str(cell))
            if t.colonne_groupe and j == 0:
                if not debut_groupe:
                    continue
                c = Cellule(c.texte)
            gras = toutes[j].gras or est_total or (t.colonne_groupe is not None and j == 0)
            if not c.texte and c.ratio is None:
                continue
            if c.ton and c.ratio is None:
                pastille(slide, cx + int(0.1 * CM), cur + (t.hauteur_ligne - int(0.65 * CM)) // 2, cw - int(0.2 * CM), c.texte, c.ton)
            elif c.ratio is not None and c.inline:
                barre(slide, cx + int(0.1 * CM), cur + (t.hauteur_ligne - int(0.2 * CM)) // 2, int(cw * 0.5), c.ratio, c.ton or "bleu")
                zone(slide, cx + int(cw * 0.5) + int(0.2 * CM), cur, int(cw * 0.5) - int(0.2 * CM), t.hauteur_ligne, c.texte, pt=t.pt, gras=gras)
            elif c.ratio is not None:
                zone(slide, cx, cur + int(0.1 * CM), cw, int(0.55 * CM), couper(c.texte, cw - int(0.2 * CM), t.pt, gras=gras), pt=t.pt, gras=gras, ancre=MSO_ANCHOR.TOP)
                barre(slide, cx + int(0.1 * CM), cur + t.hauteur_ligne - int(0.3 * CM), cw - int(0.3 * CM), c.ratio, c.ton or "bleu")
            else:
                zone(slide, cx, cur, cw, t.hauteur_ligne, couper(c.texte, cw - int(0.2 * CM), t.pt, t.lignes_texte, gras), pt=t.pt, gras=gras, couleur=ENCRE)
        if ligne.groupe is not None:
            precedent = ligne.groupe
        cur += t.hauteur_ligne
    return cur
