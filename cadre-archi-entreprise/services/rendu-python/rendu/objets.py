"""Slides par objet de Cadre : chaque builder pose une slide à la charte neutre ; les faits et leurs tons viennent du domaine."""

from pptx.enum.text import MSO_ANCHOR
from pptx.presentation import Presentation as Prs
from pptx.slide import Slide
from pptx.util import Emu

from . import gabarits
from .charte import BLANC, CM, DISCRET, ENCRE, FOND_NOTE, FILET, entete, forme, ecrire, note, pastille, pied, zone
from .libelles import traduire
from .modeles_objets import (
    DemandeSlideObjet,
    SlideApplication,
    SlideBudget,
    SlideGap,
    SlideInstance,
    SlidePortefeuille,
    SlideReglesEcart,
)
from .slides import _octets
from .tableau import Cellule, Colonne, Ligne, Tableau, dessiner_tableau

MARGE = int(1.2 * CM)
HAUT = int(2.5 * CM)


def _k(valeur: int | None) -> str:
    return "—" if valeur is None else f"{valeur:,}".replace(",", " ")


def _signe(valeur: int) -> str:
    return f"+{valeur} k€" if valeur > 0 else f"−{abs(valeur)} k€" if valeur < 0 else "0 k€"


class _Contexte:
    def __init__(self, prs: Prs, langue: str) -> None:
        self.prs, self.langue = prs, langue
        self.largeur, self.hauteur = int(prs.slide_width), int(prs.slide_height)

    def t(self, code: str) -> str:
        return traduire(self.langue, "objet", code)

    def slide(self, titre: str, sous_titre: str, pied_texte: str = "") -> Slide:
        s = self.prs.slides.add_slide(gabarits.mise_en_page(self.prs))
        entete(s, titre, sous_titre, self.largeur)
        pied(s, self.t("pied").format(nom=pied_texte or "proposition de mise en page"), self.largeur, self.hauteur)
        return s

    @property
    def utile(self) -> int:
        return self.largeur - 2 * MARGE


def _portefeuille(c: _Contexte, o: SlidePortefeuille) -> None:
    s = c.slide(o.titre or c.t("portefeuille_titre"), c.t("portefeuille_sous"))
    lignes = []
    for p in o.lignes:
        if p.ecart_k is None:
            ecart = Cellule(c.t("non_calcule"), "gris")
        else:
            ecart = Cellule(_signe(p.ecart_k), "vert" if p.ecart_k >= 0 else "rouge")
        lignes.append(Ligne([Cellule(p.nom), Cellule(p.lecture.texte, p.lecture.ton), str(p.initiatives), _k(p.capacite_k), _k(p.cout_k), ecart]))
    tableau = Tableau(
        [Colonne(c.t("portefeuille"), 2.2, True), Colonne(c.t("lecture"), 1.4), Colonne(c.t("initiatives"), 1.2), Colonne(c.t("capacite_fixee"), 1.7), Colonne(c.t("cout_equipes"), 1.8), Colonne(c.t("ecart"), 1.5)],
        lignes,
    )
    fin = dessiner_tableau(s, tableau, MARGE, HAUT, c.utile)
    note(s, MARGE, fin + int(0.6 * CM), c.utile, o.note or c.t("portefeuille_note"))


def _tuile(s: Slide, x: int, y: int, w: int, h: int, valeur: str, libelle: str, fond) -> None:  # type: ignore[no-untyped-def]
    f = forme(s, x, y, w, h, fond, rond=0.08)
    ecrire(f, [(valeur, 32, BLANC, True), (libelle, 13, BLANC, False)], marges=(0.5, 0.1))


def _budget(c: _Contexte, o: SlideBudget) -> None:
    s = c.slide(o.titre or c.t("budget_titre"), c.t("budget_sous"))
    from .charte import TONS

    lignes = [
        Ligne([
            Cellule(b.nom),
            _k(b.enveloppe_k),
            _k(b.arbitre_k),
            Cellule(_k(b.consomme_k), "bleu", ratio=(b.consomme_k / b.arbitre_k if b.arbitre_k else 0)),
            Cellule(b.voyant.texte, b.voyant.ton),
        ])
        for b in o.lignes
    ]
    total = Ligne([c.t("total"), _k(sum(b.enveloppe_k for b in o.lignes)), _k(sum(b.arbitre_k for b in o.lignes)), _k(sum(b.consomme_k for b in o.lignes)), ""])
    tableau = Tableau(
        [Colonne(c.t("portefeuille"), 2.3, True), Colonne(c.t("enveloppe"), 1.3), Colonne(c.t("arbitre"), 1.3), Colonne(c.t("consomme"), 1.7), Colonne(c.t("voyant"), 2.0)],
        lignes,
        total=total,
        hauteur_ligne=int(1.25 * CM),
    )
    largeur_tableau = int(c.utile * 0.72)
    fin = dessiner_tableau(s, tableau, MARGE, HAUT, largeur_tableau)
    # Tuiles de synthèse à droite.
    x = MARGE + largeur_tableau + int(0.5 * CM)
    w = c.utile - largeur_tableau - int(0.5 * CM)
    h = int(2.6 * CM)
    envel = o.enveloppe_globale_k if o.enveloppe_globale_k is not None else sum(b.enveloppe_k for b in o.lignes)
    arbitre = sum(b.arbitre_k for b in o.lignes)
    conso = sum(b.consomme_k for b in o.lignes)
    depassements = sum(1 for b in o.lignes if b.voyant.ton == "rouge")
    _tuile(s, x, HAUT, w, h, f"{_k(envel)} k€", c.t("tuile_enveloppes"), TONS["noir"])
    _tuile(s, x, HAUT + h + int(0.4 * CM), w, h, f"{round(100 * conso / arbitre) if arbitre else 0} %", c.t("tuile_consomme"), TONS["noir"])
    _tuile(s, x, HAUT + 2 * (h + int(0.4 * CM)), w, h, str(depassements), c.t("tuile_depassement" if depassements <= 1 else "tuile_depassements"), TONS["rouge"] if depassements else TONS["gris"])
    if o.pied or o.note:
        note(s, MARGE, fin + int(0.6 * CM), largeur_tableau, o.pied or o.note or "", h=int(1.1 * CM))


def _gap(c: _Contexte, o: SlideGap) -> None:
    s = c.slide(o.titre or c.t("gap_titre"), c.t("gap_sous"))
    lignes = [Ligne([g.domaine, g.gap, Cellule(g.orientation.texte, g.orientation.ton), g.echeance or "—"], groupe=g.fondation) for g in o.lignes]
    tableau = Tableau(
        [Colonne(c.t("domaine"), 1.6), Colonne(c.t("gap_principal"), 3.2), Colonne(c.t("orientation"), 1.5), Colonne(c.t("echeance"), 1.0)],
        lignes,
        colonne_groupe=Colonne(c.t("fondation"), 1.6, True),
        alternance=False,
        hauteur_ligne=int(0.9 * CM),
    )
    fin = dessiner_tableau(s, tableau, MARGE, HAUT, c.utile)
    note(s, MARGE, fin + int(0.6 * CM), c.utile, o.note or c.t("gap_note"), h=int(1.1 * CM))


def _application(c: _Contexte, o: SlideApplication) -> None:
    s = c.slide(o.titre or c.t("application_titre"), c.t("application_sous"))
    lignes = [
        Ligne([a.nom, a.domaine_role, a.criticite, a.cycle_de_vie, Cellule(a.position_time.texte, a.position_time.ton), Cellule("" if a.note is None else f"{a.note:.1f}".replace(".", ","), ratio=None if a.note is None else a.note / 5, inline=True)])
        for a in o.lignes
    ]
    tableau = Tableau(
        [Colonne(c.t("application"), 1.4, True), Colonne(c.t("domaine_role"), 1.8), Colonne(c.t("criticite"), 1.1), Colonne(c.t("cycle_de_vie"), 1.8), Colonne(c.t("position_time"), 1.5), Colonne(c.t("note"), 1.6)],
        lignes,
    )
    fin = dessiner_tableau(s, tableau, MARGE, HAUT, c.utile)
    note(s, MARGE, fin + int(0.6 * CM), c.utile, o.note or c.t("application_note"), h=int(1.1 * CM))


def _regles_ecart(c: _Contexte, o: SlideReglesEcart) -> None:
    s = c.slide(o.titre or c.t("regle_titre"), c.t("regle_sous"))
    lignes = [Ligne([Cellule(r.regle), r.objet, r.nature, r.decision or "—", r.echeance or "—", Cellule(r.etat.texte, r.etat.ton)]) for r in o.lignes]
    tableau = Tableau(
        [Colonne(c.t("regle"), 2.4, True), Colonne(c.t("objet_concerne"), 1.2), Colonne(c.t("nature_ecart"), 1.5), Colonne(c.t("decision_liee"), 1.2), Colonne(c.t("echeance"), 1.0), Colonne(c.t("etat"), 1.3)],
        lignes,
        hauteur_ligne=int(1.2 * CM),
        lignes_texte=2,
    )
    fin = dessiner_tableau(s, tableau, MARGE, HAUT, c.utile)
    note(s, MARGE, fin + int(0.6 * CM), c.utile, o.note or c.t("regle_note"))


def _instance(c: _Contexte, o: SlideInstance) -> None:
    s = c.slide(o.titre or c.t("instance_titre"), c.t("instance_sous"))
    gauche = int(c.utile * 0.62)
    f = forme(s, MARGE, HAUT, gauche, int(1.5 * CM), FOND_NOTE, rond=0.1)
    cols = [(c.t("instance"), o.instance), (c.t("date"), o.date), (c.t("duree"), f"{o.duree_min} {c.t('minutes')}"), (c.t("membres"), str(o.membres))]
    cw = gauche // 4
    for i, (k, v) in enumerate(cols):
        zone(s, MARGE + i * cw + int(0.3 * CM), HAUT + int(0.1 * CM), cw, int(1.3 * CM), [(k, 10, ENCRE, True), (v, 12, ENCRE, False)], ancre=MSO_ANCHOR.MIDDLE)
    lignes = [Ligne([str(i), sj.sujet, sj.type, f"{sj.duree_min} {c.t('minutes')}" if sj.duree_min else "", sj.porteur or "", Cellule(sj.etat.texte, sj.etat.ton) if sj.etat else ""]) for i, sj in enumerate(o.sujets, 1)]
    tableau = Tableau(
        [Colonne(c.t("numero"), 0.4), Colonne(c.t("sujet"), 2.8, True), Colonne(c.t("type"), 1.0), Colonne(c.t("duree"), 0.9), Colonne(c.t("porteur"), 1.0), Colonne(c.t("etat"), 1.4)],
        lignes,
        hauteur_ligne=int(1.15 * CM),
        hauteur_entete=int(0.8 * CM),
        pt=11,
        lignes_texte=2,
    )
    dessiner_tableau(s, tableau, MARGE, HAUT + int(1.9 * CM), gauche)
    x = MARGE + gauche + int(0.5 * CM)
    w = c.utile - gauche - int(0.5 * CM)
    forme(s, x, HAUT, w, int(2.4 * CM), FOND_NOTE, rond=0.08)
    zone(s, x + int(0.3 * CM), HAUT + int(0.1 * CM), w, int(0.8 * CM), [(c.t("issues"), 15, ENCRE, True)])
    cx = x + int(0.4 * CM)
    for p in o.issues[:6]:
        pastille(s, cx, HAUT + int(1.3 * CM), int(2.4 * CM), p.texte, p.ton)
        cx += int(2.5 * CM)
    forme(s, x, HAUT + int(2.7 * CM), w, int(2.8 * CM), FOND_NOTE, rond=0.08)
    zone(s, x + int(0.3 * CM), HAUT + int(2.8 * CM), w - int(0.6 * CM), int(2.6 * CM), [(c.t("livrables"), 15, ENCRE, True)] + [(li, 12, DISCRET, False) for li in o.livrables], ancre=MSO_ANCHOR.TOP)


_BUILDERS = {
    "portefeuille": _portefeuille,
    "budget": _budget,
    "gap": _gap,
    "application": _application,
    "regles_ecart": _regles_ecart,
    "instance": _instance,
}


def slide_objet(demande: DemandeSlideObjet) -> bytes:
    prs = gabarits.ouvrir(demande.langue, demande.client)
    _BUILDERS[demande.objet.type](_Contexte(prs, demande.langue), demande.objet)  # type: ignore[arg-type]
    return _octets(prs)
