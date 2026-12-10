"""Slide libre du deck de la porte B : titre, deux colonnes de blocs (texte, puces, citation, faits, tableau, graphique). Les valeurs sont déjà posées par le code."""

import copy
import math
import re

from pptx.dml.color import RGBColor
from pptx.enum.dml import MSO_LINE
from pptx.chart.data import CategoryChartData
from pptx.enum.chart import XL_CHART_TYPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.slide import Slide
from pptx.util import Emu, Pt

from .charte import BLANC, BLEU, CM, DISCRET, ENCRE, FILET, FOND_NOTE, barre, couper, ecrire, filet, forme, largeur_texte, ton, zone
from .libelles import traduire
from .modeles_deck import Bloc

VIOLET = RGBColor.from_string("7C55C0")
VIOLET_CLAIR = RGBColor.from_string("B9A0E3")


def _lignes(texte: str, largeur: int, pt: float) -> int:
    """Nombre de lignes estimé d'un texte dans `largeur` EMU (au moins une)."""
    par_ligne = max(int(largeur / max(largeur_texte("n", pt), 1)), 1)
    return sum(max(math.ceil(len(p) / par_ligne), 1) for p in (texte.splitlines() or [""]))


def etiquette_assistant(slide: Slide, x: int, y: int, texte: str) -> None:
    """Étiquette violette posée sur le bord haut d'un cadre rédigé par l'assistant."""
    w = largeur_texte(texte, 10, True) + int(0.7 * CM)
    f = forme(slide, x + int(0.4 * CM), y - int(0.3 * CM), w, int(0.6 * CM), VIOLET, rond=0.5, nom="etiquette-assistant")
    ecrire(f, texte, pt=10, couleur=BLANC, gras=True, align=PP_ALIGN.CENTER, marges=(0.05, 0))


_GRAS = re.compile(r"\*\*(.+?)\*\*")


def gras_markdown(boite) -> None:  # type: ignore[no-untyped-def]
    """Le récit est en markdown simple : `**texte**` devient un passage en gras (le reste du run est gardé), les marqueurs disparaissent."""
    for p in boite.text_frame.paragraphs:
        for run in list(p.runs):
            texte = run.text
            if "**" not in texte:
                continue
            morceaux = _GRAS.split(texte)  # pair : normal, impair : gras
            run.text = morceaux[0]
            precedent = run._r  # noqa: SLF001
            for i, morceau in enumerate(morceaux[1:], start=1):
                if not morceau:
                    continue
                r = copy.deepcopy(run._r)  # noqa: SLF001
                precedent.addnext(r)
                precedent = r
                nouveau = type(run)(r, p)
                nouveau.text = morceau
                nouveau.font.bold = True if i % 2 == 1 else run.font.bold
            # Marqueurs orphelins (texte coupé) : jamais affichés.
            for r in p.runs:
                r.text = r.text.replace("**", "")


def cadre_assistant(slide: Slide, x: int, y: int, w: int, lignes: list[tuple[str, bool]], etiquette: str, pt: float = 13, couleur: RGBColor = ENCRE, h: int | None = None) -> int:
    """Cadre en pointillés violets qui porte un texte de l'assistant. `lignes` : (texte, gras). Renvoie le y de fin."""
    interieur = w - int(0.9 * CM)
    n = sum(_lignes(t, interieur, pt) for t, _ in lignes)
    hauteur = h if h is not None else int(n * pt * 12700 * 1.35) + int(0.9 * CM)
    f = forme(slide, x, y, w, hauteur, None, VIOLET_CLAIR, rond=0.06, nom="cadre-assistant")
    f.line.dash_style = MSO_LINE.DASH
    f.line.width = Pt(1.25)
    boite = zone(slide, x + int(0.3 * CM), y + int(0.3 * CM), w - int(0.6 * CM), hauteur - int(0.4 * CM), [(t, pt, couleur, g) for t, g in lignes], ancre=MSO_ANCHOR.TOP)
    gras_markdown(boite)
    etiquette_assistant(slide, x, y, etiquette)
    return y + hauteur


def origine(slide: Slide, x: int, y: int, code: str, langue: str) -> int:
    """Petite étiquette bleue d'origine d'un fait (de quelle lecture il vient). Renvoie sa largeur."""
    texte = traduire(langue, "deck_origine", code)
    w = largeur_texte(texte, 9, True) + int(0.5 * CM)
    f = forme(slide, x, y, w, int(0.5 * CM), RGBColor.from_string("DCEAF2"), rond=0.3)
    ecrire(f, texte, pt=9, couleur=BLEU, gras=True, align=PP_ALIGN.CENTER, marges=(0.03, 0))
    return w


def valeur_texte(v: str | int | float | None) -> str:
    if v is None:
        return "—"
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return f"{v:,}".replace(",", " ") if isinstance(v, (int, float)) else str(v)


def lignes_faits(slide: Slide, x: int, y: int, w: int, lignes, langue: str, titre: str | None = None, pt: float = 12) -> int:  # type: ignore[no-untyped-def]
    """Carte de lignes « libellé · valeur · origine » ; renvoie le y de fin."""
    h_ligne = int(1.0 * CM)
    hauteur = (int(0.9 * CM) if titre else int(0.3 * CM)) + h_ligne * len(lignes) + int(0.2 * CM)
    forme(slide, x, y, w, hauteur, FOND_NOTE, rond=0.04, nom="carte-faits")
    cur = y + int(0.2 * CM)
    if titre:
        zone(slide, x + int(0.3 * CM), cur, w - int(0.6 * CM), int(0.7 * CM), [(titre, pt + 2, ENCRE, True)])
        cur += int(0.8 * CM)
    for ligne in lignes:
        zone(slide, x + int(0.3 * CM), cur, int(w * 0.45), h_ligne, couper(ligne.libelle, int(w * 0.45), pt), pt=pt)
        o = largeur_texte(traduire(langue, "deck_origine", ligne.origine), 9, True) + int(0.5 * CM)
        zone(slide, x + int(w * 0.45), cur, w - int(w * 0.45) - o - int(0.5 * CM), h_ligne, couper(valeur_texte(ligne.valeur), w - int(w * 0.45) - o - int(0.6 * CM), pt, gras=True), pt=pt, gras=True, align=PP_ALIGN.RIGHT)
        origine(slide, x + w - o - int(0.3 * CM), cur + int(0.25 * CM), ligne.origine, langue)
        filet(slide, x + int(0.3 * CM), cur + h_ligne, x + w - int(0.3 * CM), cur + h_ligne)
        cur += h_ligne
    return y + hauteur


def citation(slide: Slide, x: int, y: int, w: int, texte: str, code_origine: str, langue: str) -> int:
    n = _lignes(texte, w - int(1.2 * CM), 13)
    h = int(n * 13 * 12700 * 1.35) + int(1.5 * CM)
    forme(slide, x, y, w, h, FOND_NOTE, rond=0.04)
    forme(slide, x + int(0.3 * CM), y + int(0.3 * CM), int(0.12 * CM), h - int(0.6 * CM), ton("orange"))
    zone(slide, x + int(0.7 * CM), y + int(0.2 * CM), w - int(1.0 * CM), h - int(0.8 * CM), f"« {texte} »", pt=13, ancre=MSO_ANCHOR.TOP)
    origine(slide, x + int(0.7 * CM), y + h - int(0.65 * CM), code_origine, langue)
    return y + h


def graphique(slide: Slide, x: int, y: int, w: int, b, langue: str) -> int:  # type: ignore[no-untyped-def]
    h = int(5.5 * CM)
    if b.forme == "jauge":
        forme(slide, x, y, w, int(0.9 * CM) + int(1.1 * CM) * len(b.points), FOND_NOTE, rond=0.04)
        maxi = max((p.valeur for p in b.points), default=1) or 1
        cur = y + int(0.3 * CM)
        for p in b.points:
            zone(slide, x + int(0.3 * CM), cur, int(w * 0.4), int(0.8 * CM), couper(p.libelle, int(w * 0.4), 12), pt=12)
            barre(slide, x + int(w * 0.42), cur + int(0.3 * CM), int(w * 0.4), max(p.valeur, 0) / maxi, "bleu")
            zone(slide, x + int(w * 0.84), cur, int(w * 0.14), int(0.8 * CM), valeur_texte(p.valeur), pt=12, gras=True, align=PP_ALIGN.RIGHT)
            cur += int(1.1 * CM)
        return cur + int(0.3 * CM)
    donnees = CategoryChartData()
    donnees.categories = [p.libelle for p in b.points]
    donnees.add_series("", [p.valeur for p in b.points])
    type_graphique = XL_CHART_TYPE.LINE_MARKERS if b.forme == "courbes" else XL_CHART_TYPE.COLUMN_CLUSTERED
    g = slide.shapes.add_chart(type_graphique, Emu(int(x)), Emu(int(y)), Emu(int(w)), Emu(h), donnees).chart
    g.has_legend = False
    g.has_title = False
    g.font.size = Pt(10)
    g.font.color.rgb = DISCRET
    g.value_axis.major_gridlines.format.line.color.rgb = FILET
    serie = g.plots[0].series[0]
    if b.forme == "courbes":
        serie.format.line.color.rgb = BLEU
        serie.smooth = False
    else:
        serie.format.fill.solid()
        serie.format.fill.fore_color.rgb = BLEU
    return y + h


def dessiner_blocs(slide: Slide, blocs: list[Bloc], x: int, y: int, w: int, langue: str, etiquette: str) -> int:
    """Empile les blocs d'une colonne ; renvoie le y de fin. Les textes de l'assistant sont dans un cadre étiqueté, les faits dans des cartes d'origine."""
    cur = y
    for b in blocs:
        cur += int(0.5 * CM) if cur > y else 0
        if b.type == "texte":
            lignes = ([(b.titre, True)] if b.titre else []) + [(b.contenu, False)]
            cur = cadre_assistant(slide, x, cur + int(0.3 * CM), w, lignes, etiquette)
        elif b.type == "puces":
            lignes = ([(b.titre, True)] if b.titre else []) + [(f"• {p}", False) for p in b.puces]
            cur = cadre_assistant(slide, x, cur + int(0.3 * CM), w, lignes, etiquette)
        elif b.type == "citation":
            cur = citation(slide, x, cur, w, b.texte, b.origine, langue)
        elif b.type in ("faits", "tableau"):
            cur = lignes_faits(slide, x, cur, w, b.lignes, langue, getattr(b, "titre", None))
        else:
            cur = graphique(slide, x, cur, w, b, langue)
    return cur
