"""Schémas C1 et C2 : la géométrie vient du domaine, ce module dessine des formes PowerPoint natives (modifiables)."""

import re

from pptx.dml.color import RGBColor
from pptx.enum.dml import MSO_LINE
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.slide import Slide
from pptx.util import Emu, Pt

from . import gabarits
from .charte import sans_style
from .libelles import traduire
from .modeles import DemandeSchema, Disposition
from .slides import ACCENT, CM, DISCRET, ENCRE, _nouvelle, _octets

BLANC = RGBColor(0xFF, 0xFF, 0xFF)
# Couleurs par type d'élément : (fond, texte).
COULEURS: dict[str, tuple[RGBColor, RGBColor]] = {
    "personne": (RGBColor(0xDB, 0xEA, 0xFE), ENCRE),
    "systeme": (ACCENT, BLANC),
    "externe": (RGBColor(0xE5, 0xE7, 0xEB), ENCRE),
    "application": (ACCENT, BLANC),
    "composant": (RGBColor(0x3B, 0x6E, 0xA8), BLANC),
    "base": (RGBColor(0xE0, 0xE7, 0xFF), ENCRE),
}
_CONTROLE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


def propre(texte: str) -> str:
    """Retire les caractères de contrôle, illégaux en XML (une saisie ou une réponse de modèle pourrait en contenir)."""
    return _CONTROLE.sub("", texte)


def _fleche(connecteur) -> None:  # type: ignore[no-untyped-def]
    ln = connecteur.line._get_or_add_ln()
    fin = ln.makeelement(qn("a:tailEnd"), {"type": "triangle", "w": "med", "len": "med"})
    ln.append(fin)


def dessiner(slide: Slide, d: Disposition, langue: str, zone: tuple[int, int, int, int]) -> None:
    """Dessine la disposition dans `zone` (x, y, largeur, hauteur en EMU), mise à l'échelle sans déformation et centrée."""
    zx, zy, zl, zh = zone
    echelle = min(zl / d.largeur, zh / d.hauteur, 14000.0)
    decal_x = zx + (zl - d.largeur * echelle) / 2
    decal_y = zy + (zh - d.hauteur * echelle) / 2
    px = lambda v: Emu(int(decal_x + v * echelle))  # noqa: E731
    py = lambda v: Emu(int(decal_y + v * echelle))  # noqa: E731
    pl = lambda v: Emu(max(int(v * echelle), 1))  # noqa: E731
    # 1 unité de disposition = `echelle` EMU : la taille des polices suit, bornée pour rester lisible.
    pt_nom = max(8, min(14, round(echelle * 13 / 12700)))
    pt_petit = max(6, min(10, round(echelle * 9 / 12700)))

    if d.perimetre is not None:
        p = d.perimetre
        cadre = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, px(p.x), py(p.y), pl(p.l), pl(p.h))
        cadre.fill.background()
        cadre.line.color.rgb = DISCRET
        cadre.line.dash_style = MSO_LINE.DASH
        cadre.line.width = Pt(1.25)
        cadre.shadow.inherit = False
        sans_style(cadre)
        tf = cadre.text_frame
        tf.vertical_anchor = MSO_ANCHOR.TOP
        tf.paragraphs[0].alignment = PP_ALIGN.LEFT
        tf.paragraphs[0].text = traduire(langue, "texte", "perimetre")
        for run in tf.paragraphs[0].runs:
            run.font.size = Pt(pt_petit + 1)
            run.font.bold = True
            run.font.color.rgb = DISCRET

    for n in d.noeuds:
        fond, texte = COULEURS.get(n.type, COULEURS["externe"])
        forme = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, px(n.x), py(n.y), pl(n.l), pl(n.h))
        forme.fill.solid()
        forme.fill.fore_color.rgb = fond
        forme.line.color.rgb = ACCENT if n.type in ("personne", "base") else DISCRET
        forme.line.width = Pt(1)
        forme.shadow.inherit = False
        sans_style(forme)
        forme.name = f"element-{n.cle}"
        tf = forme.text_frame
        tf.word_wrap = True
        tf.vertical_anchor = MSO_ANCHOR.MIDDLE
        lignes = [(propre(n.nom), pt_nom, True)]
        if n.description:
            lignes.append((propre(n.description), pt_petit, False))
        if n.technologies:
            lignes.append((propre(n.technologies), max(pt_petit - 1, 6), False))
        lignes.append((f"[{traduire(langue, 'type_element', n.type)}]", pt_petit, False))
        for i, (ligne, taille, gras) in enumerate(lignes):
            para = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
            para.alignment = PP_ALIGN.CENTER
            para.text = ligne
            for run in para.runs:
                run.font.size = Pt(taille)
                run.font.bold = gras
                run.font.color.rgb = texte

    for lien in d.liens:
        # Avec un point de passage : deux segments, la flèche est sur le second.
        etapes = [(lien.x1, lien.y1), *([(lien.via.x, lien.via.y)] if lien.via else []), (lien.x2, lien.y2)]
        for i in range(len(etapes) - 1):
            (ax, ay), (bx, by) = etapes[i], etapes[i + 1]
            c = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, px(ax), py(ay), px(bx), py(by))
            c.line.color.rgb = ENCRE
            c.line.width = Pt(1.25)
            sans_style(c)
            c.name = f"relation-{lien.de}-{lien.vers}"
            if i == len(etapes) - 2:
                _fleche(c)
        texte = propre(lien.libelle) + (f" [{propre(lien.technologie)}]" if lien.technologie else "")
        largeur = Emu(int(len(texte) * pt_petit * 6350 * 0.6) + int(CM * 0.3))
        etiquette = slide.shapes.add_textbox(Emu(int(px(lien.lx) - largeur / 2)), Emu(int(py(lien.ly) - CM * 0.3)), largeur, Emu(int(CM * 0.6)))
        etiquette.fill.solid()
        etiquette.fill.fore_color.rgb = BLANC
        tf = etiquette.text_frame
        tf.word_wrap = True
        tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
        tf.paragraphs[0].alignment = PP_ALIGN.CENTER
        tf.paragraphs[0].text = texte
        for run in tf.paragraphs[0].runs:
            run.font.size = Pt(pt_petit)
            run.font.color.rgb = ENCRE


def zone_pleine_page(prs) -> tuple[int, int, int, int]:  # type: ignore[no-untyped-def]
    marge = int(1.2 * CM)
    haut = int(3.4 * CM)
    return marge, haut, int(prs.slide_width) - 2 * marge, int(prs.slide_height) - haut - marge


def schema_pptx(demande: DemandeSchema) -> bytes:
    prs = gabarits.ouvrir(demande.langue, demande.client)
    slide = _nouvelle(prs, propre(demande.titre))
    dessiner(slide, demande.disposition, demande.langue, zone_pleine_page(prs))
    return _octets(prs)


