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


def _ligne_volet(l: str, ligne) -> str:  # type: ignore[no-untyped-def]
    morceaux = []
    if ligne.montant is not None:
        morceaux.append(f"{round(ligne.montant):,} €".replace(",", " "))
    if ligne.duree_trimestres is not None:
        morceaux.append(f"{ligne.duree_trimestres} {_x(l, 'trimestres')}")
    return " · ".join(morceaux) if morceaux else "—"


def _diapos_revue(prs, r, l: str) -> None:  # type: ignore[no-untyped-def]
    """Revue intermédiaire : la demande (motif, nature), les lots couverts et le volet budget, sans récit."""
    demande = [
        f"{_x(l, 'motif')} : {traduire(l, 'motif_revue', r.motif)}" + (f" — {propre(r.precision)}" if r.precision else ""),
        f"{_x(l, 'nature_demande')} : {traduire(l, 'nature_demande', r.nature)}",
        f"{_x(l, 'lots_couverts')} : " + (_x(l, "tous_les_lots") if r.lots.tous else ", ".join(f"{x.id} {propre(x.titre)}" for x in r.lots.lots) or _x(l, "aucun")),
    ]
    _diapos_tableau(prs, _x(l, "demande_revue"), [_x(l, "demande_revue"), ""], [[t, ""] for t in demande], l)
    if r.volet is not None:
        v = r.volet
        _diapos_tableau(
            prs, _x(l, "volet_budget"), [_x(l, "volet_budget"), _x(l, "etat")],
            [
                [_x(l, "budget_avant"), _ligne_volet(l, v.avant)],
                [_x(l, "budget_demande"), _x(l, "budget_inchange") if v.inchange else _ligne_volet(l, v.demande)],
                [_x(l, "budget_apres"), _ligne_volet(l, v.apres)],
                [_x(l, "decision_volet"), traduire(l, "decision_volet", v.decision)],
            ],
            l,
        )


def dossier_porte_pptx(d: DemandeDossierPorte) -> bytes:
    prs = gabarits.ouvrir(d.langue, d.client)
    l, i = d.langue, d.initiative
    largeur, marge = prs.slide_width, int(1.2 * CM)
    intermediaire = d.porte == "intermediaire"
    porte = f"{_x(l, 'revue_intermediaire')} · {propre(d.libelle)}" if intermediaire else f"{_x(l, 'porte')} {d.porte.upper()} · {propre(d.libelle)}"

    garde = _nouvelle(prs, f"{_x(l, 'dossier_revue' if intermediaire else 'dossier_porte')} · {i.id}")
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
    if d.revue is not None:
        _diapos_revue(prs, d.revue, l)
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
