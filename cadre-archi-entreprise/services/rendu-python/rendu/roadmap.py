"""Export pptx de la roadmap, vision simple : une diapositive paysage, en formes natives modifiables.

Les faits (bandes, lignes, situations, badges, « À dater ») sont **calculés par le code** de l'API et reçus tels quels : le service ne fait que
dessiner, aucune narration, aucune IA. Une barre par ligne de l'écran, nommée `barre-<ID>`.
"""

import re

from pptx.dml.color import RGBColor
from pptx.enum.dml import MSO_LINE, MSO_PATTERN
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.presentation import Presentation as Prs
from pptx.slide import Slide
from pptx.util import Emu, Pt

from . import gabarits
from .libelles import traduire
from .modeles import BandeRoadmap, DemandeRoadmap, LigneRoadmap
from .schemas import propre
from .slides import CM, DISCRET, ENCRE, _nouvelle, _octets, _zone

BLANC = RGBColor(0xFF, 0xFF, 0xFF)
ROUGE = RGBColor(0xC9, 0x3C, 0x3C)
GRILLE = RGBColor(0xE3, 0xE6, 0xEC)
ENTETE = RGBColor(0xEE, 0xF1, 0xFB)
# Teintes de portefeuille (rang 0 : inconnue) : mêmes valeurs que le thème clair.
TEINTES = [RGBColor(0x8A, 0x93, 0xA3), RGBColor(0x2F, 0x5B, 0xEA), RGBColor(0x5D, 0x66, 0x78), RGBColor(0xB9, 0x77, 0x0E), RGBColor(0x1F, 0x8A, 0x63), RGBColor(0x7A, 0x5A, 0xCF), RGBColor(0x0E, 0x8F, 0x8F)]
MAX_A_DATER = 8


def _t(langue: str, code: str) -> str:
    return traduire(langue, "texte", code)


def _clair(c: RGBColor, part: float = 0.82) -> RGBColor:
    """Teinte éclaircie (mélange avec du blanc) : fond d'une barre, la bordure garde la teinte pleine."""
    return RGBColor(*(int(v + (255 - v) * part) for v in (c[0], c[1], c[2])))


def _index(q: str) -> int:
    return int(q[:4]) * 4 + int(q[6]) - 1


def _coupe(texte: str, largeur: int, taille: int) -> str:
    """Texte coupé avec « … » pour tenir dans `largeur` (EMU) à `taille` pt (≈ 0,52 × la taille en largeur moyenne de caractère)."""
    maximum = max(int(largeur / (taille * 12700 * 0.52)), 3)
    return texte if len(texte) <= maximum else texte[: maximum - 1].rstrip() + "…"


def _texte(forme, texte: str, taille: int, gras: bool = False, couleur: RGBColor = ENCRE, alignement: PP_ALIGN = PP_ALIGN.LEFT) -> None:  # type: ignore[no-untyped-def]
    cadre = forme.text_frame
    cadre.word_wrap = True
    cadre.vertical_anchor = MSO_ANCHOR.MIDDLE
    cadre.margin_left = cadre.margin_right = Emu(int(0.08 * CM))
    cadre.margin_top = cadre.margin_bottom = Emu(0)
    p = cadre.paragraphs[0]
    p.alignment = alignement
    p.text = propre(texte)
    for run in p.runs:
        run.font.size = Pt(taille)
        run.font.bold = gras
        run.font.color.rgb = couleur


def _etiquette(slide: Slide, x: int, y: int, w: int, h: int, texte: str, taille: int = 8, couleur: RGBColor = ENCRE, gras: bool = False, alignement: PP_ALIGN = PP_ALIGN.LEFT) -> None:
    _texte(slide.shapes.add_textbox(Emu(x), Emu(y), Emu(w), Emu(h)), texte, taille, gras, couleur, alignement)


def _trait(slide: Slide, x1: int, y1: int, x2: int, y2: int, couleur: RGBColor, largeur: float) -> None:
    c = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Emu(x1), Emu(y1), Emu(x2), Emu(y2))
    style = c._element.find(qn("p:style"))  # sans le style du thème : une ligne nette
    if style is not None:
        c._element.remove(style)
    c.line.color.rgb = couleur
    c.line.width = Pt(largeur)


def _titre(slide: Slide, texte: str, largeur: int) -> None:
    titre = slide.shapes.title
    if titre is None:
        return
    titre.text = texte
    titre.left, titre.top, titre.width, titre.height = Emu(int(1.0 * CM)), Emu(int(0.35 * CM)), Emu(largeur - int(2.0 * CM)), Emu(int(1.3 * CM))
    for p in titre.text_frame.paragraphs:
        for run in p.runs:
            run.font.size = Pt(20)


def _libelle_bande(b: BandeRoadmap, langue: str) -> str:
    if b.genre == "priorite":
        m = re.fullmatch(r"p(\d)", b.code or "")
        return _t(langue, "bande_priorite").format(n=m.group(1)) if m else (b.code or "")
    return b.libelle or b.code or _t(langue, "sans_portefeuille")


def _barre(slide: Slide, ligne: LigneRoadmap, x: int, y: int, w: int, h: int, couleur: RGBColor, taille: int, *, echantillon: bool = False) -> None:
    forme = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Emu(x), Emu(y), Emu(w), Emu(h))
    forme.name = f"barre-{ligne.initiative}"
    forme.shadow.inherit = False
    if ligne.situation == "projetee":
        forme.fill.patterned()
        forme.fill.pattern = MSO_PATTERN.WIDE_UPWARD_DIAGONAL
        forme.fill.fore_color.rgb = _clair(couleur, 0.55)
        forme.fill.back_color.rgb = BLANC
    else:
        forme.fill.solid()
        forme.fill.fore_color.rgb = _clair(couleur, 0.93 if ligne.situation == "non_retenue" else 0.82)
    forme.line.color.rgb = couleur
    forme.line.width = Pt(1.25)
    if ligne.situation == "non_retenue":
        forme.line.dash_style = MSO_LINE.DASH
    if echantillon:
        return  # Échantillon de légende : la teinte et le motif seuls, aucun texte de gabarit.
    badge = " ⛓" if ligne.dependances_non_tenues > 0 else ""
    texte = _coupe(f"{ligne.initiative} {propre(ligne.titre)}", w - int(len(badge) * taille * 12700 * 0.8), taille) + badge
    _texte(forme, texte, taille)
    if ligne.dependances_non_tenues > 0:
        pastille = slide.shapes.add_shape(MSO_SHAPE.OVAL, Emu(x + w - int(0.28 * CM)), Emu(y - int(0.08 * CM)), Emu(int(0.36 * CM)), Emu(int(0.36 * CM)))
        pastille.name = f"dependances-{ligne.initiative}"
        pastille.fill.solid()
        pastille.fill.fore_color.rgb = ROUGE
        pastille.line.fill.background()
        pastille.shadow.inherit = False
        _texte(pastille, str(ligne.dependances_non_tenues), 7, True, BLANC, PP_ALIGN.CENTER)
        pastille.text_frame.margin_left = pastille.text_frame.margin_right = Emu(0)


def _legende(slide: Slide, langue: str, x: int, y: int) -> None:
    for code, situation in (("legende_retenue", "retenue"), ("legende_projetee", "projetee"), ("legende_non_retenue", "non_retenue")):
        echantillon = LigneRoadmap(initiative="XXX-0", titre="x", teinte=1, debut="2000-T1", duree=1, situation=situation)  # type: ignore[arg-type]
        _barre(slide, echantillon, x, y + int(0.1 * CM), int(0.9 * CM), int(0.35 * CM), TEINTES[1], 6, echantillon=True)
        slide.shapes[-1].name = f"legende-{situation}"
        _etiquette(slide, x + int(1.0 * CM), y, int(3.6 * CM), int(0.55 * CM), _t(langue, code), 8, DISCRET)
        x += int(4.7 * CM)
    _etiquette(slide, x, y, int(5 * CM), int(0.55 * CM), _t(langue, "legende_dependances"), 8, DISCRET)


def _a_dater(slide: Slide, d: DemandeRoadmap, y: int, largeur: int) -> None:
    l = d.langue
    marge = int(1.0 * CM)
    lignes = []
    for a in d.a_dater[:MAX_A_DATER]:
        souhait = _t(l, "souhaitee").format(date=a.date_souhaitee) if a.date_souhaitee else _t(l, "sans_date_souhaitee")
        lignes.append(f"• {_coupe(f'{a.initiative} {propre(a.titre)}', largeur - 2 * marge - int(8 * CM), 9)}" + f" ({propre(a.portefeuille) if a.portefeuille else _t(l, 'sans_portefeuille')})" + f" · {souhait}")
    if len(d.a_dater) > MAX_A_DATER:
        lignes.append(f"… +{len(d.a_dater) - MAX_A_DATER}")
    _zone(slide, marge, y, largeur - 2 * marge, int(0.6 * CM), [f"{_t(l, 'a_dater')} ({len(d.a_dater)})"], 11, ENCRE, gras=True)
    _zone(slide, marge, y + int(0.65 * CM), largeur - 2 * marge, int(0.45 * CM) * max(len(lignes), 1), lignes, 9)


def _simple(prs: Prs, d: DemandeRoadmap) -> None:
    l = d.langue
    largeur = prs.slide_width
    marge = int(1.0 * CM)
    titre = _t(l, "titre_roadmap_exercice").format(exercice=d.exercice) if d.exercice is not None else _t(l, "titre_roadmap")
    slide = _nouvelle(prs, titre)
    _titre(slide, titre, largeur)
    _etiquette(slide, marge, int(1.75 * CM), largeur - 2 * marge, int(0.5 * CM), _t(l, "export_du").format(date=d.photographie.date), 8, DISCRET)
    _legende(slide, l, marge, int(2.3 * CM))

    x0 = marge + int(3.5 * CM)
    zone = largeur - marge - x0
    n = len(d.fenetre.trimestres)
    col = zone // n
    debut = _index(d.fenetre.trimestres[0])
    y0 = int(3.0 * CM)
    for i, q in enumerate(d.fenetre.trimestres):
        cellule = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Emu(x0 + i * col), Emu(y0), Emu(col), Emu(int(0.5 * CM)))
        cellule.fill.solid()
        cellule.fill.fore_color.rgb = ENTETE
        cellule.line.color.rgb = BLANC
        cellule.shadow.inherit = False
        _texte(cellule, f"{_t(l, 'trimestre_court').format(t=q[6])} {q[:4]}", 8, True, DISCRET, PP_ALIGN.CENTER)

    y = y0 + int(0.6 * CM)
    total = max(sum(max(len(b.lignes), 1) for b in d.bandes), 1)
    rh = min(int(0.9 * CM), int(9.0 * CM) // total)
    taille = 8 if rh >= int(0.7 * CM) else 6
    for i in range(n + 1):
        _trait(slide, x0 + i * col, y, x0 + i * col, y + total * rh, GRILLE, 0.5)
    rang = 0
    for b in d.bandes:
        if rang:
            _trait(slide, marge, y + rang * rh, marge + zone + int(3.5 * CM), y + rang * rh, GRILLE, 1.25)
        etiquette = slide.shapes.add_textbox(Emu(marge), Emu(y + rang * rh), Emu(int(3.4 * CM)), Emu(rh))
        etiquette.name = f"bande-{b.code or b.genre}"
        _texte(etiquette, _coupe(_libelle_bande(b, l), int(3.4 * CM), 10), 10, True)
        teinte = TEINTES[max((b.lignes[0].teinte if b.lignes else 0), 0)]
        for k, ligne in enumerate(b.lignes):
            a = max(_index(ligne.debut) - debut, 0)
            f = min(_index(ligne.debut) + ligne.duree - debut, n)
            if f > a:
                _barre(slide, ligne, x0 + a * col, y + (rang + k) * rh + int(rh * 0.1), max((f - a) * col, int(0.3 * CM)), int(rh * 0.8), TEINTES[ligne.teinte] if ligne.teinte else teinte, taille)
        rang += max(len(b.lignes), 1)
    if not any(b.lignes for b in d.bandes):
        _etiquette(slide, x0, y + int(0.3 * CM), zone, int(0.7 * CM), _t(l, "aucune_initiative"), 10, DISCRET, alignement=PP_ALIGN.CENTER)
    if d.a_dater:
        _a_dater(slide, d, y + total * rh + int(0.4 * CM), largeur)


def roadmap_pptx(d: DemandeRoadmap) -> bytes:
    prs = gabarits.ouvrir(d.langue, d.client)
    _simple(prs, d)
    return _octets(prs)
