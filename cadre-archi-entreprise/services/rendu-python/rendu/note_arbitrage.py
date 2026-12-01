"""Note d'arbitrage d'une adhérence : pptx en formes natives. Faits calculés par le code, aucune narration ; le service met en page."""

from . import gabarits
from .dossier import _diapos_tableau
from .libelles import traduire
from .modeles import DemandeNoteArbitrage
from .schemas import propre
from .slides import ACCENT, CM, DISCRET, _nouvelle, _octets, _zone


def _x(langue: str, code: str) -> str:
    return traduire(langue, "texte", code)


def note_arbitrage_pptx(d: DemandeNoteArbitrage) -> bytes:
    prs = gabarits.ouvrir(d.langue, d.client)
    l = d.langue
    largeur, marge = prs.slide_width, int(1.2 * CM)

    garde = _nouvelle(prs, f"{_x(l, 'note_arbitrage')} · {d.a.id} / {d.b.id}")
    _zone(garde, marge, int(4 * CM), largeur - 2 * marge, int(2.2 * CM), [f"{d.a.id} · {propre(d.a.titre)}", f"{d.b.id} · {propre(d.b.titre)}"], 20, gras=True)
    bandeau = [
        _x(l, "score_adherence").format(score=d.score, seuil=d.seuil),
        f"{_x(l, 'etat_adherence')} : {traduire(l, 'etat_adherence', d.etat)}" if d.etat else f"{_x(l, 'etat_adherence')} : {_x(l, 'aucun')}",
        f"{_x(l, 'qualification')} : {traduire(l, 'qualification_adherence', d.qualification)}" if d.qualification else f"{_x(l, 'qualification')} : {_x(l, 'aucun')}",
        f"{_x(l, 'decision_ouverte')} : {d.decision.id} ({traduire(l, 'statut_decision', d.decision.statut)})" if d.decision else "",
        f"{d.photographie.date} · v{d.photographie.version}",
    ]
    _zone(garde, marge, int(7.2 * CM), largeur - 2 * marge, int(5 * CM), [b for b in bandeau if b], 15, ACCENT)
    _zone(garde, marge, int(13.6 * CM), largeur - 2 * marge, int(2 * CM), [_x(l, "faits_calcules")], 12, DISCRET)

    _diapos_tableau(
        prs, _x(l, "signaux"), [_x(l, "signal"), _x(l, "poids"), _x(l, "elements")],
        [[traduire(l, "signal_adherence", s.code), str(s.poids), ", ".join(s.elements)] for s in d.signaux], l,
    )
    _diapos_tableau(
        prs, _x(l, "dependances_declarees"), [_x(l, "source"), _x(l, "cible"), _x(l, "nature"), _x(l, "criticite"), _x(l, "etat")],
        [[x.source, x.cible, traduire(l, "nature_dependance", x.nature), traduire(l, "criticite_dependance", x.criticite), traduire(l, "etat_dependance", x.etat)] for x in d.dependances], l,
    )
    _diapos_tableau(
        prs, _x(l, "options_calculees"), [_x(l, "option"), _x(l, "initiative")],
        [[traduire(l, "option_arbitrage", o.code), o.initiative or ""] for o in d.options], l,
    )
    return _octets(prs)
