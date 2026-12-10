"""Charte graphique neutre de Cadre : couleurs, pastilles, tuiles, en-têtes. Aucune charte de client ici (elle vit dans le gabarit)."""

import re

from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.oxml.ns import qn
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.slide import Slide
from pptx.util import Emu, Pt

CM = 360000
_CONTROLE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


def _c(hexa: str) -> RGBColor:
    return RGBColor.from_string(hexa)


ENCRE = _c("1F2937")
DISCRET = _c("6B7280")
FOND_NOTE = _c("F3F4F6")
FILET = _c("E5E7EB")
BLANC = _c("FFFFFF")
BLEU = _c("2D6E96")
ACCENT = _c("1D4E89")

# Tons des pastilles et des barres : un ton = une couleur, partagé par toutes les slides.
TONS: dict[str, RGBColor] = {
    "bleu": BLEU,
    "vert": _c("3E9E6B"),
    "orange": _c("DA9A2B"),
    "rouge": _c("C4574E"),
    "gris": _c("7C8797"),
    "noir": ENCRE,
    "turquoise": _c("5AB1B5"),
}
# Tons clairs (fonds de tuiles de maturité, zones).
CLAIRS: dict[str, RGBColor] = {
    "rouge": _c("EDA9A2"),
    "orange": _c("F3D27A"),
    "vert": _c("A6D3BC"),
    "vert_fort": _c("55B089"),
    "gris": _c("E5E7EB"),
    "bleu": _c("D4E4EF"),
}
TON_DEFAUT = "gris"


def ton(code: str | None) -> RGBColor:
    return TONS.get(code or TON_DEFAUT, TONS[TON_DEFAUT])


def largeur_texte(texte: str, pt: float, gras: bool = False) -> int:
    """Largeur estimée d'un texte en EMU (police sans empattement : ~0,52 em par caractère, un peu plus en gras)."""
    return int(len(texte) * pt * 12700 * (0.56 if gras else 0.52))


def couper(texte: str, largeur: int, pt: float, lignes: int = 1, gras: bool = False) -> str:
    """Texte réduit pour tenir dans `lignes` lignes de `largeur` EMU ; « … » à la fin s'il a fallu couper."""
    capacite = max(int(largeur / max(largeur_texte("n", pt, gras), 1)), 1) * lignes
    if len(texte) <= capacite:
        return texte
    return texte[: max(capacite - 1, 1)].rstrip() + "…"


def sans_style(f) -> None:  # type: ignore[no-untyped-def]
    """Retire le style du thème (ombre, dégradé) : la forme ne porte que ses réglages explicites."""
    style = f._element.find(qn("p:style"))
    if style is not None:
        f._element.remove(style)


def filet(slide: Slide, x1: int, y1: int, x2: int, y2: int, couleur: RGBColor = FILET, epaisseur: float = 0.75):  # type: ignore[no-untyped-def]
    c = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Emu(int(x1)), Emu(int(y1)), Emu(int(x2)), Emu(int(y2)))
    c.line.color.rgb = couleur
    c.line.width = Pt(epaisseur)
    sans_style(c)
    return c


def forme(slide: Slide, x: int, y: int, w: int, h: int, fond: RGBColor | None, ligne: RGBColor | None = None, rond: float | None = None, nom: str | None = None):  # type: ignore[no-untyped-def]
    """Rectangle (arrondi si `rond` est donné, en proportion du petit côté), sans ombre."""
    f = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE if rond else MSO_SHAPE.RECTANGLE, Emu(int(x)), Emu(int(y)), Emu(max(int(w), 1)), Emu(max(int(h), 1)))
    if rond:
        f.adjustments[0] = min(rond, 0.5)
    if fond is None:
        f.fill.background()
    else:
        f.fill.solid()
        f.fill.fore_color.rgb = fond
    if ligne is None:
        f.line.fill.background()
    else:
        f.line.color.rgb = ligne
        f.line.width = Pt(0.75)
    sans_style(f)
    if nom:
        f.name = nom
    return f


def ecrire(cible, lignes: list[tuple[str, float, RGBColor, bool]] | str, pt: float = 11, couleur: RGBColor = ENCRE, gras: bool = False, align=PP_ALIGN.LEFT, ancre=MSO_ANCHOR.MIDDLE, marges: tuple[float, float] = (0.1, 0.03)) -> None:  # type: ignore[no-untyped-def]
    """Texte dans une forme ou une zone. `lignes` : une chaîne, ou des tuples (texte, taille pt, couleur, gras)."""
    if isinstance(lignes, str):
        lignes = [(lignes, pt, couleur, gras)]
    tf = cible.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = ancre
    tf.margin_left = tf.margin_right = Emu(int(marges[0] * CM))
    tf.margin_top = tf.margin_bottom = Emu(int(marges[1] * CM))
    for i, (texte, taille, coul, g) in enumerate(lignes):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        run = p.add_run()
        run.text = _CONTROLE.sub("", texte)
        run.font.size = Pt(taille)
        run.font.bold = g
        run.font.color.rgb = coul


def zone(slide: Slide, x: int, y: int, w: int, h: int, lignes, **kw):  # type: ignore[no-untyped-def]
    boite = slide.shapes.add_textbox(Emu(int(x)), Emu(int(y)), Emu(max(int(w), 1)), Emu(max(int(h), 1)))
    ecrire(boite, lignes, **kw)
    return boite


def pastille(slide: Slide, x: int, y: int, w: int, texte: str, code_ton: str | None, h: int = int(0.65 * CM), pt: float = 11) -> None:
    """Pastille d'état : capsule pleine, texte blanc en gras. La largeur est bornée par `w`."""
    texte = couper(texte, w - int(0.3 * CM), pt, gras=True)
    largeur = min(w, largeur_texte(texte, pt, True) + int(0.6 * CM))
    f = forme(slide, x, y, largeur, h, ton(code_ton), rond=0.5)
    ecrire(f, texte, pt=pt, couleur=BLANC, gras=True, align=PP_ALIGN.CENTER, marges=(0.05, 0))


def barre(slide: Slide, x: int, y: int, w: int, ratio: float, code_ton: str | None = "bleu", h: int = int(0.2 * CM)) -> None:
    """Barre de progression sur fond gris clair ; `ratio` borné à [0, 1]."""
    forme(slide, x, y, w, h, FILET, rond=0.5)
    ratio = max(0.0, min(1.0, ratio))
    if ratio > 0:
        forme(slide, x, y, max(int(w * ratio), h), h, ton(code_ton), rond=0.5)


def entete(slide: Slide, titre: str, sous_titre: str | None = None, largeur: int = 12192000) -> None:
    """Titre en gras avec liseré bleu à gauche, sous-titre discret. Le titre est le placeholder du gabarit."""
    marge = int(1.2 * CM)
    t = slide.shapes.title
    if t is not None:
        t.text = titre
        t.left, t.top, t.width, t.height = Emu(marge + int(0.3 * CM)), Emu(int(0.55 * CM)), Emu(largeur - 2 * marge), Emu(int(1.2 * CM))
        tf = t.text_frame
        tf.vertical_anchor = MSO_ANCHOR.MIDDLE
        for p in tf.paragraphs:
            p.alignment = PP_ALIGN.LEFT
            for run in p.runs:
                run.font.size = Pt(24)
                run.font.bold = True
                run.font.color.rgb = ENCRE
    forme(slide, marge, int(0.7 * CM), int(0.12 * CM), int(0.95 * CM), ACCENT)
    if sous_titre:
        zone(slide, marge + int(0.3 * CM), int(1.7 * CM), largeur - 2 * marge, int(0.7 * CM), sous_titre, pt=12, couleur=DISCRET)


def pied(slide: Slide, texte: str, largeur: int = 12192000, hauteur: int = 6858000, numero: int | None = None) -> None:
    marge = int(1.2 * CM)
    y = hauteur - int(1.0 * CM)
    filet(slide, marge, y, largeur - marge, y)
    zone(slide, marge, y + int(0.1 * CM), largeur - 2 * marge, int(0.6 * CM), texte, pt=9, couleur=DISCRET, ancre=MSO_ANCHOR.TOP)
    if numero is not None:
        zone(slide, largeur - marge - int(2 * CM), y + int(0.1 * CM), int(2 * CM), int(0.6 * CM), str(numero), pt=9, couleur=DISCRET, ancre=MSO_ANCHOR.TOP, align=PP_ALIGN.RIGHT)


def note(slide: Slide, x: int, y: int, w: int, texte: str, h: int = int(1.4 * CM), pt: float = 13) -> None:
    f = forme(slide, x, y, w, h, FOND_NOTE, rond=0.1)
    ecrire(f, couper(texte, w - int(0.6 * CM), pt, lignes=max(int(h / (pt * 12700 * 1.3)), 1)), pt=pt, couleur=ENCRE, marges=(0.4, 0.1))


def style_titre(slide: Slide) -> None:
    """Aligne sur la charte un titre déjà posé (slides historiques : décision, pack de revue, schémas, dossier, roadmap) : gras, encre, liseré bleu."""
    t = slide.shapes.title
    if t is None:
        return
    for p in t.text_frame.paragraphs:
        p.alignment = PP_ALIGN.LEFT
        for run in p.runs:
            run.font.bold = True
            run.font.color.rgb = ENCRE
    t.text_frame.vertical_anchor = MSO_ANCHOR.MIDDLE
    forme(slide, int(1.2 * CM) - int(0.35 * CM), t.top + int(0.25 * CM), int(0.12 * CM), max(t.height - int(0.5 * CM), int(0.8 * CM)), ACCENT, nom="titre-lisere")
