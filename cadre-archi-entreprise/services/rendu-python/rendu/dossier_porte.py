"""Dossier d'une porte (A ou B) : pptx en formes natives. Faits et textes arrivent prêts ; le service met en page, sans accès au référentiel."""

from pptx.util import Emu

from .dossier import _diapos_tableau, _diapos_texte
from . import gabarits
from .modeles import DemandeDossierPorte
from .schemas import propre
from .slides import ACCENT, CM, DISCRET, _nouvelle, _octets, _zone
from .libelles import traduire


def _x(langue: str, code: str) -> str:
    return traduire(langue, "texte", code)


def dossier_porte_pptx(d: DemandeDossierPorte) -> bytes:
    prs = gabarits.ouvrir(d.langue, d.client)
    l, i = d.langue, d.initiative
    largeur, marge = prs.slide_width, int(1.2 * CM)
    porte = f"{_x(l, 'porte')} {d.porte.upper()} · {propre(d.libelle)}"

    garde = _nouvelle(prs, f"{_x(l, 'dossier_porte')} · {i.id}")
    _zone(garde, marge, int(4 * CM), largeur - 2 * marge, int(2.5 * CM), [propre(i.titre)], 22, gras=True)
    _zone(garde, marge, int(6.8 * CM), largeur - 2 * marge, int(1.4 * CM), [porte], 18, ACCENT)
    bandeau = [
        f"{_x(l, 'etat')} : {traduire(l, 'etat_porte', d.etat)}" + (f" · {_x(l, 'issue')} : {traduire(l, 'issue_porte', d.issue)}" if d.issue else ""),
        f"{_x(l, 'instance_porte')} : {traduire(l, 'instance', d.instance)}" + (f" · {_x(l, 'seance_prevue')} : {d.prevue}" if d.prevue else ""),
        f"{_x(l, 'cycle')} : {traduire(l, 'cycle_validation', i.validation)}" + (f" · {_x(l, 'complexite')} : {propre(i.complexite)}" if i.complexite else ""),
        _x(l, "score_attendus").format(fournis=d.score.fournis, total=d.score.total, pourcent=d.score.pourcent),
    ]
    _zone(garde, marge, int(8.4 * CM), largeur - 2 * marge, int(4.5 * CM), bandeau, 14, DISCRET)
    _zone(garde, marge, int(13.6 * CM), largeur - 2 * marge, int(2.4 * CM), [_x(l, "brouillon_porte" if d.narration_par_ia else "brouillon_porte_faits")], 12, DISCRET)

    _diapos_texte(prs, _x(l, "synthese"), d.narration.synthese, l)
    lignes = [[traduire(l, "attendu", a.code), traduire(l, "statut_attendu", a.statut), propre(a.note or "")] for a in d.attendus]
    if d.avis is not None and d.avis.requis:
        rendu = traduire(l, "avis_archi", d.avis.avis) if d.avis.avis else _x(l, "avis_non_demande")
        lignes.append([_x(l, "avis_archi"), rendu, d.avis.decision or ""])
    _diapos_tableau(prs, _x(l, "attendus"), [_x(l, "attendu"), _x(l, "etat"), _x(l, "note")], lignes, l)
    _diapos_texte(prs, _x(l, "attendus"), d.narration.attendus, l)
    _diapos_tableau(prs, _x(l, "alertes"), [_x(l, "alertes"), _x(l, "etat")], [[traduire(l, "alerte_validation", a.code), a.niveau] for a in d.alertes], l)
    _diapos_texte(prs, _x(l, "risques"), d.narration.risques, l)
    _diapos_texte(prs, _x(l, "recommandation"), d.narration.recommandation, l)
    return _octets(prs)
