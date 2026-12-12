"""Slides par objet de Cadre : chaque builder pose une slide à la charte neutre ; les faits et leurs tons viennent du domaine."""

from pptx.dml.color import RGBColor
from datetime import date

from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.presentation import Presentation as Prs
from pptx.util import Pt
from pptx.slide import Slide
from pptx.util import Emu

from . import gabarits, graphiques
from .charte import BLANC, sans_style, CLAIRS, couper, largeur_texte, CM, DISCRET, ENCRE, FILET, FOND_NOTE, TONS, barre, entete, ecrire, filet, forme, note, pastille, pied, ton, zone
from .libelles import traduire
from .modeles_objets import (
    DemandeSlideObjet,
    SlideApplication,
    SlideBudget,
    SlideCapacites,
    SlideCoutEquipe,
    SlideDecisions,
    SlideEnjeux,
    SlideEquipe,
    SlideGantt,
    SlideGap,
    SlideInstance,
    SlideLots,
    SlideScenario,
    SlideTime,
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

    type_objet: str = ""
    date: str = ""

    def slide(self, titre: str, sous_titre: str | None = None) -> Slide:
        s = self.prs.slides.add_slide(gabarits.mise_en_page(self.prs))
        entete(s, titre, sous_titre, self.largeur)
        texte = self.t("pied").format(nom=self.t(f"objet_{self.type_objet}"), date=self.date)
        pied(s, texte, self.largeur, self.hauteur, numero=len(self.prs.slides))
        return s

    @property
    def utile(self) -> int:
        return self.largeur - 2 * MARGE


def _portefeuille(c: _Contexte, o: SlidePortefeuille) -> None:
    s = c.slide(o.titre or c.t("portefeuille_titre"), o.sous_titre)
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
    if o.note:
        note(s, MARGE, fin + int(0.6 * CM), c.utile, o.note)


def _tuile(s: Slide, x: int, y: int, w: int, h: int, valeur: str, libelle: str, fond) -> None:  # type: ignore[no-untyped-def]
    f = forme(s, x, y, w, h, fond, rond=0.08)
    ecrire(f, [(valeur, 32, BLANC, True), (libelle, 13, BLANC, False)], marges=(0.5, 0.1))


_TON_VOYANT = {"dans_enveloppe": "vert", "proche_plafond": "orange", "depassement": "rouge", "sans_enveloppe": "gris"}


def _budget(c: _Contexte, o: SlideBudget) -> None:
    s = c.slide(o.titre or c.t("budget_titre"), o.sous_titre)
    lignes = [
        Ligne([
            Cellule(b.nom),
            _k(b.enveloppe_k),
            _k(b.arbitre_k),
            Cellule(_k(b.consomme_k), "bleu", ratio=(b.consomme_k / b.arbitre_k if b.arbitre_k else 0)),
            Cellule(c.t(f"voyant_{b.voyant}"), _TON_VOYANT[b.voyant]),
        ])
        for b in o.lignes
    ]
    total = Ligne([c.t("total"), _k(sum(b.enveloppe_k or 0 for b in o.lignes)), _k(sum(b.arbitre_k for b in o.lignes)), _k(sum(b.consomme_k for b in o.lignes)), ""])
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
    envel = o.enveloppe_globale_k if o.enveloppe_globale_k is not None else sum(b.enveloppe_k or 0 for b in o.lignes)
    arbitre = sum(b.arbitre_k for b in o.lignes)
    conso = sum(b.consomme_k for b in o.lignes)
    depassements = sum(1 for b in o.lignes if b.voyant == "depassement")
    _tuile(s, x, HAUT, w, h, f"{_k(envel)} k€", c.t("tuile_enveloppes"), TONS["noir"])
    _tuile(s, x, HAUT + h + int(0.4 * CM), w, h, f"{round(100 * conso / arbitre) if arbitre else 0} %", c.t("tuile_consomme"), TONS["noir"])
    _tuile(s, x, HAUT + 2 * (h + int(0.4 * CM)), w, h, str(depassements), c.t("tuile_depassement" if depassements <= 1 else "tuile_depassements"), TONS["rouge"] if depassements else TONS["gris"])
    if o.pied or o.note:
        note(s, MARGE, fin + int(0.6 * CM), largeur_tableau, o.pied or o.note or "", h=int(1.1 * CM))


_TON_COUVERTURE = {"couvert": "vert", "partiel": "bleu", "aucune": "orange", "resorbe": "gris"}
_TON_PRIORITE = {"haute": "rouge", "moyenne": "orange", "basse": "gris"}


def _gap(c: _Contexte, o: SlideGap) -> None:
    s = c.slide(o.titre or c.t("gap_titre"), o.sous_titre)
    avec_domaine = any(g.domaine for g in o.lignes)
    avec_priorite = any(g.priorite for g in o.lignes)
    colonnes = ([Colonne(c.t("domaine"), 1.6)] if avec_domaine else []) + [Colonne(c.t("gap_principal"), 3.4)] + ([Colonne(c.t("priorite"), 1.1)] if avec_priorite else []) + [Colonne(c.t("couverture"), 1.5), Colonne(c.t("echeance"), 1.0)]
    lignes = []
    for g in o.lignes:
        cellules: list[Cellule | str] = ([g.domaine or ""] if avec_domaine else []) + [g.gap]
        if avec_priorite:
            cellules.append(Cellule(c.t(f"priorite_{g.priorite}"), _TON_PRIORITE[g.priorite]) if g.priorite else "")
        cellules += [Cellule(c.t(f"couverture_{g.couverture}"), _TON_COUVERTURE[g.couverture]), g.echeance or "—"]
        lignes.append(Ligne(cellules, groupe=g.fondation))
    tableau = Tableau(colonnes, lignes, colonne_groupe=Colonne(c.t("enjeu"), 1.6, True), alternance=False, hauteur_ligne=int(0.9 * CM))
    fin = dessiner_tableau(s, tableau, MARGE, HAUT, c.utile)
    if o.note:
        note(s, MARGE, fin + int(0.6 * CM), c.utile, o.note, h=int(1.1 * CM))


_TON_POSITION_TIME = {"invest": "vert", "migrate": "orange", "eliminate": "rouge", "tolerate": "bleu"}


def _application(c: _Contexte, o: SlideApplication) -> None:
    s = c.slide(o.titre or c.t("application_titre"), o.sous_titre)
    lignes = [
        Ligne([a.nom, a.domaine or "—", c.t(f"criticite_{a.criticite}"), c.t(f"cycle_{a.cycle_de_vie}"), Cellule(c.t(f"position_{a.position_time}"), _TON_POSITION_TIME[a.position_time]) if a.position_time else Cellule(c.t("position_aucune"), "gris"), Cellule("" if a.note is None else f"{a.note:.1f}".replace(".", ","), ratio=None if a.note is None else a.note / 5, inline=True)])
        for a in o.lignes
    ]
    tableau = Tableau(
        [Colonne(c.t("application"), 1.4, True), Colonne(c.t("domaine"), 1.8), Colonne(c.t("criticite"), 1.1), Colonne(c.t("cycle_de_vie"), 1.8), Colonne(c.t("position_time"), 1.5), Colonne(c.t("note"), 1.6)],
        lignes,
    )
    fin = dessiner_tableau(s, tableau, MARGE, HAUT, c.utile)
    if o.note:
        note(s, MARGE, fin + int(0.6 * CM), c.utile, o.note, h=int(1.1 * CM))


_TON_GRAVITE = {"mineure": "gris", "moyenne": "orange", "majeure": "rouge"}
_TON_ETAT_NC = {"ouverte": "orange", "acceptee": "bleu", "en_remediation": "vert", "levee": "gris"}


def _regles_ecart(c: _Contexte, o: SlideReglesEcart) -> None:
    s = c.slide(o.titre or c.t("regle_titre"), o.sous_titre)
    lignes = [Ligne([Cellule(r.regle), r.objet, Cellule(c.t(f"gravite_{r.gravite}"), _TON_GRAVITE[r.gravite]), r.decision or "—", r.echeance or "—", Cellule(c.t(f"nc_{r.etat}"), _TON_ETAT_NC[r.etat])]) for r in o.lignes]
    tableau = Tableau(
        [Colonne(c.t("regle"), 2.4, True), Colonne(c.t("objet_concerne"), 1.2), Colonne(c.t("gravite"), 1.5), Colonne(c.t("decision_liee"), 1.2), Colonne(c.t("echeance"), 1.0), Colonne(c.t("etat"), 1.3)],
        lignes,
        hauteur_ligne=int(1.2 * CM),
        lignes_texte=2,
    )
    fin = dessiner_tableau(s, tableau, MARGE, HAUT, c.utile)
    if o.note:
        note(s, MARGE, fin + int(0.6 * CM), c.utile, o.note)


_TON_DECISION = {"brouillon": "gris", "soumise": "orange", "acceptee": "vert", "rejetee": "rouge", "remplacee": "gris", "depreciee": "gris"}


def _date_fr(iso: str) -> str:
    a, m, j = iso.split("-")
    return f"{j}/{m}/{a}"


def _instance(c: _Contexte, o: SlideInstance) -> None:
    s = c.slide(o.titre or c.t("instance_titre"), o.sous_titre)
    gauche = int(c.utile * 0.62)
    f = forme(s, MARGE, HAUT, gauche, int(1.5 * CM), FOND_NOTE, rond=0.1)
    cols = [(c.t("instance"), o.instance), (c.t("date"), _date_fr(o.date)), (c.t("duree"), f"{o.duree_min} {c.t('minutes')}"), (c.t("membres"), str(o.membres))]
    cw = gauche // 4
    for i, (k, v) in enumerate(cols):
        zone(s, MARGE + i * cw + int(0.3 * CM), HAUT + int(0.1 * CM), cw, int(1.3 * CM), [(k, 10, ENCRE, True), (v, 12, ENCRE, False)], ancre=MSO_ANCHOR.MIDDLE)
    lignes = [Ligne([str(i), sj.sujet, c.t(f"sujet_{sj.type}"), f"{sj.duree_min} {c.t('minutes')}" if sj.duree_min else "", sj.porteur or "", Cellule(c.t(f"decision_{sj.etat}"), _TON_DECISION[sj.etat]) if sj.etat else ""]) for i, sj in enumerate(o.sujets, 1)]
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
    lignes_issues = (len(o.issues[:6]) + 1) // 2
    h_issues = int((1.3 + 0.9 * max(lignes_issues, 1)) * CM)
    forme(s, x, HAUT, w, h_issues, FOND_NOTE, rond=0.08)
    zone(s, x + int(0.3 * CM), HAUT + int(0.1 * CM), w, int(0.8 * CM), [(c.t("issues"), 15, ENCRE, True)])
    for i, p in enumerate(o.issues[:6]):
        pastille(s, x + int(0.4 * CM) + (i % 2) * int(3.9 * CM), HAUT + int(1.1 * CM) + (i // 2) * int(0.9 * CM), int(3.7 * CM), f"{p.nombre} · {c.t(f'decision_{p.statut}')}", _TON_DECISION[p.statut])
    livrables = ([c.t("livrable_odj").format(date=_date_fr(o.ordre_du_jour_valide_le))] if o.ordre_du_jour_valide_le else []) + ([c.t("livrable_pack").format(date=_date_fr(o.pack_envoye_le))] if o.pack_envoye_le else []) + ([c.t("livrable_actions").format(n=o.actions_a_suivre)] if o.actions_a_suivre else [])
    y2 = HAUT + h_issues + int(0.3 * CM)
    forme(s, x, y2, w, int(2.8 * CM), FOND_NOTE, rond=0.08)
    zone(s, x + int(0.3 * CM), y2 + int(0.1 * CM), w - int(0.6 * CM), int(2.6 * CM), [(c.t("livrables"), 15, ENCRE, True)] + [(li, 12, DISCRET, False) for li in livrables], ancre=MSO_ANCHOR.TOP)


def _equipe(c: _Contexte, o: SlideEquipe) -> None:
    s = c.slide(o.titre or c.t("equipe_titre"), o.sous_titre)
    gauche = int(c.utile * 0.64)
    graphiques.aire_empilee(s, o.aire, MARGE, HAUT, gauche, int(c.hauteur - HAUT - 2.2 * CM))
    x = MARGE + gauche + int(0.5 * CM)
    w = c.utile - gauche - int(0.5 * CM)
    h = int(2.9 * CM)
    for i, e in enumerate(o.equipes):
        y = HAUT + i * (h + int(0.3 * CM))
        forme(s, x, y, w, h, FOND_NOTE, FILET, rond=0.08)
        zone(s, x + int(0.2 * CM), y + int(0.1 * CM), w - int(4.4 * CM), int(0.9 * CM), [(e.nom, 14, ENCRE, True)])
        if e.portefeuille:
            pastille(s, x + w - int(4.0 * CM), y + int(0.25 * CM), int(3.8 * CM), e.portefeuille, "bleu", h=int(0.6 * CM), pt=10)
        # Une pastille ronde par personne : internes en encre, externes en orange.
        d = int(0.42 * CM)
        for k in range(min(e.internes + e.externes, 14)):
            forme(s, x + int(0.3 * CM) + k * int(0.6 * CM), y + int(1.15 * CM), d, d, TONS["noir"] if k < e.internes else TONS["orange"], rond=0.5)
        cout = f" · {_k(e.cout_annuel_k)} {c.t('par_an')}" if e.cout_annuel_k is not None else ""
        zone(s, x + int(0.2 * CM), y + int(1.75 * CM), w - int(0.4 * CM), int(0.9 * CM), f"{e.internes} {c.t('internes')} · {e.externes} {c.t('externes')}{cout}", pt=12, couleur=DISCRET)


def _scenario(c: _Contexte, o: SlideScenario) -> None:
    s = c.slide(o.titre or c.t("scenario_titre"), o.sous_titre)
    largeur_tableau = int(c.utile * 0.6) if o.courbes else c.utile
    lignes = [Ligne([Cellule(p.texte, p.ton) for p in sc.criteres], groupe=sc.nom) for sc in o.scenarios]
    tableau = Tableau(
        [Colonne(t, 1.0) for t in o.criteres],
        [Ligne(li.cellules, groupe=None) for li in lignes],
        colonne_groupe=Colonne(c.t("scenario"), 2.3, True),
        hauteur_ligne=int(1.3 * CM),
        pt=12,
    )
    # Une ligne = un scénario : le nom est le « groupe » de sa seule ligne, il faut donc le répéter.
    for li, sc in zip(tableau.lignes, o.scenarios):
        li.groupe = sc.nom
    fin = dessiner_tableau(s, tableau, MARGE, HAUT, largeur_tableau)
    if o.courbes:
        x = MARGE + largeur_tableau + int(0.5 * CM)
        zone(s, x, HAUT, c.utile - largeur_tableau - int(0.5 * CM), int(0.9 * CM), [(o.courbes.titre, 13, ENCRE, True)])
        graphiques.courbes(s, o.courbes, x, HAUT + int(0.9 * CM), c.utile - largeur_tableau - int(0.5 * CM), int(7.5 * CM))
    if o.note:
        note(s, MARGE, max(fin, HAUT + int(8.4 * CM)) + int(0.6 * CM), c.utile, o.note)


def _cout_equipe(c: _Contexte, o: SlideCoutEquipe) -> None:
    s = c.slide(o.titre or c.t("cout_equipe_titre"), o.sous_titre)
    gauche = int(c.utile * 0.62) if o.lecture else c.utile
    h = int(2.6 * CM)
    plafond = max([max(li.capacite_k or 0, li.cout_k or 0) for li in o.lignes] + [1]) * 1.1
    for i, li in enumerate(o.lignes):
        y = HAUT + i * h
        zone(s, MARGE, y, gauche * 0.55, int(0.7 * CM), [(li.portefeuille, 13, ENCRE, True)])
        capacite = c.t("capacite_trim").format(k=_k(li.capacite_k)) if li.capacite_k is not None else c.t("capacite_non_fixee")
        zone(s, MARGE + gauche * 0.4, y, gauche * 0.6, int(0.7 * CM), capacite, pt=12, couleur=DISCRET, align=PP_ALIGN.RIGHT)
        # La barre est le coût ; le trait noir est le repère de capacité fixée.
        forme(s, MARGE, y + int(0.8 * CM), gauche, int(0.7 * CM), FILET, rond=0.2)
        if li.cout_k is not None:
            forme(s, MARGE, y + int(0.8 * CM), max(int(gauche * li.cout_k / plafond), int(0.3 * CM)), int(0.7 * CM), ton("rouge" if li.capacite_k is not None and li.cout_k > li.capacite_k else "bleu"), rond=0.2, nom=f"cout-{li.portefeuille}")
        if li.capacite_k is not None:
            repere = MARGE + int(gauche * li.capacite_k / plafond)
            filet(s, repere, y + int(0.7 * CM), repere, y + int(1.6 * CM), ENCRE, 2.25)
        if li.cout_k is None or li.capacite_k is None:
            ecart, couleur = c.t("ecart_non_calcule"), "gris"
            tx = c.t(f"situation_{li.situation}") if li.situation else (c.t("cout_non_saisi") if li.cout_k is None else c.t("capacite_non_fixee"))
            if li.cout_k is not None:
                tx = c.t("cout_equipes_k").format(k=_k(li.cout_k)) + " · " + tx
        else:
            ecart_k = li.capacite_k - li.cout_k
            ecart, couleur = _signe(ecart_k), "vert" if ecart_k >= 0 else "rouge"
            tx = c.t("cout_disponible" if ecart_k >= 0 else "cout_depassement").format(k=_k(li.cout_k))
        pastille(s, MARGE, y + int(1.65 * CM), int(4.0 * CM), ecart, couleur, h=int(0.65 * CM))
        zone(s, MARGE + int(4.2 * CM), y + int(1.6 * CM), gauche - int(4.2 * CM), int(0.75 * CM), tx, pt=12, couleur=DISCRET)
    if o.lecture:
        x = MARGE + gauche + int(0.6 * CM)
        w = c.utile - gauche - int(0.6 * CM)
        forme(s, x, HAUT, w, int(7.6 * CM), FOND_NOTE, rond=0.04)
        zone(s, x + int(0.3 * CM), HAUT + int(0.2 * CM), w - int(0.6 * CM), int(6.6 * CM), [(c.t("lecture_titre"), 14, ENCRE, True)] + [(li, 12, DISCRET, False) for li in o.lecture], ancre=MSO_ANCHOR.TOP)


_SUFFIXE_UNITE = {"pourcentage": " %", "nombre": "", "euros": " €", "heures": " h", "minutes": " min"}


def _nombre(v: float) -> str:
    return f"{v:.1f}".rstrip("0").rstrip(".").replace(".", ",") if v != int(v) else str(int(v))


def _valeur_resultat(c: _Contexte, r) -> str:  # type: ignore[no-untyped-def]
    """« actuel / cible unité », ou « à mesurer » tant que la valeur ou la cible manque : le domaine a déjà calculé la progression."""
    if r.progression is None:
        return c.t("a_mesurer")
    return f"{_nombre(r.actuel)} / {_nombre(r.cible)}{_SUFFIXE_UNITE[r.unite]}"


def _enjeux(c: _Contexte, o: SlideEnjeux) -> None:
    s = c.slide(o.titre or c.t("enjeux_titre"), o.sous_titre)
    n = max(len(o.strategiques), 1)
    ecart = int(0.4 * CM)
    w = (c.utile - (n - 1) * ecart) // 3 if n < 3 else (c.utile - (n - 1) * ecart) // n
    bas = c.hauteur - int((4.6 if o.note else 2.0) * CM)
    for i, st in enumerate(o.strategiques):
        x = MARGE + i * (w + ecart)
        forme(s, x, HAUT, w, bas - HAUT, FOND_NOTE, FILET, rond=0.03)
        tete = forme(s, x, HAUT, w, int(1.5 * CM), TONS["noir"], rond=0.12)
        ecrire(tete, couper_titre(f"{i + 1} · {st.titre}", w, 14), pt=14, couleur=BLANC, gras=True, marges=(0.4, 0.05))
        y = HAUT + int(1.8 * CM)
        for en in st.enjeux:
            zone(s, x + int(0.3 * CM), y, w - int(0.6 * CM), int(0.8 * CM), [(en.titre, 13, ENCRE, True)])
            filet(s, x + int(0.4 * CM), y + int(0.85 * CM), x + w - int(0.4 * CM), y + int(0.85 * CM))
            y += int(1.0 * CM)
            for r in en.resultats:
                zone(s, x + int(0.3 * CM), y, int(w * 0.6), int(1.0 * CM), couper(r.libelle, int(w * 0.6), 11, 2), pt=11, couleur=DISCRET)
                zone(s, x + int(w * 0.55), y, int(w * 0.42), int(0.5 * CM), _valeur_resultat(c, r), pt=11, couleur=ENCRE, gras=True, align=PP_ALIGN.RIGHT)
                pastille(s, x + w - int(2.3 * CM), y + int(0.5 * CM), int(2.1 * CM), c.t(f"mode_{r.mode}"), "bleu", h=int(0.42 * CM), pt=8)
                barre(s, x + int(0.4 * CM), y + int(1.05 * CM), w - int(0.8 * CM), (r.progression or 0) / 100, "bleu" if r.progression is not None else "gris", h=int(0.2 * CM))
                y += int(1.55 * CM)
            y += int(0.3 * CM)
    if o.note:
        note(s, MARGE, bas + int(0.4 * CM), c.utile, o.note, h=int(1.5 * CM))


def couper_titre(texte: str, largeur: int, pt: float) -> str:
    return couper(texte, largeur - int(0.8 * CM), pt, lignes=2, gras=True)


_COUVERTURE_CAPACITE = {"couverte": "vert", "partielle": "orange", "sans_application": "rouge", "redondante": "bleu"}


def _capacites(c: _Contexte, o: SlideCapacites) -> None:
    s = c.slide(o.titre or c.t("capacites_titre"), o.sous_titre)
    pt, h_tuile, pas = 12, int(0.85 * CM), int(0.25 * CM)
    colonnes = 2
    w_col = (c.utile - int(0.5 * CM)) // colonnes
    y_col = [HAUT] * colonnes
    fonds = ["EAF1F8", "E8F3EC", "F1EAF5", "FBF2DF", "F2F3F5", "EAF1F8", "E8F3EC", "F1EAF5"]
    from pptx.dml.color import RGBColor

    for k, z in enumerate(o.zones):
        # Mise en rangées : une tuile par capacité, largeur selon le texte, retour à la ligne quand la zone est pleine.
        rangees: list[list[tuple[str, int, int]]] = [[]]
        reste = w_col - int(0.6 * CM)
        for cap in z.capacites:
            tw = largeur_texte_tuile(cap.nom, pt)
            if tw > reste and rangees[-1]:
                rangees.append([])
                reste = w_col - int(0.6 * CM)
            rangees[-1].append((cap.nom, tw, cap.couverture))
            reste -= tw + pas
        hauteur_zone = int(1.1 * CM) + len(rangees) * (h_tuile + pas) + int(0.2 * CM)
        i = y_col.index(min(y_col))
        x, y = MARGE + i * (w_col + int(0.5 * CM)), y_col[i]
        forme(s, x, y, w_col, hauteur_zone, RGBColor.from_string(fonds[k % len(fonds)]), rond=0.04, nom=f"zone-{z.nom}")
        zone(s, x + int(0.3 * CM), y + int(0.1 * CM), w_col, int(0.8 * CM), [(z.nom, 13, ENCRE, True)])
        for r, rangee in enumerate(rangees):
            cx = x + int(0.3 * CM)
            for nom, tw, mat in rangee:
                t = forme(s, cx, y + int(1.0 * CM) + r * (h_tuile + pas), tw, h_tuile, CLAIRS[_COUVERTURE_CAPACITE[mat]], rond=0.15, nom=f"capacite-{nom}")
                ecrire(t, nom, pt=pt, couleur=ENCRE, align=PP_ALIGN.CENTER, marges=(0.1, 0))
                cx += tw + pas
        y_col[i] += hauteur_zone + int(0.35 * CM)
    # Légende de maturité.
    y = max(y_col) + int(0.1 * CM)
    zone(s, MARGE, y, int(2.4 * CM), int(0.7 * CM), c.t("couverture"), pt=12)
    cx = MARGE + int(2.4 * CM)
    for cod in ("couverte", "partielle", "sans_application", "redondante"):
        t = forme(s, cx, y + int(0.05 * CM), int(3.4 * CM), int(0.6 * CM), CLAIRS[_COUVERTURE_CAPACITE[cod]], rond=0.5)
        ecrire(t, c.t(f"couverture_cap_{cod}"), pt=11, gras=True, align=PP_ALIGN.CENTER, marges=(0.05, 0))
        cx += int(3.6 * CM)


def largeur_texte_tuile(nom: str, pt: float) -> int:
    return largeur_texte(nom, pt) + int(0.7 * CM)


def _lots(c: _Contexte, o: SlideLots) -> None:
    s = c.slide(o.titre or c.t("lots_titre"), o.sous_titre)
    n = max(len(o.vagues), 1)
    ecart = int(0.4 * CM)
    # Zone de droite (lecture) : un tiers de la largeur quand il y a un commentaire ou des faits à dire.
    gauche = int(c.utile * 0.68) if o.lecture else c.utile
    w = (gauche - (n - 1) * ecart) // max(n, 3)
    bas = c.hauteur - int(1.6 * CM)
    for i, v in enumerate(o.vagues):
        x = MARGE + i * (w + ecart)
        forme(s, x, HAUT, w, bas - HAUT, FOND_NOTE, FILET, rond=0.03)
        tete = forme(s, x, HAUT, w, int(1.5 * CM), ton(v.ton), rond=0.1)
        ecrire(tete, [(v.titre, 14, BLANC, True)] + ([(v.sous_titre, 10, BLANC, False)] if v.sous_titre else []), marges=(0.4, 0.05))
        y = HAUT + int(1.8 * CM)
        for lot in v.lots:
            hauteur = int(2.8 * CM) if lot.conflit else int(2.5 * CM)
            forme(s, x + int(0.25 * CM), y, w - int(0.5 * CM), hauteur, BLANC, ton("rouge") if lot.conflit else FILET, rond=0.06)
            zone(s, x + int(0.4 * CM), y + int(0.1 * CM), w - int(0.8 * CM), int(1.2 * CM), couper(lot.titre, w - int(0.8 * CM), 12, 2, True), pt=12, gras=True, ancre=MSO_ANCHOR.TOP)
            if lot.portefeuille:
                pastille(s, x + w - int(2.7 * CM), y + int(1.35 * CM), int(2.4 * CM), lot.portefeuille, "bleu", h=int(0.5 * CM), pt=9)
            detail = " · ".join(
                ([c.t("lot_demarrage").format(trimestre=f"{lot.demarrage[5:]} {lot.demarrage[:4]}")] if lot.demarrage else [c.t("lot_non_place")])
                + ([c.t("lot_attend").format(n=lot.attend)] if lot.attend else [])
                + ([c.t("lot_regroupee")] if lot.regroupee else [])
            )
            zone(s, x + int(0.4 * CM), y + int(1.3 * CM), int(w * 0.5), int(0.6 * CM), detail, pt=9, couleur=DISCRET)
            if lot.conflit:
                zone(s, x + int(0.4 * CM), y + int(2.0 * CM), w - int(0.8 * CM), int(0.6 * CM), lot.conflit, pt=9, couleur=ton("rouge"), gras=True)
            elif lot.avancement is not None:
                barre(s, x + int(0.45 * CM), y + int(2.1 * CM), w - int(0.9 * CM), lot.avancement, "vert" if lot.avancement >= 0.5 else "bleu", h=int(0.2 * CM))
            y += hauteur + int(0.3 * CM)
    if o.lecture:
        x = MARGE + gauche + int(0.5 * CM)
        largeur = c.utile - gauche - int(0.5 * CM)
        forme(s, x, HAUT, largeur, bas - HAUT, FOND_NOTE, FILET, rond=0.03)
        zone(
            s, x + int(0.3 * CM), HAUT + int(0.2 * CM), largeur - int(0.6 * CM), bas - HAUT - int(0.4 * CM),
            [(c.t("lecture_titre"), 14, ENCRE, True), (c.t("lecture_par_ia" if o.lecture_par_ia else "lecture_faits"), 9, DISCRET, False)]
            + [(li, 12, ENCRE, False) for li in o.lecture],
            ancre=MSO_ANCHOR.TOP,
        )


def _decisions(c: _Contexte, o: SlideDecisions) -> None:
    s = c.slide(o.titre or c.t("decisions_titre"), o.sous_titre)
    ecart = int(0.5 * CM)
    w = (c.utile - ecart) // 2
    h = int(5.3 * CM)
    for i, carte in enumerate(o.cartes):
        x = MARGE + (i % 2) * (w + ecart)
        y = HAUT + (i // 2) * (h + ecart)
        forme(s, x, y, w, h, TONS["noir"], rond=0.05)
        rond = forme(s, x + int(0.5 * CM), y + int(0.5 * CM), int(0.9 * CM), int(0.9 * CM), BLANC, rond=0.5)
        ecrire(rond, str(i + 1), pt=14, couleur=ENCRE, gras=True, align=PP_ALIGN.CENTER, marges=(0, 0))
        zone(s, x + int(1.6 * CM), y + int(0.35 * CM), w - int(5.2 * CM), int(1.3 * CM), couper(carte.titre, w - int(5.2 * CM), 17, 2, True), pt=17, couleur=BLANC, gras=True)
        pastille(s, x + w - int(3.4 * CM), y + int(0.6 * CM), int(3.0 * CM), c.t(f"decision_{carte.statut}"), _TON_DECISION[carte.statut])
        zone(s, x + int(0.5 * CM), y + int(1.8 * CM), w - int(1.0 * CM), int(2.2 * CM), couper(carte.texte, w - int(1.0 * CM), 13, 3), pt=13, couleur=BLANC, ancre=MSO_ANCHOR.TOP)
        pied = " · ".join(
            ([c.t("decideur").format(nom=carte.decideur)] if carte.decideur else [])
            + ([carte.reference] if carte.reference else [])
            + ([c.t("decision_bloque").format(initiative=carte.bloque)] if carte.bloque else [])
            + ([c.t("decision_attente").format(n=carte.attente_jours)] if carte.attente_jours is not None else [])
        )
        zone(s, x + int(0.5 * CM), y + h - int(1.1 * CM), w - int(1.0 * CM), int(0.8 * CM), couper(pied, w - int(1.0 * CM), 10, 1), pt=10, couleur=CLAIRS["gris"])
    if o.note:
        lignes = (len(o.cartes) + 1) // 2
        note(s, MARGE, HAUT + lignes * (h + ecart), c.utile, o.note, h=int(1.1 * CM))


def _index_mois(valeur: str) -> int:
    annee, mois = valeur.split("-")
    return int(annee) * 12 + int(mois) - 1


def _gantt(c: _Contexte, o: SlideGantt) -> None:
    from pptx.enum.dml import MSO_LINE
    from pptx.enum.shapes import MSO_SHAPE
    from pptx.util import Emu

    s = c.slide(o.titre or c.t("gantt_titre"), o.sous_titre)
    etiquettes = int(3.2 * CM)
    x0, largeur = MARGE + etiquettes, c.utile - etiquettes
    debut = _index_mois(o.debut)
    pas = largeur / o.nb_mois
    px = lambda mois: int(x0 + (mois - debut) * pas)  # noqa: E731
    bas = c.hauteur - int(2.4 * CM)
    # En-têtes : années puis trimestres ; un trait vertical à chaque trimestre.
    for m in range(debut, debut + o.nb_mois):
        mois_dans_annee = m % 12
        if m == debut or mois_dans_annee == 0:
            fin_annee = min(debut + o.nb_mois, m + 12 - mois_dans_annee)
            zone(s, px(m), HAUT, px(fin_annee) - px(m), int(0.6 * CM), [(str(m // 12), 11, ENCRE, True)])
        if mois_dans_annee % 3 == 0 or m == debut:
            n = mois_dans_annee // 3 + 1
            zone(s, px(m), HAUT + int(0.6 * CM), int(3 * pas), int(0.6 * CM), c.t("trimestre").format(n=n), pt=10, couleur=DISCRET)
            filet(s, px(m), HAUT + int(1.2 * CM), px(m), bas)
    y = HAUT + int(1.5 * CM)
    # Pas vertical adapté : toutes les barres tiennent entre l'en-tête et le pied (0,85 cm par barre au mieux).
    nb_barres = sum(len(g.barres) for g in o.groupes)
    place = bas - int((1.8 if o.jalons else 0.4) * CM) - y
    pas_y = max(min(int(0.85 * CM), int((place - len(o.groupes) * 0.5 * CM) / max(nb_barres, 1))), int(0.3 * CM))
    h_barre = int(pas_y * 0.7)
    pt_barre = 9 if pas_y >= int(0.7 * CM) else 7
    for g in o.groupes:
        zone(s, MARGE, y, etiquettes, int(0.7 * CM), [(g.nom, 12, ENCRE, True)], ancre=MSO_ANCHOR.TOP)
        for b in g.barres:
            d, f = max(_index_mois(b.debut), debut), min(_index_mois(b.fin) + 1, debut + o.nb_mois)
            if f <= d:
                continue
            if b.marge_jusqua:
                fm = min(_index_mois(b.marge_jusqua) + 1, debut + o.nb_mois)
                if fm > f:
                    forme(s, px(f), y, px(fm) - px(f), h_barre, RGBColor.from_string("E8DDBF"), rond=0.2, nom=f"marge-{b.libelle}")
            if b.externe:
                bar = forme(s, px(d), y, px(f) - px(d), h_barre, None, DISCRET, rond=0.2, nom=f"barre-{b.libelle}")
                bar.line.dash_style = MSO_LINE.DASH
                couleur_texte = DISCRET
            else:
                bar = forme(s, px(d), y, px(f) - px(d), h_barre, ton(b.ton), rond=0.2, nom=f"barre-{b.libelle}")
                couleur_texte = BLANC
            ecrire(bar, couper(b.libelle, px(f) - px(d) - int(0.2 * CM), pt_barre), pt=pt_barre, couleur=couleur_texte, marges=(0.1, 0))
            y += pas_y
        y += int(0.5 * CM)
    # Jalons : losanges sur une ligne en bas, libellé dessous.
    yj = min(max(y, bas - int(1.8 * CM)), bas - int(1.2 * CM))
    for j in o.jalons:
        m = _index_mois(j.mois)
        if not debut <= m < debut + o.nb_mois:
            continue
        cx = int(x0 + (m - debut + 0.5) * pas)
        d = s.shapes.add_shape(MSO_SHAPE.DIAMOND, Emu(cx - int(0.3 * CM)), Emu(yj), Emu(int(0.6 * CM)), Emu(int(0.6 * CM)))
        d.fill.solid()
        d.fill.fore_color.rgb = ton("orange")
        d.line.fill.background()
        sans_style(d)
        d.name = f"jalon-{j.libelle}"
        zone(s, cx - int(1.5 * CM), yj + int(0.6 * CM), int(3 * CM), int(0.6 * CM), j.libelle, pt=9, align=PP_ALIGN.CENTER)
    legende = ([c.t("gantt_legende_jalons")] if o.jalons else []) + ([c.t("gantt_legende_marge")] if any(b.marge_jusqua for g in o.groupes for b in g.barres) else []) + ([c.t("gantt_legende_externe")] if any(b.externe for g in o.groupes for b in g.barres) else [])
    if legende:
        zone(s, MARGE, bas + int(0.2 * CM), c.utile, int(0.7 * CM), " · ".join(legende), pt=10, couleur=DISCRET)
    if o.note:
        note(s, MARGE, bas + int(0.1 * CM), c.utile, o.note, h=int(0.9 * CM), pt=11)


# Géométrie de la carte TIME du front (packages/front/app/utils/carte-time.ts) : vue 780 × 560, seuil entre 2 et 3 sur chaque axe.
_VUE_L, _VUE_H, _X0, _X1, _Y0, _Y1 = 780, 560, 70, 760, 20, 500
_x_sante = lambda n: _X0 + ((n - 0.5) / 5) * (_X1 - _X0)  # noqa: E731
_y_adequation = lambda n: _Y0 + ((5.9 - n) / 5.7) * (_Y1 - _Y0)  # noqa: E731
_FONDS_TIME = {"migrate": "FCF3E3", "invest": "E7F5EE", "eliminate": "FBE9E9", "tolerate": "F0F2F6"}


def _time(c: _Contexte, o: SlideTime) -> None:
    from pptx.dml.color import RGBColor
    from pptx.enum.dml import MSO_LINE
    from pptx.enum.shapes import MSO_SHAPE
    from pptx.util import Emu

    s = c.slide(o.titre or c.t("time_titre"), o.sous_titre)
    cadre_l = int(c.utile * 0.68)
    cadre_h = c.hauteur - HAUT - int(2.3 * CM)
    k = min(cadre_l / _VUE_L, cadre_h / _VUE_H)
    px = lambda v: int(MARGE + v * k)  # noqa: E731
    py = lambda v: int(HAUT + v * k)  # noqa: E731
    pl = lambda v: max(int(v * k), 1)  # noqa: E731
    xs, ys = _x_sante(2.5), _y_adequation(2.5)
    quadrants = [
        ("migrate", _X0, _Y0, xs - _X0, ys - _Y0, True),
        ("invest", xs, _Y0, _X1 - xs, ys - _Y0, True),
        ("eliminate", _X0, ys, xs - _X0, _Y1 - ys, False),
        ("tolerate", xs, ys, _X1 - xs, _Y1 - ys, False),
    ]
    for code, qx, qy, ql, qh, haut in quadrants:
        forme(s, px(qx), py(qy), pl(ql), pl(qh), RGBColor.from_string(_FONDS_TIME[code]), rond=0.04, nom=f"quadrant-{code}")
        ty = qy + 6 if haut else qy + qh - 44
        zone(s, px(qx + 8), py(ty), pl(ql - 16), pl(40), [(c.t(f"time_{code}"), 13, ENCRE, True), (c.t(f"time_{code}_sous"), 9, DISCRET, False)], ancre=MSO_ANCHOR.TOP)
    for n in range(1, 6):
        zone(s, px(_x_sante(n) - 15), py(_Y1 + 4), pl(30), pl(22), str(n), pt=10, couleur=DISCRET, align=PP_ALIGN.CENTER)
        zone(s, px(_X0 - 32), py(_y_adequation(n) - 11), pl(26), pl(22), str(n), pt=10, couleur=DISCRET, align=PP_ALIGN.RIGHT)
    zone(s, px(_X0), py(_Y1 + 28), pl(_X1 - _X0), pl(24), c.t("axe_sante"), pt=11, couleur=DISCRET, align=PP_ALIGN.CENTER)
    # Axe vertical : titre en haut à gauche plutôt que pivoté (lisible sans rotation dans tous les lecteurs).
    zone(s, px(0), py(_Y0 - 18), pl(300), pl(20), c.t("axe_adequation"), pt=10, couleur=DISCRET)

    for p in o.points:
        d = s.shapes.add_shape(MSO_SHAPE.OVAL, Emu(px(p.cx - p.r)), Emu(py(p.cy - p.r)), Emu(pl(2 * p.r)), Emu(pl(2 * p.r)))
        sans_style(d)
        d.name = f"bulle-{p.titre}"
        if p.inconnu:
            d.fill.solid()
            d.fill.fore_color.rgb = BLANC
            d.line.color.rgb = ton(p.ton)
            d.line.dash_style = MSO_LINE.DASH
        else:
            d.fill.solid()
            d.fill.fore_color.rgb = ton(p.ton)
            d.line.color.rgb = BLANC
        d.line.width = Pt(1.5)
        if p.decide:
            a = s.shapes.add_shape(MSO_SHAPE.OVAL, Emu(px(p.cx - p.r - 6)), Emu(py(p.cy - p.r - 6)), Emu(pl(2 * p.r + 12)), Emu(pl(2 * p.r + 12)))
            sans_style(a)
            a.fill.background()
            a.line.color.rgb = ton("rouge")
            a.line.dash_style = MSO_LINE.DASH
            a.line.width = Pt(1.5)
            zone(s, px(p.cx - 60), py(p.cy - p.r - 26), pl(120), pl(16), c.t("decide_time").format(time=p.decide), pt=8, couleur=ton("rouge"), gras=True, align=PP_ALIGN.CENTER, marges=(0, 0))
        if p.a_revoir:
            r = forme(s, px(p.cx + p.r * 0.72 - 5), py(p.cy - p.r * 0.72 - 5), pl(10), pl(10), ton("orange"), BLANC, rond=0.5)
            r.name = "a-revoir"
        e = p.etiquette
        lignes = [(p.titre, 9, ENCRE, True)] + ([(p.sous_titre, 7.5, DISCRET, False)] if p.sous_titre else [])
        larg = 150
        gauche = {"start": e.x, "middle": e.x - larg / 2, "end": e.x - larg}[e.ancre]
        align = {"start": PP_ALIGN.LEFT, "middle": PP_ALIGN.CENTER, "end": PP_ALIGN.RIGHT}[e.ancre]
        zone(s, px(gauche), py(e.y - 10), pl(larg), pl(34), lignes, align=align, ancre=MSO_ANCHOR.TOP, marges=(0, 0))

    x = MARGE + cadre_l + int(0.5 * CM)
    w = c.utile - cadre_l - int(0.5 * CM)
    y = HAUT
    for pan in o.panneaux:
        h = int(1.3 * CM) + len(pan.lignes) * int(0.6 * CM)
        forme(s, x, y, w, h, BLANC, FILET, rond=0.05)
        zone(s, x + int(0.2 * CM), y + int(0.1 * CM), w - int(1.8 * CM), int(0.9 * CM), [(pan.titre, 12, ENCRE, True)])
        if pan.badge is not None:
            b = forme(s, x + w - int(1.2 * CM), y + int(0.2 * CM), int(0.8 * CM), int(0.8 * CM), ton("rouge"), rond=0.5)
            ecrire(b, str(pan.badge), pt=10, couleur=BLANC, gras=True, align=PP_ALIGN.CENTER, marges=(0, 0))
        for i, li in enumerate(pan.lignes):
            zone(s, x + int(0.2 * CM), y + int(1.0 * CM) + i * int(0.6 * CM), w - int(0.4 * CM), int(0.6 * CM), couper(li, w - int(0.6 * CM), 10), pt=10, couleur=DISCRET)
        y += h + int(0.3 * CM)
    cx = MARGE
    for p in o.legende:
        pastille(s, cx, c.hauteur - int(2.0 * CM), int(3.2 * CM), p.texte, p.ton)
        cx += int(3.4 * CM)


_BUILDERS = {
    "portefeuille": _portefeuille,
    "budget": _budget,
    "gap": _gap,
    "application": _application,
    "regles_ecart": _regles_ecart,
    "instance": _instance,
    "equipe": _equipe,
    "scenario": _scenario,
    "cout_equipe": _cout_equipe,
    "enjeux": _enjeux,
    "capacites": _capacites,
    "lots": _lots,
    "decisions": _decisions,
    "gantt": _gantt,
    "time": _time,
}


def slide_objet(demande: DemandeSlideObjet) -> bytes:
    prs = gabarits.ouvrir(demande.langue, demande.client)
    contexte = _Contexte(prs, demande.langue)
    contexte.type_objet, contexte.date = demande.objet.type, demande.date or date.today().isoformat()
    _BUILDERS[demande.objet.type](contexte, demande.objet)  # type: ignore[arg-type]
    return _octets(prs)
