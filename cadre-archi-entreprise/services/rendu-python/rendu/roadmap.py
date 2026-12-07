"""Export pptx de la roadmap : une diapositive paysage par vue (simplifiée, dépendances), en formes natives modifiables.

Les faits (barres, rangs, badges, losanges, correspondances, écarts, matrice, phrases) sont **calculés par le code** de l'API et reçus tels
quels : le service ne fait que dessiner, aucune narration, aucune IA. L'état de la roadmap figure sur chaque diapositive (RG-SCN-03).
"""

import re
from collections.abc import Callable

from pptx.dml.color import RGBColor
from pptx.enum.dml import MSO_LINE
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.presentation import Presentation as Prs
from pptx.slide import Slide
from pptx.util import Emu, Pt

from . import gabarits
from .libelles import traduire
from .modeles import BandeRoadmap, BarreRoadmap, CapaBande, CapaciteRoadmap, CorrespondanceRoadmap, DemandeRoadmap, InsightRoadmap, InsightsRoadmap
from .schemas import propre
from .slides import ACCENT, CM, DISCRET, ENCRE, _nouvelle, _octets, _zone

BLANC = RGBColor(0xFF, 0xFF, 0xFF)
ROUGE = RGBColor(0xC9, 0x3C, 0x3C)
VERT = RGBColor(0x1F, 0x9D, 0x55)
ORANGE = RGBColor(0xE0, 0x8A, 0x00)
GRILLE = RGBColor(0xE3, 0xE6, 0xEC)
ENTETE = RGBColor(0xEE, 0xF1, 0xFB)
# Teintes d'origine (le rang dans le paramétrage choisit la teinte ; 0 : inconnue) et de portefeuille : mêmes valeurs que le thème clair.
ORIGINES = [RGBColor(0x8A, 0x93, 0xA3), RGBColor(0x2F, 0x5B, 0xEA), RGBColor(0x7A, 0x5A, 0xCF), RGBColor(0x5D, 0x66, 0x78), RGBColor(0xCC, 0x74, 0x14), RGBColor(0x1F, 0x8A, 0x63), RGBColor(0x0E, 0x8F, 0x8F)]
PORTEFEUILLES = [RGBColor(0x8A, 0x93, 0xA3), RGBColor(0x2F, 0x5B, 0xEA), RGBColor(0x5D, 0x66, 0x78), RGBColor(0xB9, 0x77, 0x0E), RGBColor(0x1F, 0x8A, 0x63), RGBColor(0x7A, 0x5A, 0xCF), RGBColor(0x0E, 0x8F, 0x8F)]
TON = {"officielle": VERT, "simulee": ORANGE, "non_arbitree": ORANGE}
MAX_LIGNES_TABLE = 7
LIGNE_TABLE = 0.6


def _t(langue: str, code: str) -> str:
    return traduire(langue, "texte", code)


def _clair(c: RGBColor, part: float = 0.85) -> RGBColor:
    """Teinte éclaircie (mélange avec du blanc) : fond d'une barre, la bordure garde la teinte pleine."""
    return RGBColor(*(int(v + (255 - v) * part) for v in (c[0], c[1], c[2])))


def _trimestre(q: str) -> str:
    """`2028-T2` → `T2 2028` (affichage des phrases et des étiquettes)."""
    m = re.fullmatch(r"(\d{4})-T([1-4])", q)
    return f"T{m.group(2)} {m.group(1)}" if m else q


def _index(q: str) -> int:
    return int(q[:4]) * 4 + int(q[6]) - 1


class _Sur(dict):  # type: ignore[type-arg]
    def __missing__(self, cle: str) -> str:
        return ""


def phrase(insight: InsightRoadmap, langue: str) -> str:
    """Phrase d'un insight : le modèle est dans les libellés, les paramètres sont ceux de l'API. Un code inconnu s'affiche tel quel."""
    code = insight.code
    p = insight.params
    n = p.get("n")
    if n == 1 and f"{code}_un" in _libelles(langue):
        code = f"{code}_un"
    if code == "roadmap_non_arbitres" and isinstance(p.get("portefeuilles"), list) and len(p["portefeuilles"]) > 1:
        code = "roadmap_non_arbitres_pl"
    modele = _libelles(langue).get(code)
    if modele is None:
        return insight.code
    valeurs = _Sur()
    for cle, v in p.items():
        if isinstance(v, list):
            valeurs[cle] = ", ".join(_trimestre(propre(x)) for x in v)
        elif isinstance(v, str):
            valeurs[cle] = _trimestre(propre(v))
        else:
            valeurs[cle] = v
    return modele.format_map(valeurs)


def _libelles(langue: str) -> dict[str, str]:
    from .libelles import libelles

    return libelles(langue).get("insight_roadmap", {})


def _texte(forme, lignes: list[tuple[str, int, bool, RGBColor]], ancre: MSO_ANCHOR = MSO_ANCHOR.MIDDLE, alignement: PP_ALIGN = PP_ALIGN.LEFT) -> None:  # type: ignore[no-untyped-def]
    cadre = forme.text_frame
    cadre.word_wrap = True
    cadre.vertical_anchor = ancre
    cadre.margin_left = cadre.margin_right = Emu(int(0.08 * CM))
    cadre.margin_top = cadre.margin_bottom = Emu(0)
    for i, (texte, taille, gras, couleur) in enumerate(lignes):
        p = cadre.paragraphs[0] if i == 0 else cadre.add_paragraph()
        p.alignment = alignement
        p.text = texte
        for run in p.runs:
            run.font.size = Pt(taille)
            run.font.bold = gras
            run.font.color.rgb = couleur


def _etiquette(slide: Slide, x: int, y: int, w: int, h: int, texte: str, taille: int = 8, couleur: RGBColor = ENCRE, gras: bool = False, alignement: PP_ALIGN = PP_ALIGN.LEFT) -> None:
    boite = slide.shapes.add_textbox(Emu(x), Emu(y), Emu(w), Emu(h))
    _texte(boite, [(propre(texte), taille, gras, couleur)], MSO_ANCHOR.MIDDLE, alignement)


def _coupe(texte: str, largeur: int, taille: int) -> str:
    """Texte coupé avec « … » pour tenir dans `largeur` (EMU) à `taille` pt (≈ 0,5 × la taille en largeur moyenne de caractère)."""
    maximum = max(int(largeur / (taille * 12700 * 0.52)), 3)
    return texte if len(texte) <= maximum else texte[: maximum - 1].rstrip() + "…"


def _ligne(slide: Slide, x1: int, y1: int, x2: int, y2: int, couleur: RGBColor, largeur: float, pointille: bool = False, nom: str = ""):  # type: ignore[no-untyped-def]
    c = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Emu(x1), Emu(y1), Emu(x2), Emu(y2))
    # Sans le style du thème (ombre et reflets de l'objet par défaut) : une ligne nette, couleur et épaisseur posées ici.
    style = c._element.find(qn("p:style"))
    if style is not None:
        c._element.remove(style)
    c.line.color.rgb = couleur
    c.line.width = Pt(largeur)
    if pointille:
        c.line.dash_style = MSO_LINE.DASH
    if nom:
        c.name = nom
    return c


def _titre_compact(slide: Slide, texte: str, largeur: int) -> None:
    titre = slide.shapes.title
    if titre is None:
        return
    titre.text = texte
    titre.left, titre.top, titre.width, titre.height = Emu(int(1.0 * CM)), Emu(int(0.35 * CM)), Emu(largeur - int(2.0 * CM)), Emu(int(1.3 * CM))
    for p in titre.text_frame.paragraphs:
        for run in p.runs:
            run.font.size = Pt(20)


def _entete(slide: Slide, d: DemandeRoadmap, largeur: int) -> None:
    """État de la roadmap (RG-SCN-03), composition affichée, fenêtre, filtres et date de l'export : sur chaque diapositive."""
    l = d.langue
    marge = int(1.0 * CM)
    composition = " · ".join(
        f"{propre(c.libelle)} : " + (f"{propre(c.scenario or '')} ({traduire(l, 'statut_scenario', c.statut)})" if c.source == "scenario" else _t(l, "dates_initiatives" if c.source == "initiatives" else "dates_souhaitees"))
        for c in d.composition
    )
    etat = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Emu(marge), Emu(int(1.75 * CM)), Emu(int(4.6 * CM)), Emu(int(0.6 * CM)))
    etat.name = "etat-roadmap"
    etat.fill.solid()
    etat.fill.fore_color.rgb = _clair(TON[d.etat], 0.8)
    etat.line.color.rgb = TON[d.etat]
    etat.shadow.inherit = False
    _texte(etat, [(traduire(l, "etat_roadmap", d.etat), 10, True, ENCRE)], MSO_ANCHOR.MIDDLE, PP_ALIGN.CENTER)
    _etiquette(slide, marge + int(4.9 * CM), int(1.75 * CM), largeur - 2 * marge - int(4.9 * CM), int(0.6 * CM), _coupe(f"{_t(l, 'composition')} — {composition}", largeur - 2 * marge - int(4.9 * CM), 9), 9, ENCRE)
    infos = [_t(l, "figee_le").format(date=d.photographie.date), f"{d.fenetre.annee} – {d.fenetre.annee + 1}"]
    if d.filtres.origine:
        infos.append(_t(l, "filtre_origine").format(origine=traduire(l, "origine", d.filtres.origine)))
    if d.filtres.maturite:
        infos.append(_t(l, "filtre_maturite").format(maturite=traduire(l, "maturite", d.filtres.maturite)))
    _etiquette(slide, marge, int(2.4 * CM), largeur - 2 * marge, int(0.5 * CM), " · ".join(infos), 8, DISCRET)


Geometrie = tuple[int, int, int, int]  # x de la zone, largeur de la zone, y du corps, hauteur du corps


def _grille(slide: Slide, d: DemandeRoadmap, x0: int, largeur: int, y0: int) -> None:
    """Années, trimestres et séparateurs : 8 colonnes de trimestre sur 24 mois."""
    n = len(d.fenetre.trimestres)
    col = largeur // n
    for i in range(2):
        _etiquette(slide, x0 + i * 4 * col, y0, 4 * col, int(0.5 * CM), str(d.fenetre.annee + i), 9, ENCRE, True)
    for i, q in enumerate(d.fenetre.trimestres):
        cellule = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Emu(x0 + i * col), Emu(y0 + int(0.5 * CM)), Emu(col), Emu(int(0.45 * CM)))
        cellule.fill.solid()
        cellule.fill.fore_color.rgb = ENTETE
        cellule.line.color.rgb = BLANC
        cellule.shadow.inherit = False
        _texte(cellule, [(_t(d.langue, "trimestre_court").format(t=q[6]), 8, True, DISCRET)], MSO_ANCHOR.MIDDLE, PP_ALIGN.CENTER)


def _fond(slide: Slide, d: DemandeRoadmap, x0: int, largeur: int, y: int, hauteur: int) -> None:
    n = len(d.fenetre.trimestres)
    col = largeur // n
    for i in range(n + 1):
        _ligne(slide, x0 + i * col, y, x0 + i * col, y + hauteur, GRILLE, 0.5)


def _colonne(d: DemandeRoadmap, q: str, fin: bool = False) -> float | None:
    """Fraction (0 à 1) du début (ou de la fin) d'un trimestre dans la fenêtre ; `None` hors fenêtre."""
    x = _index(q) - _index(d.fenetre.trimestres[0]) + (1 if fin else 0)
    return None if x < 0 or x > len(d.fenetre.trimestres) else x / len(d.fenetre.trimestres)


def _legende_origines(slide: Slide, d: DemandeRoadmap, x: int, y: int) -> int:
    l = d.langue
    for i, code in enumerate(d.origines[:6]):
        pastille = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Emu(x), Emu(y + int(0.1 * CM)), Emu(int(0.28 * CM)), Emu(int(0.28 * CM)))
        pastille.fill.solid()
        pastille.fill.fore_color.rgb = ORIGINES[(i % 6) + 1]
        pastille.line.fill.background()
        pastille.shadow.inherit = False
        libelle = traduire(l, "origine", code)
        _etiquette(slide, x + int(0.35 * CM), y, int(3.2 * CM), int(0.5 * CM), libelle, 8)
        x += int(0.5 * CM) + int((len(libelle) * 0.17 + 0.5) * CM)
    return x


def _bandes_rangees(bandes: list[BandeRoadmap], lignes: Callable[[BandeRoadmap], int]) -> list[tuple[int, int]]:
    """Première rangée et nombre de rangées de chaque bande (au moins une)."""
    debut = 0
    sortie = []
    for b in bandes:
        n = max(1, lignes(b))
        sortie.append((debut, n))
        debut += n
    return sortie


def _etiquettes_bandes(slide: Slide, d: DemandeRoadmap, rangees: list[tuple[int, int]], marge: int, y: int, rh: int, largeur: int) -> None:
    l = d.langue
    for i, (b, (debut, n)) in enumerate(zip(d.bandes, rangees, strict=True)):
        if i > 0:
            _ligne(slide, marge, y + debut * rh, marge + largeur, y + debut * rh, GRILLE, 1.25)
        sous = f"{propre(b.scenario or '')}" if b.source == "scenario" else _t(l, "dates_initiatives" if b.source == "initiatives" else "dates_souhaitees")
        boite = slide.shapes.add_textbox(Emu(marge), Emu(y + debut * rh + int(0.05 * CM)), Emu(int(3.3 * CM)), Emu(n * rh))
        boite.name = f"bande-{b.code}"
        _texte(boite, [(propre(b.libelle), 10, True, ENCRE), (_coupe(sous, int(3.3 * CM), 8), 8, False, DISCRET)], MSO_ANCHOR.TOP)


def _simplifiee(prs: Prs, d: DemandeRoadmap) -> None:
    l = d.langue
    largeur = prs.slide_width
    marge = int(1.0 * CM)
    slide = _nouvelle(prs, f"{_t(l, 'roadmap')} · {_t(l, 'roadmap_simplifiee')}")
    _titre_compact(slide, f"{_t(l, 'roadmap')} · {_t(l, 'roadmap_simplifiee')}", largeur)
    _entete(slide, d, largeur)
    fin_legende = _legende_origines(slide, d, marge, int(3.0 * CM))
    glyphes = " · ".join(_t(l, c) for c in ("legende_pointille", "legende_nontenu", "legende_adherence", "legende_porte_franchie", "legende_porte_prevue"))
    _etiquette(slide, fin_legende + int(0.4 * CM), int(3.0 * CM), largeur - marge - fin_legende - int(0.4 * CM), int(0.5 * CM), glyphes, 8, DISCRET, alignement=PP_ALIGN.RIGHT)

    x0 = marge + int(3.5 * CM)
    zone = largeur - marge - x0
    _grille(slide, d, x0, zone, int(3.6 * CM))
    y = int(4.6 * CM)
    rangees = _bandes_rangees(d.bandes, lambda b: b.lignes)
    total = max(sum(n for _, n in rangees), 1)
    rh = min(int(1.0 * CM), int(10.2 * CM) // total)
    _fond(slide, d, x0, zone, y, total * rh)
    _etiquettes_bandes(slide, d, rangees, marge, y, rh, largeur - 2 * marge)
    if all(not b.barres for b in d.bandes):
        _etiquette(slide, x0, y + int(0.3 * CM), zone, int(0.7 * CM), _t(l, "aucune_initiative"), 10, DISCRET, alignement=PP_ALIGN.CENTER)
    n = len(d.fenetre.trimestres)
    taille = 8 if rh >= int(0.8 * CM) else 7
    for b, (debut, _) in zip(d.bandes, rangees, strict=True):
        for barre in b.barres:
            a = _colonne(d, barre.debut)
            f = _colonne(d, _fin_barre(barre), True)
            if barre.ligne < 0 or a is None and f is None:
                continue
            a = max(a if a is not None else 0.0, 0.0)
            f = min(f if f is not None else 1.0, 1.0)
            x = x0 + int(a * zone)
            w = max(int((f - a) * zone), int(0.3 * CM))
            yb = y + (debut + barre.ligne) * rh + int(rh * 0.1)
            _barre(slide, d, barre, x, yb, w, int(rh * 0.8), taille)
            for lo in barre.losanges:
                if lo.mois is None:
                    continue
                dd = int(0.3 * CM)
                losange = slide.shapes.add_shape(MSO_SHAPE.DIAMOND, Emu(x0 + int(lo.mois / (n * 3) * zone) - dd // 2), Emu(yb + int(rh * 0.8) - dd // 2), Emu(dd), Emu(dd))
                losange.name = f"losange-{barre.initiative}-{lo.porte}"
                losange.fill.solid()
                losange.fill.fore_color.rgb = ENCRE if lo.etat == "franchie" else BLANC
                losange.line.color.rgb = ENCRE
                losange.line.width = Pt(1)
                losange.shadow.inherit = False
    _lecture(slide, d, d.insights_simplifiee, int(15.4 * CM), largeur, "lecture_roadmap")


def _fin_barre(b: BarreRoadmap) -> str:
    i = _index(b.debut) + b.duree - 1
    return f"{i // 4}-T{i % 4 + 1}"


def _barre(slide: Slide, d: DemandeRoadmap, b: BarreRoadmap, x: int, y: int, w: int, h: int, taille: int) -> None:
    couleur = ORIGINES[b.rang_origine]
    forme = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Emu(x), Emu(y), Emu(w), Emu(h))
    forme.name = f"barre-{b.initiative}"
    forme.fill.solid()
    forme.fill.fore_color.rgb = _clair(couleur, 0.88 if b.pointille else 0.82)
    forme.line.color.rgb = ROUGE if b.non_tenu == "rouge" else ORANGE if b.non_tenu == "orange" else couleur
    forme.line.width = Pt(1.25)
    if b.pointille:
        forme.line.dash_style = MSO_LINE.DASH
    forme.shadow.inherit = False
    badges = (" ⛓" if b.non_tenu else "") + (" ⚠" if b.adherences > 0 else "")
    texte = f"{b.initiative} {propre(b.titre)}"
    _texte(forme, [(_coupe(texte, w - int(len(badges) * taille * 12700 * 0.8), taille) + badges, taille, False, ENCRE)])


def _lecture(slide: Slide, d: DemandeRoadmap, insights: InsightsRoadmap, y: int, largeur: int, titre: str) -> None:
    l = d.langue
    marge = int(1.0 * CM)
    lignes = [phrase(i, l) for i in [*insights.bandeau, *insights.lecture]]
    _zone(slide, marge, y, largeur - 2 * marge, int(0.6 * CM), [_t(l, titre)], 11, ACCENT, gras=True)
    _zone(slide, marge, y + int(0.65 * CM), largeur - 2 * marge, int(2.4 * CM), [f"• {_coupe(x, largeur - 2 * marge, 9)}" for x in lignes[:7]], 9)


def _dependances(prs: Prs, d: DemandeRoadmap) -> None:
    l = d.langue
    largeur = prs.slide_width
    marge = int(1.0 * CM)
    titre = f"{_t(l, 'roadmap')} · {_t(l, 'roadmap_dependances')}"
    slide = _nouvelle(prs, titre)
    _titre_compact(slide, titre, largeur)
    _entete(slide, d, largeur)
    # Légende : portefeuilles (teinte par rang), correspondance non tenue, tenue, date tenable.
    x = marge
    for i, b in enumerate(d.bandes):
        _ligne(slide, x, int(3.25 * CM), x + int(0.7 * CM), int(3.25 * CM), PORTEFEUILLES[(i % 6) + 1], 4)
        _etiquette(slide, x + int(0.8 * CM), int(3.0 * CM), int(3 * CM), int(0.5 * CM), b.libelle, 8)
        x += int((len(b.libelle) * 0.17 + 1.6) * CM)
    _ligne(slide, x, int(3.25 * CM), x + int(0.7 * CM), int(3.25 * CM), ROUGE, 2)
    _etiquette(slide, x + int(0.8 * CM), int(3.0 * CM), int(4 * CM), int(0.5 * CM), _t(l, "legende_non_tenue"), 8)
    x += int(4.4 * CM)
    _ligne(slide, x, int(3.25 * CM), x + int(0.7 * CM), int(3.25 * CM), VERT, 2, True)
    _etiquette(slide, x + int(0.8 * CM), int(3.0 * CM), int(4 * CM), int(0.5 * CM), _t(l, "legende_tenue"), 8)

    x0 = marge + int(3.5 * CM)
    zone = largeur - marge - x0
    _grille(slide, d, x0, zone, int(3.6 * CM))
    y = int(4.6 * CM)
    rangees = _bandes_rangees(d.bandes, lambda b: b.lignes_metro)
    total = max(sum(n for _, n in rangees), 1)
    rh = max(int(0.9 * CM), min(int(1.7 * CM), int(6.6 * CM) // total))
    _fond(slide, d, x0, zone, y, total * rh)
    _etiquettes_bandes(slide, d, rangees, marge, y, rh, largeur - 2 * marge)
    visibles = {}
    for i, (b, (debut, _)) in enumerate(zip(d.bandes, rangees, strict=True)):
        couleur = PORTEFEUILLES[(i % 6) + 1]
        for barre in b.barres:
            if barre.ligne_metro < 0:
                continue
            a = _colonne(d, barre.debut)
            f = _colonne(d, _fin_barre(barre), True)
            if a is None or f is None:
                continue
            yl = y + (debut + barre.ligne_metro) * rh + int(rh * 0.62)
            visibles[barre.initiative] = (x0 + int(a * zone), x0 + int(f * zone), yl)
            _etiquette(slide, x0 + int(a * zone), yl - int(rh * 0.55), max(int((f - a) * zone), int(2 * CM)), int(rh * 0.4), _coupe(f"{barre.initiative} {propre(barre.titre)}", int((f - a) * zone), 8), 8, ENCRE)
            _ligne(slide, x0 + int(a * zone), yl, x0 + int(f * zone), yl, couleur, 4, barre.pointille, f"troncon-{barre.initiative}")
            for cx, dia, nom in ((x0 + int(a * zone), 0.24, "depart"), (x0 + int(f * zone), 0.36, "station")):
                rond = slide.shapes.add_shape(MSO_SHAPE.OVAL, Emu(cx - int(dia * CM / 2)), Emu(yl - int(dia * CM / 2)), Emu(int(dia * CM)), Emu(int(dia * CM)))
                rond.name = f"{nom}-{barre.initiative}"
                rond.fill.solid()
                rond.fill.fore_color.rgb = BLANC
                rond.line.color.rgb = couleur
                rond.line.width = Pt(1.5)
                rond.shadow.inherit = False
    for c in d.correspondances:
        _correspondance(slide, d, c, visibles, rh, x0, zone)
    _tableaux(slide, d, largeur)


def _correspondance(slide: Slide, d: DemandeRoadmap, c: CorrespondanceRoadmap, visibles: dict[str, tuple[int, int, int]], rh: int, x0: int, zone: int) -> None:
    f = visibles.get(c.fournit)
    a = visibles.get(c.attend)
    if f is None or a is None:
        return
    l = d.langue
    x1, yf = f[1], f[2]
    x2, ya = a[0], a[2]
    nom = f"correspondance-{c.fournit}-{c.attend}"
    if c.etat == "non_tenue":
        # Jamais de flèche qui remonte le temps : un trait vertical à la livraison, un ruban d'écart et un cercle fantôme à la date tenable.
        _ligne(slide, x1, yf, x1, ya, ROUGE, 1.75, False, nom)
        tenable = _colonne(d, c.date_tenable) if c.date_tenable else None
        xt = x0 + int((tenable if tenable is not None else 0.0) * zone) if tenable is not None else x2 + int(zone / 8)
        ruban = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Emu(min(x2, xt)), Emu(ya + int(rh * 0.08)), Emu(max(abs(xt - x2), 1)), Emu(int(rh * 0.14)))
        ruban.name = f"ruban-{c.fournit}-{c.attend}"
        ruban.fill.solid()
        ruban.fill.fore_color.rgb = _clair(ROUGE, 0.75)
        ruban.line.fill.background()
        ruban.shadow.inherit = False
        _etiquette(slide, min(x2, xt), ya + int(rh * 0.2), int(7 * CM), int(rh * 0.3), _t(l, "ecart_mois").format(mois=c.ecart_mois or 0), 7, ROUGE)
        rond = slide.shapes.add_shape(MSO_SHAPE.OVAL, Emu(xt - int(0.18 * CM)), Emu(ya - int(0.18 * CM)), Emu(int(0.36 * CM)), Emu(int(0.36 * CM)))
        rond.name = f"fantome-{c.fournit}-{c.attend}"
        rond.fill.solid()
        rond.fill.fore_color.rgb = BLANC
        rond.line.color.rgb = ROUGE
        rond.line.width = Pt(1.25)
        rond.line.dash_style = MSO_LINE.ROUND_DOT
        rond.shadow.inherit = False
        if c.date_tenable:
            _etiquette(slide, xt + int(0.25 * CM), ya - int(rh * 0.5), int(4 * CM), int(rh * 0.3), _t(l, "tenable_le").format(trimestre=_trimestre(c.date_tenable)), 7, ROUGE)
        return
    ton = VERT if c.etat == "tenue" else DISCRET
    ym = yf + int(rh * 0.25) if abs(yf - ya) < rh // 2 else (ya - int(rh * 0.3) if ya > yf else ya + int(rh * 0.3))
    _ligne(slide, x1, yf, x1, ym, ton, 1.5, True, nom)
    _ligne(slide, x1, ym, x2, ym, ton, 1.5, True, nom)
    _ligne(slide, x2, ym, x2, ya, ton, 1.5, True, nom)
    if c.etat == "tenue" and c.marge_mois is not None:
        pastille = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Emu((x1 + x2) // 2 - int(1.1 * CM)), Emu(ym - int(0.22 * CM)), Emu(int(2.2 * CM)), Emu(int(0.44 * CM)))
        pastille.name = f"marge-{c.fournit}-{c.attend}"
        pastille.fill.solid()
        pastille.fill.fore_color.rgb = BLANC
        pastille.line.color.rgb = VERT
        pastille.shadow.inherit = False
        _texte(pastille, [(f"marge {_t(l, 'marge_mois').format(mois=c.marge_mois)}", 7, True, VERT)], MSO_ANCHOR.MIDDLE, PP_ALIGN.CENTER)


def _compact(table) -> None:  # type: ignore[no-untyped-def]
    """Tableau serré : police 8 pt, marges réduites, lignes de 0,55 cm (la hauteur réelle est ce que PowerPoint accorde à 8 pt)."""
    for ligne in table.rows:
        ligne.height = Emu(int(LIGNE_TABLE * CM))
        for cell in ligne.cells:
            cell.margin_top = cell.margin_bottom = Emu(int(0.05 * CM))
            for p in cell.text_frame.paragraphs:
                for run in p.runs:
                    run.font.size = Pt(8)


def _tableaux(slide: Slide, d: DemandeRoadmap, largeur: int) -> None:
    """Sous le plan : la liste des correspondances et la matrice des flux (qui attend qui), puis la lecture des dépendances."""
    l = d.langue
    marge = int(1.0 * CM)
    y = int(11.6 * CM)
    _zone(slide, marge, y, int(8 * CM), int(0.6 * CM), [_t(l, "correspondances")], 11, ACCENT, gras=True)
    if not d.correspondances:
        _zone(slide, marge, y + int(0.65 * CM), int(18 * CM), int(0.8 * CM), [_t(l, "aucune_correspondance")], 9, DISCRET)
    else:
        lignes = d.correspondances[:MAX_LIGNES_TABLE]
        entetes = [_t(l, "fournit"), _t(l, "attend"), traduire(l, "texte", "nature"), _t(l, "ecart")]
        largeur_table = int(19.5 * CM)
        table = slide.shapes.add_table(len(lignes) + 1, 4, Emu(marge), Emu(y + int(0.7 * CM)), Emu(largeur_table), Emu(int(LIGNE_TABLE * CM) * (len(lignes) + 1))).table
        for j, e in enumerate(entetes):
            table.cell(0, j).text = e
        for i, c in enumerate(lignes, start=1):
            ecart = _t(l, "ecart_mois").format(mois=c.ecart_mois or 0) if c.etat == "non_tenue" else (_t(l, "marge_mois").format(mois=c.marge_mois) if c.marge_mois is not None else "")
            for j, v in enumerate([
                f"{c.fournit} {propre(c.fournit_titre)}"[:42], f"{c.attend} {propre(c.attend_titre)}"[:42],
                f"{traduire(l, 'nature_dependance', c.nature)} · {traduire(l, 'criticite_dependance', c.criticite)}", ecart,
            ]):
                table.cell(i, j).text = v
        _compact(table)
        if len(d.correspondances) > MAX_LIGNES_TABLE:
            _zone(slide, marge, y + int(0.75 * CM) + int(LIGNE_TABLE * CM) * (len(lignes) + 1), int(8 * CM), int(0.5 * CM), [_t(l, "et_autres").format(n=len(d.correspondances) - MAX_LIGNES_TABLE)], 8, DISCRET)
    # Matrice des flux.
    xm = marge + int(20.3 * CM)
    _zone(slide, xm, y, largeur - xm - marge, int(0.6 * CM), [_t(l, "flux_entre")], 11, ACCENT, gras=True)
    codes = [(b.code, b.libelle) for b in d.bandes]
    cellules = {(c.fournit, c.attend): c for c in d.flux}
    if codes:
        table = slide.shapes.add_table(len(codes) + 1, len(codes) + 1, Emu(xm), Emu(y + int(0.7 * CM)), Emu(largeur - xm - marge), Emu(int(LIGNE_TABLE * CM) * (len(codes) + 1))).table
        for j, (_, lib) in enumerate(codes, start=1):
            table.cell(0, j).text = propre(lib)
        for i, (f, lib) in enumerate(codes, start=1):
            table.cell(i, 0).text = propre(lib)
            for j, (a, _) in enumerate(codes, start=1):
                c = cellules.get((f, a))
                table.cell(i, j).text = "—" if f == a else "0" if c is None else (f"{c.n} ✕" if c.non_tenues > 0 else f"{c.n} ✓" if c.tenues == c.n else str(c.n))
        _compact(table)
    centre = [i for i in d.insights_dependances.lecture if i.code == "flux_centre"]
    reste = [i for i in d.insights_dependances.lecture if i.code != "flux_centre"]
    lignes_lecture = [phrase(i, l) for i in [*d.insights_dependances.bandeau, *reste, *centre]]
    _zone(slide, xm, y + int(0.95 * CM) + int(LIGNE_TABLE * CM) * (len(codes) + 1), largeur - xm - marge, int(3 * CM), [f"• {_coupe(x, largeur - xm - marge, 8)}" for x in lignes_lecture[:6]], 8)


# --- Vue capacitaire (L4-E09-F03, extension Capacité) : la courbe de besoin face à la capacité, une bande par portefeuille ----------------

GRIS = RGBColor(0xC9, 0xCE, 0xD6)
OCCUPATION = {"vert": RGBColor(0x1F, 0x9D, 0x55), "orange": ORANGE, "rouge": ROUGE}


def _nombre(v: float) -> str:
    return f"{v:.1f}".rstrip("0").rstrip(".").replace(".", ",")


def _montant(v: float) -> str:
    """Montant en euros avec espaces de milliers (le service ne connaît pas la devise du client : prospectif, en euros)."""
    return f"{round(v):,}".replace(",", " ") + " €"


def _rect(slide: Slide, x: int, y: int, w: int, h: int, fond: RGBColor | None, nom: str = "", ligne: RGBColor | None = None, pointille: bool = False) -> None:
    r = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Emu(x), Emu(y), Emu(max(w, 1)), Emu(max(h, 1)))
    if nom:
        r.name = nom
    if fond is None:
        r.fill.background()
    else:
        r.fill.solid()
        r.fill.fore_color.rgb = fond
    if ligne is None:
        r.line.fill.background()
    else:
        r.line.color.rgb = ligne
        r.line.width = Pt(0.75)
        if pointille:
            r.line.dash_style = MSO_LINE.DASH
    r.shadow.inherit = False


def _bande_capacite(slide: Slide, d: DemandeRoadmap, b: CapaBande, rang: int, x0: int, zone: int, y: int, h: int, marge: int) -> None:
    """Une bande : étiquette à gauche, puis par trimestre le besoin (nominal utilisé, extension, hors capacité), la capacité engagée inoccupée et le plafond."""
    l = d.langue
    n = len(d.fenetre.trimestres)
    col = zone // n
    teinte = PORTEFEUILLES[(rang % 6) + 1]
    sous = propre(b.scenario or "") + f" ({traduire(l, 'statut_scenario', b.statut)})" if b.source == "scenario" else _t(l, "dates_initiatives" if b.source == "initiatives" else "dates_souhaitees")
    enveloppe = _t(l, "enveloppe_squads").format(n=b.enveloppe) if b.enveloppe is not None else _t(l, "enveloppe_inconnue")
    boite = slide.shapes.add_textbox(Emu(marge), Emu(y), Emu(int(3.3 * CM)), Emu(h))
    boite.name = f"capa-bande-{b.code}"
    _texte(boite, [(propre(b.libelle), 10, True, ENCRE), (_coupe(sous, int(3.3 * CM), 8), 8, False, DISCRET), (enveloppe, 8, False, DISCRET), (traduire(l, "verdict_capacite", b.verdict), 8, True, OCCUPATION["rouge" if b.verdict == "ne_rentre_pas" else "orange" if b.verdict == "etendu" else "vert"])], MSO_ANCHOR.TOP)
    haut = h - int(0.15 * CM)
    maximum = max([1.0, *[max(t.besoin, t.etendue) for t in b.trimestres]])
    echelle = haut / maximum
    base = y + haut
    index = {t.trimestre: t for t in b.trimestres}
    for i, q in enumerate(d.fenetre.trimestres):
        t = index.get(q)
        if t is None:
            continue
        x = x0 + i * col + int(col * 0.12)
        w = int(col * 0.76)
        utilise = min(t.besoin, t.nominal)
        extension = max(0.0, min(t.besoin, t.etendue) - t.nominal)
        if utilise > 0:
            _rect(slide, x, base - int(utilise * echelle), w, int(utilise * echelle), _clair(teinte, 0.55), f"capa-{b.code}-{q}-nominal", teinte)
        if t.nominal > t.besoin:
            _rect(slide, x, base - int(t.nominal * echelle), w, int((t.nominal - t.besoin) * echelle), GRIS, f"capa-{b.code}-{q}-inoccupe")
        if extension > 0:
            _rect(slide, x, base - int((t.nominal + extension) * echelle), w, int(extension * echelle), _clair(ORANGE, 0.5), f"capa-{b.code}-{q}-extension", ORANGE)
        if t.excedent > 0:
            _rect(slide, x, base - int((t.etendue + t.excedent) * echelle), w, int(t.excedent * echelle), ROUGE, f"capa-{b.code}-{q}-hors-capacite")
        if t.etendue > 0:
            _ligne(slide, x0 + i * col, base - int(t.etendue * echelle), x0 + (i + 1) * col, base - int(t.etendue * echelle), teinte, 1.0, True, f"capa-{b.code}-{q}-plafond")
    _ligne(slide, x0, base, x0 + zone, base, GRILLE, 0.75)


def _capacitaire(prs: Prs, d: DemandeRoadmap, c: CapaciteRoadmap) -> None:
    l = d.langue
    largeur = prs.slide_width
    marge = int(1.0 * CM)
    titre = f"{_t(l, 'roadmap')} · {_t(l, 'roadmap_capacitaire')}"
    slide = _nouvelle(prs, titre)
    _titre_compact(slide, titre, largeur)
    _entete(slide, d, largeur)
    p = c.parametres
    regles = _t(l, "regles_dimensionnement").format(nominal=p.dev_nominal, max=p.dev_max, mois=p.engagement_min_mois)
    _etiquette(slide, marge, int(2.9 * CM), largeur - 2 * marge, int(0.5 * CM), _coupe(regles, largeur - 2 * marge, 9), 9, ENCRE)
    resume = _t(l, "resume_capacitaire").format(squads=c.resume.squads, squads_an=_nombre(c.resume.squads_an), cout=_montant(c.resume.cout_total))
    _etiquette(slide, marge, int(3.4 * CM), largeur - 2 * marge, int(0.5 * CM), resume, 9, ENCRE, True)
    # Légende
    x = marge
    y = int(4.0 * CM)
    for code, couleur in (("legende_besoin", _clair(ACCENT, 0.55)), ("legende_extension", _clair(ORANGE, 0.5)), ("legende_inoccupe", GRIS), ("legende_hors_capacite", ROUGE)):
        _rect(slide, x, y + int(0.1 * CM), int(0.28 * CM), int(0.28 * CM), couleur)
        libelle = _t(l, code)
        _etiquette(slide, x + int(0.35 * CM), y, int(4.5 * CM), int(0.5 * CM), libelle, 8)
        x += int(0.55 * CM) + int((len(libelle) * 0.17 + 0.3) * CM)
    _etiquette(slide, x, y, largeur - marge - x, int(0.5 * CM), f"--- {_t(l, 'legende_plafond')}", 8, DISCRET)

    x0 = marge + int(3.5 * CM)
    zone = largeur - marge - x0
    _grille(slide, d, x0, zone, int(4.6 * CM))
    top = int(5.6 * CM)
    if not c.bandes:
        _etiquette(slide, x0, top + int(0.3 * CM), zone, int(0.7 * CM), _t(l, "aucune_capacite"), 10, DISCRET, alignement=PP_ALIGN.CENTER)
    nb = max(len(c.bandes), 1)
    h = min(int(2.4 * CM), int(6.4 * CM) // nb)
    for i, b in enumerate(c.bandes[:6]):
        yb = top + i * h
        if i > 0:
            _ligne(slide, marge, yb, marge + (largeur - 2 * marge), yb, GRILLE, 1.0)
        _bande_capacite(slide, d, b, i, x0, zone, yb + int(0.05 * CM), h - int(0.1 * CM), marge)
    _fond(slide, d, x0, zone, top, h * min(nb, 6))
    # Squads engagées ou proposées (barres d'engagement), en une ligne par portefeuille au-dessus de la lecture
    y_squads = top + h * min(nb, 6) + int(0.1 * CM)
    lignes_squads = []
    for b in c.bandes[:6]:
        morceaux = [_t(l, "squad_proposee" if s.etat == "proposee" else "squad_engagee").format(code=s.code, debut=s.debut, fin=s.fin_effective) for s in b.squads]
        morceaux += [_t(l, "nouvelle_proposee").format(nombre=n.nombre, debut=_trimestre(n.debut)) for n in b.nouvelles]
        if morceaux:
            lignes_squads.append(f"{propre(b.libelle)} — " + " · ".join(morceaux))
    if lignes_squads:
        _zone(slide, marge, y_squads, largeur - 2 * marge, int(1.3 * CM), [_coupe(x, largeur - 2 * marge, 8) for x in lignes_squads[:4]], 8, DISCRET)
    # Lecture du capacitaire, à gauche ; ressources transverses, à droite
    bas = int(13.5 * CM)
    moitie = (largeur - 3 * marge) // 2
    phrases = [phrase(i, l) for b in c.bandes for i in b.insights]
    _zone(slide, marge, bas, moitie, int(0.6 * CM), [_t(l, "lecture_capacitaire")], 11, ACCENT, gras=True)
    _zone(slide, marge, bas + int(0.65 * CM), moitie, int(3.6 * CM), [f"• {_coupe(x, moitie, 8)}" for x in phrases[:9]], 8)
    xt = marge + moitie + marge
    _zone(slide, xt, bas, moitie, int(0.6 * CM), [_t(l, "ressources_transverses")], 11, ACCENT, gras=True)
    equipes = c.transverse.equipes
    if not equipes:
        _zone(slide, xt, bas + int(0.65 * CM), moitie, int(0.7 * CM), [_t(l, "aucune_equipe_transverse")], 8, DISCRET)
        return
    lb = int(3.0 * CM)
    cw = (moitie - lb) // len(d.fenetre.trimestres)
    rh = int(0.55 * CM)
    for k, q in enumerate(d.fenetre.trimestres):
        _etiquette(slide, xt + lb + k * cw, bas + int(0.65 * CM), cw, rh, _trimestre(q), 7, DISCRET, alignement=PP_ALIGN.CENTER)
    for j, e in enumerate(equipes[:5]):
        yj = bas + int(0.65 * CM) + (j + 1) * rh
        _etiquette(slide, xt, yj, lb, rh, _coupe(propre(e.libelle), lb, 8), 8, ENCRE)
        par = {t.trimestre: t for t in e.trimestres}
        for k, q in enumerate(d.fenetre.trimestres):
            t = par.get(q)
            if t is None:
                continue
            cellule = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Emu(xt + lb + k * cw), Emu(yj), Emu(cw), Emu(rh))
            cellule.name = f"transverse-{e.code}-{q}"
            cellule.fill.solid()
            cellule.fill.fore_color.rgb = _clair(OCCUPATION[t.niveau], 0.6)
            cellule.line.color.rgb = BLANC
            cellule.shadow.inherit = False
            _texte(cellule, [("—" if t.occupation is None else f"{round(t.occupation * 100)} %", 7, True, ENCRE)], MSO_ANCHOR.MIDDLE, PP_ALIGN.CENTER)
    _etiquette(slide, xt, bas + int(0.65 * CM) + (min(len(equipes), 5) + 1) * rh, moitie, int(0.45 * CM), _t(l, "legende_transverse"), 7, DISCRET)


def roadmap_pptx(d: DemandeRoadmap) -> bytes:
    prs = gabarits.ouvrir(d.langue, d.client)
    if "simplifiee" in d.vues:
        _simplifiee(prs, d)
    if "dependances" in d.vues:
        _dependances(prs, d)
    if "capacitaire" in d.vues and d.capacite is not None:
        _capacitaire(prs, d, d.capacite)
    return _octets(prs)
