"""Dossier d'architecture complet : pptx (formes natives) ou Word. Faits et textes arrivent prêts, le service met en page."""

import re
from io import BytesIO

from docx import Document
from docx.shared import Cm as DocCm
from docx.shared import Pt as DocPt
from pptx.util import Emu, Pt

from . import gabarits
from .dessin_png import png_schema
from .libelles import traduire
from .modeles import DemandeDossier
from .schemas import dessiner, propre, zone_pleine_page
from .slides import ACCENT, CM, DISCRET, _nouvelle, _octets, _zone

LIGNES_TABLEAU = 10
CARACTERES_PAR_DIAPO = 900
LIGNES_PAR_DIAPO = 12


def _t(langue: str, categorie: str, code: str | None) -> str:
    return traduire(langue, categorie, code)


def _x(langue: str, code: str) -> str:
    return traduire(langue, "texte", code)


def _lignes(texte: str) -> list[tuple[bool, str]]:
    """Markdown simple en (est_puce, texte) : titres retirés, puces reconnues, emphase retirée."""
    sortie: list[tuple[bool, str]] = []
    for brute in texte.splitlines():
        ligne = re.sub(r"^\s*#{1,6}\s*", "", brute)
        puce = re.match(r"^\s*[-*+]\s+(.*)", ligne)
        ligne = (puce.group(1) if puce else ligne).strip()
        ligne = re.sub(r"[*_`]{1,3}([^*_`]+)[*_`]{1,3}", r"\1", ligne)
        if ligne:
            sortie.append((puce is not None, propre(ligne)))
    return sortie


def _tableaux(d: DemandeDossier) -> dict[str, tuple[list[str], list[list[str]]]]:
    """Tableaux de faits : (en-têtes, lignes), libellés traduits depuis les codes neutres."""
    l = d.langue
    x = lambda c: _x(l, c)  # noqa: E731
    return {
        "enjeux": ([x("id"), x("titre")], [[e.id, e.titre] for e in d.enjeux]),
        "gaps": ([x("id"), x("titre"), x("niveau"), x("priorite")], [[g.id, g.titre, _t(l, "niveau_vise", g.niveau), _t(l, "priorite", g.priorite)] for g in d.gaps]),
        "applications": (
            [x("id"), x("titre"), x("effet"), x("hebergement")],
            [[a.id, a.titre, _t(l, "effet", a.effet), _t(l, "hebergement", a.hebergement)] for a in d.applications],
        ),
        "regles": ([x("id"), x("titre"), x("force"), x("evaluation")], [[r.id, r.titre, _t(l, "force", r.force), _t(l, "evaluation", r.evaluation)] for r in d.regles]),
        "nc": ([x("id"), x("titre"), x("gravite"), x("statut")], [[n.id, n.titre, _t(l, "gravite", n.gravite), _t(l, "statut_nc", n.statut)] for n in d.non_conformites]),
        "decisions": ([x("id"), x("titre"), x("statut"), _x(l, "decideur")], [[a.id, a.titre, _t(l, "statut_adr", a.statut), a.decideur] for a in d.adrs]),
    }


def _valeur(d: DemandeDossier) -> list[tuple[str, str]]:
    l, v = d.langue, d.valeur
    lignes: list[tuple[str, str]] = []
    if v.cout is not None:
        lignes.append((_x(l, "cout"), _x(l, "cout_valeur").format(build=f"{v.cout.build:,}".replace(",", " "), run=f"{v.cout.run_annuel:,}".replace(",", " "), devise=v.cout.devise)))
    if v.nature:
        lignes.append((_x(l, "nature_de_valeur"), ", ".join(_t(l, "nature_valeur", n) for n in v.nature)))
    if v.valeur_attendue:
        lignes.append((_x(l, "valeur_attendue"), propre(v.valeur_attendue)))
    if v.horizon_mois:
        lignes.append((_x(l, "horizon"), _x(l, "horizon_mois").format(n=v.horizon_mois)))
    return lignes


def _bandeau(d: DemandeDossier) -> list[str]:
    l, i = d.langue, d.initiative
    morceaux = [
        f"{_x(l, 'categorie')} : {_t(l, 'categorie', i.categorie)}",
        f"{_x(l, 'statut')} : {_t(l, 'statut_initiative', i.statut)}",
        _x(l, "sommaire_etat").format(statut=_t(l, "statut_initiative", i.statut), completude=i.completude),
    ]
    if i.classement:
        morceaux.append(f"{_x(l, 'classement')} : {_t(l, 'classement', i.classement)}")
    if i.sponsor:
        morceaux.append(f"{_x(l, 'sponsor')} : {propre(i.sponsor)}")
    if i.porteur:
        morceaux.append(f"{_x(l, 'porteur')} : {propre(i.porteur)}")
    if i.echeance:
        morceaux.append(f"{_x(l, 'echeance')} : {propre(i.echeance)}")
    return [morceaux[0], morceaux[2], *morceaux[3:]]


def _niveau_schema(d: DemandeDossier, niveau: str) -> str:
    return _x(d.langue, f"schema_{niveau}")


# --- pptx ----------------------------------------------------------------------------------------------------------


def _diapos_texte(prs, titre: str, texte: str, langue: str) -> None:  # type: ignore[no-untyped-def]
    """Narration en une ou plusieurs diapositives : on coupe par blocs plutôt que de tronquer."""
    lignes = [("• " if puce else "") + t for puce, t in _lignes(texte)] or [""]
    pages: list[list[str]] = [[]]
    total = 0
    for ligne in lignes:
        if pages[-1] and (total + len(ligne) > CARACTERES_PAR_DIAPO or len(pages[-1]) >= LIGNES_PAR_DIAPO):
            pages.append([])
            total = 0
        pages[-1].append(ligne)
        total += len(ligne)
    largeur, marge = prs.slide_width, int(1.2 * CM)
    for n, page in enumerate(pages):
        slide = _nouvelle(prs, titre if n == 0 else f"{titre} ({_x(langue, 'suite')})")
        _zone(slide, marge, int(3.4 * CM), largeur - 2 * marge, int(11.5 * CM), page, 15)


def _diapos_tableau(prs, titre: str, entetes: list[str], lignes: list[list[str]], langue: str) -> None:  # type: ignore[no-untyped-def]
    largeur, marge = prs.slide_width, int(1.2 * CM)
    if not lignes:
        slide = _nouvelle(prs, titre)
        _zone(slide, marge, int(3.4 * CM), largeur - 2 * marge, int(2 * CM), [_x(langue, "aucun")], 15, DISCRET)
        return
    for n, debut in enumerate(range(0, len(lignes), LIGNES_TABLEAU)):
        page = lignes[debut : debut + LIGNES_TABLEAU]
        slide = _nouvelle(prs, titre if n == 0 else f"{titre} ({_x(langue, 'suite')})")
        table = slide.shapes.add_table(len(page) + 1, len(entetes), Emu(marge), Emu(int(3.4 * CM)), Emu(largeur - 2 * marge), Emu(int(0.9 * CM) * (len(page) + 1))).table
        for j, e in enumerate(entetes):
            table.cell(0, j).text = propre(e)
        for i, ligne in enumerate(page, start=1):
            for j, v in enumerate(ligne):
                table.cell(i, j).text = propre(v)[:120]
        for r in table.rows:
            for c in r.cells:
                for p in c.text_frame.paragraphs:
                    for run in p.runs:
                        run.font.size = Pt(11)


def dossier_pptx(d: DemandeDossier) -> bytes:
    prs = gabarits.ouvrir(d.langue, d.client)
    l, i = d.langue, d.initiative
    largeur, marge = prs.slide_width, int(1.2 * CM)
    tab = _tableaux(d)

    garde = _nouvelle(prs, f"{_x(l, 'dossier')} · {i.id}")
    _zone(garde, marge, int(4 * CM), largeur - 2 * marge, int(2.5 * CM), [propre(i.titre)], 22, gras=True)
    _zone(garde, marge, int(7.2 * CM), largeur - 2 * marge, int(2 * CM), [_x(l, "photographie").format(date=d.photographie.date, version=d.photographie.version)], 18, ACCENT)
    _zone(garde, marge, int(9.6 * CM), largeur - 2 * marge, int(4 * CM), _bandeau(d), 14, DISCRET)
    _zone(garde, marge, int(15.2 * CM), largeur - 2 * marge, int(1.6 * CM), [_x(l, "narration_ia" if d.narration_par_ia else "narration_faits")], 11, DISCRET)

    _diapos_texte(prs, _x(l, "synthese"), d.narration.synthese, l)
    _diapos_texte(prs, _x(l, "contexte"), d.narration.contexte, l)
    _diapos_tableau(prs, _x(l, "enjeux"), *tab["enjeux"], l)
    _diapos_tableau(prs, _x(l, "gaps"), *tab["gaps"], l)
    _diapos_texte(prs, _x(l, "solution"), d.narration.solution, l)
    _diapos_tableau(prs, _x(l, "applications"), *tab["applications"], l)
    for s in d.schemas:
        slide = _nouvelle(prs, propre(s.titre))
        dessiner(slide, s.disposition, l, zone_pleine_page(prs))
    _diapos_tableau(prs, _x(l, "regles"), *tab["regles"], l)
    _diapos_tableau(prs, _x(l, "nc"), *tab["nc"], l)
    _diapos_texte(prs, _x(l, "risques"), d.narration.risques, l)
    valeur = _valeur(d)
    _diapos_texte(prs, _x(l, "valeur"), "\n".join(f"{k} : {v}" for k, v in valeur) or _x(l, "aucun"), l)
    _diapos_tableau(prs, _x(l, "decisions"), *tab["decisions"], l)
    _diapos_texte(prs, _x(l, "recommandation"), d.narration.recommandation, l)
    _diapos_texte(prs, _x(l, "qualification"), "\n".join(f"- {_t(l, 'question', q.question)} : {q.reponse}" for q in d.qualification) or _x(l, "aucun"), l)
    return _octets(prs)


# --- docx ----------------------------------------------------------------------------------------------------------


def _paragraphes(doc, texte: str) -> None:  # type: ignore[no-untyped-def]
    for puce, ligne in _lignes(texte):
        doc.add_paragraph(ligne, style="List Bullet" if puce else None)


def _tableau_docx(doc, entetes: list[str], lignes: list[list[str]], langue: str) -> None:  # type: ignore[no-untyped-def]
    if not lignes:
        doc.add_paragraph(_x(langue, "aucun"))
        return
    table = doc.add_table(rows=1, cols=len(entetes))
    table.style = "Table Grid"
    for j, e in enumerate(entetes):
        cellule = table.rows[0].cells[j]
        cellule.text = ""
        run = cellule.paragraphs[0].add_run(propre(e))
        run.bold = True
    for ligne in lignes:
        cellules = table.add_row().cells
        for j, v in enumerate(ligne):
            cellules[j].text = propre(v)


def dossier_docx(d: DemandeDossier) -> bytes:
    doc = Document()
    doc.styles["Normal"].font.size = DocPt(11)
    l, i = d.langue, d.initiative
    tab = _tableaux(d)
    doc.add_heading(f"{_x(l, 'dossier')} · {i.id}", 0)
    doc.add_paragraph(propre(i.titre)).runs[0].bold = True
    doc.add_paragraph(_x(l, "photographie").format(date=d.photographie.date, version=d.photographie.version))
    for ligne in _bandeau(d):
        doc.add_paragraph(ligne)
    doc.add_paragraph(_x(l, "narration_ia" if d.narration_par_ia else "narration_faits")).runs[0].italic = True

    def partie(code: str, texte: str | None = None) -> None:
        doc.add_heading(_x(l, code), 1)
        if texte is not None:
            _paragraphes(doc, texte)

    partie("synthese", d.narration.synthese)
    partie("contexte", d.narration.contexte)
    doc.add_heading(_x(l, "enjeux"), 2)
    _tableau_docx(doc, *tab["enjeux"], l)
    doc.add_heading(_x(l, "gaps"), 2)
    _tableau_docx(doc, *tab["gaps"], l)
    partie("solution", d.narration.solution)
    _tableau_docx(doc, *tab["applications"], l)
    for s in d.schemas:
        doc.add_heading(propre(s.titre), 2)
        doc.add_picture(BytesIO(png_schema(s.disposition, l)), width=DocCm(16))
    partie("regles")
    _tableau_docx(doc, *tab["regles"], l)
    doc.add_heading(_x(l, "nc"), 2)
    _tableau_docx(doc, *tab["nc"], l)
    partie("risques", d.narration.risques)
    partie("valeur")
    valeur = _valeur(d)
    if valeur:
        _tableau_docx(doc, [_x(l, "titre"), _x(l, "valeur_attendue")], [[k, v] for k, v in valeur], l)
    else:
        doc.add_paragraph(_x(l, "aucun"))
    partie("decisions")
    _tableau_docx(doc, *tab["decisions"], l)
    partie("recommandation", d.narration.recommandation)
    partie("qualification")
    if d.qualification:
        _tableau_docx(doc, [_x(l, "titre"), _x(l, "qualification")], [[_t(l, "question", q.question), q.reponse] for q in d.qualification], l)
    else:
        doc.add_paragraph(_x(l, "aucun"))
    tampon = BytesIO()
    doc.save(tampon)
    return tampon.getvalue()


