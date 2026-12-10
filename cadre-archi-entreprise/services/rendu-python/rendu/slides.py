"""Construction des slides : le code ne pose que des zones de texte, la charte est dans le gabarit."""

import re
from io import BytesIO

from pptx.dml.color import RGBColor
from pptx.enum.text import MSO_ANCHOR
from pptx.presentation import Presentation as Prs
from pptx.slide import Slide
from pptx.util import Emu, Pt

from . import charte, gabarits
from .libelles import traduire
from .modeles import Adr, DemandePackRevue, DemandeSlideDecision

ENCRE = RGBColor(0x1F, 0x29, 0x37)
DISCRET = RGBColor(0x6B, 0x72, 0x80)
ACCENT = RGBColor(0x1D, 0x4E, 0x89)
MAX_BLOC = 700
MAX_LIGNES_BLOC = 8
MAX_LIGNES_ODJ = 14
CM = 360000


def reduire(texte: str, maximum: int = MAX_BLOC, max_lignes: int | None = None) -> list[str]:
    """Markdown réduit en lignes de texte (puces `• `), coupé avec « … » au-delà du maximum."""
    lignes: list[str] = []
    for brute in texte.splitlines():
        ligne = re.sub(r"^\s*#{1,6}\s*", "", brute)
        puce = re.match(r"^\s*[-*+]\s+(.*)", ligne)
        ligne = ("• " + puce.group(1)) if puce else ligne.strip()
        ligne = re.sub(r"[*_`]{1,3}([^*_`]+)[*_`]{1,3}", r"\1", ligne)
        if ligne:
            lignes.append(ligne)
    if max_lignes is not None and len(lignes) > max_lignes:
        # Trop de lignes pour la zone : on coupe aussi en hauteur, sinon des puces courtes déborderaient sur le bloc suivant.
        lignes = lignes[:max_lignes]
        lignes[-1] = lignes[-1].rstrip() + "…"
    sortie: list[str] = []
    total = 0
    for ligne in lignes:
        if total + len(ligne) > maximum:
            reste = maximum - total
            sortie.append(ligne[: max(reste, 0)].rstrip() + "…")
            return sortie
        sortie.append(ligne)
        total += len(ligne)
    return sortie


def _zone(slide: Slide, x: int, y: int, w: int, h: int, lignes: list[str], taille: int, couleur: RGBColor = ENCRE, gras: bool = False) -> None:
    boite = slide.shapes.add_textbox(Emu(x), Emu(y), Emu(w), Emu(h))
    cadre = boite.text_frame
    cadre.word_wrap = True
    cadre.vertical_anchor = MSO_ANCHOR.TOP
    for i, ligne in enumerate(lignes or [""]):
        p = cadre.paragraphs[0] if i == 0 else cadre.add_paragraph()
        p.text = ligne
        for run in p.runs:
            run.font.size = Pt(taille)
            run.font.bold = gras
            run.font.color.rgb = couleur


def prs_largeur(slide: Slide) -> int:
    return int(slide.part.package.presentation_part.presentation.slide_width)


def _titre(slide: Slide, texte: str) -> None:
    titre = slide.shapes.title
    if titre is not None:
        titre.text = texte
        # Zone et corps bornés : le titre par défaut (44 pt) descendrait sur le bandeau et déborderait s'il est long.
        titre.left, titre.top, titre.width, titre.height = Emu(int(1.2 * CM)), Emu(int(0.6 * CM)), Emu(prs_largeur(slide) - int(2.4 * CM)), Emu(int(2.4 * CM))
        for p in titre.text_frame.paragraphs:
            for run in p.runs:
                run.font.size = Pt(24)


def _nouvelle(prs: Prs, titre: str) -> Slide:
    slide = prs.slides.add_slide(gabarits.mise_en_page(prs))
    _titre(slide, titre)
    charte.style_titre(slide)
    return slide


def _slide_adr(prs: Prs, adr: Adr, langue: str) -> None:
    t = lambda code: traduire(langue, "texte", code)  # noqa: E731
    slide = _nouvelle(prs, f"{adr.id} · {adr.titre}")
    largeur, marge = prs.slide_width, int(1.2 * CM)
    bandeau = [f"{traduire(langue, 'statut_adr', adr.statut)} · {t('decideur')} : {adr.decideur}"]
    if adr.initiative:
        bandeau[0] += f" · {t('initiative')} : {adr.initiative}"
    _zone(slide, marge, int(3.4 * CM), largeur - 2 * marge, int(1 * CM), bandeau, 14, DISCRET)
    colonne = (largeur - 3 * marge) // 2
    blocs = [("contexte", adr.contexte), ("options", adr.options), ("decision", adr.decision), ("consequences", adr.consequences)]
    for i, (code, texte) in enumerate(blocs):
        x = marge + (i % 2) * (colonne + marge)
        y = int(4.6 * CM) + (i // 2) * int(5.3 * CM)
        _zone(slide, x, y, colonne, int(0.9 * CM), [t(code)], 14, ACCENT, gras=True)
        lignes = reduire(texte, max_lignes=MAX_LIGNES_BLOC) or [t("non_renseigne")]
        _zone(slide, x, y + int(0.9 * CM), colonne, int(4.2 * CM), lignes, 11)
    regles = [f"{r.id} — {r.titre}" for r in adr.regles_en_ecart] or [t("aucune_regle")]
    pied = f"{t('regles_en_ecart')} : " + " ; ".join(regles)
    _zone(slide, marge, int(15.4 * CM), largeur - 2 * marge, int(2 * CM), reduire(pied, 400), 10, DISCRET)


def slide_decision(demande: DemandeSlideDecision) -> bytes:
    prs = gabarits.ouvrir(demande.langue, demande.client)
    _slide_adr(prs, demande.adr, demande.langue)
    return _octets(prs)


def pack_revue(demande: DemandePackRevue) -> bytes:
    prs = gabarits.ouvrir(demande.langue, demande.client)
    langue, revue = demande.langue, demande.revue
    t = lambda code: traduire(langue, "texte", code)  # noqa: E731
    largeur, marge = prs.slide_width, int(1.2 * CM)

    titre = _nouvelle(prs, f"{t('pack_de_revue')} · {revue.id}")
    lignes = [
        revue.titre,
        f"{traduire(langue, 'instance', revue.instance)} · {t('date')} {revue.date} · {revue.duree_min} {t('minutes')}",
    ]
    if revue.membres:
        lignes.append(f"{t('membres')} : " + ", ".join(revue.membres))
    _zone(titre, marge, int(4 * CM), largeur - 2 * marge, int(8 * CM), [li for ligne in lignes for li in reduire(ligne, 600)], 16)

    sujets = sorted(demande.sujets, key=lambda s: s.ordre)
    for debut in range(0, max(len(sujets), 1), MAX_LIGNES_ODJ):
        page = sujets[debut : debut + MAX_LIGNES_ODJ]
        slide = _nouvelle(prs, t("ordre_du_jour"))
        entetes = [t("rang"), t("sujet"), t("type"), t("duree"), t("porteur"), t("etat")]
        table = slide.shapes.add_table(len(page) + 1, len(entetes), Emu(marge), Emu(int(3.4 * CM)), Emu(largeur - 2 * marge), Emu(int(0.9 * CM) * (len(page) + 1))).table
        for j, texte in enumerate(entetes):
            table.cell(0, j).text = texte
        for i, s in enumerate(page, start=1):
            valeurs = [
                str(s.ordre),
                f"{s.id} · {s.titre}"[:120],
                traduire(langue, "type_sujet", s.type),
                f"{s.duree_min} {t('minutes')}" if s.duree_min else "",
                s.decideur or "",
                traduire(langue, "statut_adr", s.statut) if s.statut else "",
            ]
            for j, v in enumerate(valeurs):
                table.cell(i, j).text = v
        for ligne in table.rows:
            for cellule in ligne.cells:
                for p in cellule.text_frame.paragraphs:
                    for run in p.runs:
                        run.font.size = Pt(11)

    ordre = {s.id: s.ordre for s in demande.sujets}
    for adr in sorted(demande.adrs, key=lambda a: ordre.get(a.id, 10**6)):
        _slide_adr(prs, adr, langue)
    return _octets(prs)


def _octets(prs: Prs) -> bytes:
    tampon = BytesIO()
    prs.save(tampon)
    return tampon.getvalue()
