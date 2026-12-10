"""Deck de la porte B : sept slides fixes (garde, enjeux, OKR, budget, porteurs, trajectoire, attendus et décision) et au plus trois slides libres.

Tout est posé par le code : les faits arrivent calculés, le récit et les slides libres ont été vérifiés par l'API. Chaque texte de l'assistant est dans un cadre
« rédigé par l'assistant · à valider ». Sans récit (mode dégradé), les faits seuls sont mis en page.
"""

from datetime import date as Date

from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.slide import Slide
from pptx.util import Emu, Pt

from . import gabarits
from .charte import BLANC, BLEU, CM, DISCRET, ENCRE, FOND_NOTE, barre, largeur_texte, couper, ecrire, entete, filet, forme, pastille, pied, sans_style, ton, zone
from .libelles import traduire
from .modeles_deck import DemandeDeckPorteB, SlideLibre
from .slide_libre import cadre_assistant, dessiner_blocs, valeur_texte
from .slides import _octets
from .tableau import Cellule, Colonne, Ligne, Tableau, dessiner_tableau

MARGE = int(1.2 * CM)
HAUT = int(2.7 * CM)
FOND_SOMBRE = RGBColor.from_string("1F2937")
TUILE_SOMBRE = RGBColor.from_string("2B3748")
CLAIR_SOMBRE = RGBColor.from_string("D1D5DB")
MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]
TON_STATUT = {"fourni": "vert", "partiel": "orange", "non_demarre": "rouge"}
TON_NIVEAU = {"rouge": "rouge", "orange": "orange"}
TON_VOYANT = {"dans_enveloppe": "vert", "proche_plafond": "orange", "depassement": "rouge", "sans_enveloppe": "gris"}
TON_ISSUE = {"go": "vert", "go_avec_reserves": "bleu", "ajourne": "orange", "no_go": "rouge"}


def _date(iso: str | None) -> str:
    if not iso:
        return "—"
    d = Date.fromisoformat(iso)
    return f"{d.day}{'er' if d.day == 1 else ''} {MOIS[d.month - 1]} {d.year}"


def _trimestre(valeur: str | None) -> int | None:
    """« 2027-T3 » → index absolu du trimestre ; nul si le format est autre."""
    if not valeur or "-T" not in valeur:
        return None
    annee, n = valeur.split("-T", 1)
    return int(annee) * 4 + int(n) - 1 if annee.isdigit() and n in "1234" and n else None


def _ke(euros: float) -> int:
    return round(euros / 1000)


def _libelle_periode(valeur: str, langue: str) -> str:
    """« 2027-T1 » → « T1 2027 » ; tout autre format est affiché tel quel."""
    index = _trimestre(valeur)
    return valeur if index is None else _libelle_trimestre(index, langue)


def _libelle_trimestre(index: int, langue: str) -> str:
    return traduire(langue, "deck", "trimestre").format(n=index % 4 + 1, annee=index // 4)


class _Deck:
    def __init__(self, d: DemandeDeckPorteB) -> None:
        self.d, self.langue = d, d.langue
        self.prs = gabarits.ouvrir(d.langue, d.client)
        self.largeur, self.hauteur = int(self.prs.slide_width), int(self.prs.slide_height)
        self.utile = self.largeur - 2 * MARGE
        self.ini = d.faits.garde.initiative.id
        self.date = d.faits.garde.photographie.date
        self.ia = d.narration_par_ia and d.recit is not None

    def t(self, code: str) -> str:
        return traduire(self.langue, "deck", code)

    def slide(self, section: str, titre: str, sous_titre: str | None = None) -> Slide:
        s = self.prs.slides.add_slide(gabarits.mise_en_page(self.prs))
        entete(s, titre, sous_titre, self.largeur)
        pied(s, self.t("pied").format(ini=self.ini, section=self.t(f"s_{section}"), date=_date(self.date)), self.largeur, self.hauteur, numero=len(self.prs.slides))
        return s

    def recit(self, s: Slide, texte: str | None, x: int, y: int, w: int, titre_gras: str | None = None) -> int:
        """Cadre de l'assistant ; sans récit, une mention discrète « mis en forme à partir des faits »."""
        if texte is None or not self.ia:
            zone(s, x, y, w, int(0.7 * CM), self.t("faits_seuls"), pt=10, couleur=DISCRET)
            return y + int(0.7 * CM)
        lignes = [(f"{titre_gras} {texte}" if titre_gras else texte, False)]
        return cadre_assistant(s, x, y + int(0.3 * CM), w, lignes, self.t("assistant"))

    def inaccessible(self, s: Slide) -> None:
        f = forme(s, MARGE, HAUT, self.utile, int(2.2 * CM), FOND_NOTE, rond=0.05)
        ecrire(f, self.t("inaccessible"), pt=14, couleur=DISCRET, marges=(0.6, 0.1))


# --- 1. Garde -----------------------------------------------------------------------------------------------------------------------------------


def _garde(k: _Deck) -> None:
    g, d = k.d.faits.garde, k.d
    s = k.prs.slides.add_slide(gabarits.mise_en_page(k.prs))
    fond = forme(s, 0, 0, k.largeur, k.hauteur, FOND_SOMBRE, nom="fond-garde")
    s.shapes._spTree.remove(fond._element)  # noqa: SLF001
    s.shapes._spTree.insert(2, fond._element)  # noqa: SLF001
    forme(s, MARGE, int(3 * CM), int(0.25 * CM), int(5.2 * CM), ton("turquoise"))
    zone(s, MARGE + int(0.7 * CM), int(2.8 * CM), k.utile, int(0.8 * CM), k.t("porte_b").upper(), pt=13, couleur=RGBColor.from_string("9CC7D8"), gras=True)
    t = s.shapes.title
    if t is not None:
        t.text = g.initiative.titre
        t.left, t.top, t.width, t.height = Emu(MARGE + int(0.7 * CM)), Emu(int(3.6 * CM)), Emu(k.utile - int(0.7 * CM)), Emu(int(2.6 * CM))
        t.text_frame.vertical_anchor = MSO_ANCHOR.MIDDLE
        for p in t.text_frame.paragraphs:
            p.alignment = PP_ALIGN.LEFT
            for r in p.runs:
                r.font.size = Pt(36)
                r.font.bold = True
                r.font.color.rgb = BLANC
    portefeuille = f" · {g.portefeuille.libelle}" if g.portefeuille else ""
    zone(s, MARGE + int(0.7 * CM), int(6.3 * CM), k.utile, int(0.9 * CM), f"{g.initiative.id}{portefeuille}", pt=18, couleur=CLAIR_SOMBRE)
    avis = k.d.faits.porteurs.donnees.avis if k.d.faits.porteurs.statut == "ok" else None
    if avis is None or avis.avis is None:
        texte_avis = k.t("avis_non_requis") if avis is not None and not avis.requis else k.t("avis_non_rendu")
    else:
        texte_avis = traduire(k.langue, "avis_archi", avis.avis)
    tuiles = [
        (k.t("instance"), traduire(k.langue, "instance", g.porte.instance)),
        (k.t("seance"), _date(g.porte.prevue)),
        (k.t("avis_da"), texte_avis),
        (k.t("completude"), f"{g.score.pourcent} %"),
    ]
    w = (k.utile - 3 * int(0.5 * CM)) // 4
    for i, (lib, val) in enumerate(tuiles):
        x = MARGE + i * (w + int(0.5 * CM))
        forme(s, x, int(8.2 * CM), w, int(3.2 * CM), TUILE_SOMBRE, rond=0.08)
        zone(s, x + int(0.3 * CM), int(8.4 * CM), w - int(0.6 * CM), int(0.7 * CM), lib, pt=11, couleur=CLAIR_SOMBRE, ancre=MSO_ANCHOR.TOP)
        zone(s, x + int(0.3 * CM), int(9.2 * CM), w - int(0.6 * CM), int(2 * CM), couper(val, w - int(0.6 * CM), 18, 2, True), pt=18, couleur=BLANC, gras=True, ancre=MSO_ANCHOR.TOP)
    zone(s, MARGE, int(11.8 * CM), k.utile, int(1.4 * CM), [
        (f"{k.t('cycle')} : {traduire(k.langue, 'cycle_validation', g.initiative.validation)} · {k.t('etat')} : {traduire(k.langue, 'etat_porte', g.porte.etat)}"
         + (f" · {k.t('complexite')} : {traduire(k.langue, 'complexite', g.initiative.complexite)}" if g.initiative.complexite else ""), 13, CLAIR_SOMBRE, False),
    ], ancre=MSO_ANCHOR.TOP)
    if k.ia and d.recit is not None and d.recit.garde:
        cadre_assistant(s, MARGE, int(13 * CM), k.utile, [(d.recit.garde, False)], k.t("assistant"), couleur=BLANC)
    else:
        zone(s, MARGE, int(13.2 * CM), k.utile, int(0.8 * CM), k.t("faits_seuls"), pt=11, couleur=CLAIR_SOMBRE)
    zone(s, MARGE, k.hauteur - int(1.4 * CM), k.utile, int(0.6 * CM), f"Cadre · {k.ini} · {_date(k.date)}", pt=9, couleur=CLAIR_SOMBRE)


# --- 2. Enjeux ----------------------------------------------------------------------------------------------------------------------------------


def _enjeux(k: _Deck) -> None:
    s = k.slide("enjeux", k.t("t_enjeux"), k.t("sous_enjeux").format(ini=k.ini))
    section = k.d.faits.enjeux
    if section.statut != "ok":
        return k.inaccessible(s)
    lignes = section.donnees.lignes
    if not lignes:
        zone(s, MARGE, HAUT, k.utile, int(1 * CM), k.t("aucun_enjeu"), pt=14, couleur=DISCRET)
    n = max(min(len(lignes), 3), 1)
    ecart = int(0.6 * CM)
    w = (k.utile - (n - 1) * ecart) // n
    bas = HAUT
    for i, e in enumerate(lignes[:3]):
        x = MARGE + i * (w + ecart)
        forme(s, x, HAUT, w, int(8.6 * CM), FOND_NOTE, rond=0.04)
        haut = forme(s, x, HAUT, w, int(2.2 * CM), ENCRE, rond=0.04)
        ecrire(haut, [
            (couper(f"{e.strategique.code if e.strategique else (e.code or '')} · {e.strategique.titre if e.strategique else e.titre}".strip(" ·"), w - int(0.6 * CM), 15, 2, True), 15, BLANC, True),
            (f"{k.t('niveau_strategique')} · {k.t('servi_direct' if e.lien == 'direct' else 'servi_gap')}" if e.strategique else k.t(f"niveau_{e.niveau}"), 10, RGBColor.from_string("D1D5DB"), False),
        ], marges=(0.4, 0.1))
        zone(s, x + int(0.4 * CM), HAUT + int(2.5 * CM), w - int(0.8 * CM), int(1.6 * CM), couper(e.titre, w - int(0.8 * CM), 16, 2, True), pt=16, gras=True, ancre=MSO_ANCHOR.TOP)
        filet(s, x + int(0.4 * CM), HAUT + int(4.2 * CM), x + w - int(0.4 * CM), HAUT + int(4.2 * CM))
        sous = k.t("niveau_operationnel") if e.strategique else k.t("niveau_strategique")
        zone(s, x + int(0.4 * CM), HAUT + int(4.4 * CM), w - int(0.8 * CM), int(0.8 * CM), f"{sous}" + (f" · {k.t('porteur')} : {e.porteur}" if e.porteur else ""), pt=11, couleur=DISCRET, ancre=MSO_ANCHOR.TOP)
        pastille(s, x + int(0.4 * CM), HAUT + int(5.6 * CM), w - int(0.8 * CM), k.t("lien_direct" if e.lien == "direct" else "lien_via_gap"), "vert" if e.lien == "direct" else "orange")
        bas = HAUT + int(8.6 * CM)
    y = bas + int(0.3 * CM)
    if section.donnees.gaps:
        texte = " · ".join(f"{g.id} {g.titre}" + (f" ({k.t('echeance')} {_date(g.echeance)})" if g.echeance else "") for g in section.donnees.gaps)
        zone(s, MARGE, y, k.utile, int(1 * CM), f"{k.t('gaps')} : {texte}", pt=11, couleur=DISCRET, ancre=MSO_ANCHOR.TOP)
        y += int(1.1 * CM)
    k.recit(s, k.d.recit.enjeux if k.d.recit else None, MARGE, y, k.utile)


# --- 3. OKR -------------------------------------------------------------------------------------------------------------------------------------


def _okr(k: _Deck) -> None:
    s = k.slide("okr", k.t("t_okr"), k.t("sous_okr"))
    section = k.d.faits.okr
    if section.statut != "ok":
        return k.inaccessible(s)
    lignes: list[Ligne] = []
    for r in section.donnees.resultats:
        unite = "%" if r.unite == "pourcentage" else ""
        def nombre(v: float | None) -> str:
            return "—" if v is None else f"{valeur_texte(v)}{' ' + unite if unite else ''}"
        lignes.append(Ligne([
            r.libelle, Cellule(traduire(k.langue, "deck_mode", r.mode), "bleu"), nombre(r.actuel), nombre(r.cible),
            Cellule(f"{r.progression} %" if r.progression is not None else "—", None if r.progression is None else ("vert" if r.progression >= 100 else "orange" if r.progression >= 50 else "rouge"), ratio=None),
        ]))
    droite = int(9 * CM)
    gauche = k.utile - droite - int(0.6 * CM)
    if not lignes:
        zone(s, MARGE, HAUT, gauche, int(1 * CM), k.t("aucun_resultat"), pt=14, couleur=DISCRET)
        y = HAUT + int(1.2 * CM)
    else:
        tableau = Tableau([Colonne(k.t("resultat_cle"), 3.2, True), Colonne(k.t("mode"), 1.2), Colonne(k.t("actuel"), 1.1), Colonne(k.t("cible"), 1.1), Colonne(k.t("progression"), 1.4)], lignes[:8], hauteur_ligne=int(1.2 * CM), pt=12, lignes_texte=2)
        y = dessiner_tableau(s, tableau, MARGE, HAUT, gauche) + int(0.3 * CM)
    # Colonne de droite : enjeux stratégiques touchés, résultats clés suivis, gaps rattachés (faits du code).
    x2 = MARGE + gauche + int(0.6 * CM)
    yd = HAUT
    enjeux = k.d.faits.enjeux.donnees if k.d.faits.enjeux.statut == "ok" else None
    tuiles = [(f"{len(section.donnees.resultats)}", k.t("resultats_suivis"))]
    if enjeux is not None:
        tuiles.insert(0, (f"{enjeux.strategiques_touches} / {enjeux.strategiques_total}", k.t("strategiques")))
    for grand, petit in tuiles:
        t = forme(s, x2, yd, droite, int(2.3 * CM), ENCRE, rond=0.08)
        ecrire(t, [(grand, 28, BLANC, True), (petit, 11, BLANC, False)], marges=(0.5, 0.1))
        yd += int(2.6 * CM)
    if enjeux is not None and enjeux.gaps:
        lignes_gaps: list[tuple[str, float, RGBColor, bool]] = [(k.t("gaps"), 12, ENCRE, True)]
        for g in enjeux.gaps[:4]:
            lignes_gaps.append((couper(f"{g.id} · {g.titre}", droite - int(0.8 * CM), 11, 1), 11, ENCRE, False))
            if g.echeance:
                lignes_gaps.append((f"{k.t('echeance')} {_date(g.echeance)}", 10, DISCRET, False))
        h = int((0.9 + 0.55 * (len(lignes_gaps) - 1)) * CM)
        f = forme(s, x2, yd, droite, h, FOND_NOTE, rond=0.05)
        ecrire(f, lignes_gaps, ancre=MSO_ANCHOR.TOP, marges=(0.4, 0.2))
        yd += h
    k.recit(s, k.d.recit.okr if k.d.recit else None, MARGE, y, gauche)


# --- 4. Budget ----------------------------------------------------------------------------------------------------------------------------------


def _budget(k: _Deck) -> None:
    s = k.slide("budget", k.t("t_budget"), k.t("sous_budget"))
    section = k.d.faits.budget
    if section.statut != "ok":
        return k.inaccessible(s)
    b = section.donnees
    moitie = (k.utile - int(0.6 * CM)) // 2
    lignes = [Ligne([_libelle_periode(t.trimestre, k.langue), Cellule(traduire(k.langue, "deck_maturite", b.maturite), "vert" if b.maturite == "fermee" else "orange"), f"{_ke(t.total)}"]) for t in b.trimestres]
    total = Ligne([k.t("total"), "", f"{_ke(b.cout_total_alloue)}"])
    tableau = Tableau([Colonne(k.t("periode"), 1.4), Colonne(k.t("nature_chiffrage"), 1.6), Colonne(k.t("cout"), 1.0)], lignes, total=total, hauteur_ligne=int(1.1 * CM), pt=12)
    y = dessiner_tableau(s, tableau, MARGE, HAUT, moitie)
    x2 = MARGE + moitie + int(0.6 * CM)
    p = b.situation
    portefeuille = k.d.faits.garde.portefeuille
    titre = k.t("enveloppe_de").format(portefeuille=portefeuille.libelle, exercice=b.exercice.removeprefix("EXE-")) if portefeuille else k.t("enveloppe")
    if p is None:
        barres = [(k.t("enveloppe_fixee"), b.enveloppe_portefeuille, "gris"), (k.t("cout_alloue"), b.cout_total_alloue, "vert")]
    else:
        barres = [
            (k.t("enveloppe_fixee"), p.enveloppe, "gris"),
            (k.t("arbitre_comprise").format(ini=k.ini), p.arbitre, "bleu"),
            (k.t("dont_ini").format(ini=k.ini), p.dont_initiative, "vert"),
            (k.t("consomme"), p.consomme, "orange"),
        ]
    barres = [(lib, val, code) for lib, val, code in barres if val is not None]
    haut_panneau = int(1.4 * CM) + len(barres) * int(1.5 * CM)
    forme(s, x2, HAUT, moitie, haut_panneau, FOND_NOTE, rond=0.04)
    zone(s, x2 + int(0.4 * CM), HAUT + int(0.3 * CM), moitie - int(0.8 * CM), int(0.8 * CM), [(couper(titre, moitie - int(0.8 * CM), 14, 1, True), 14, ENCRE, True)])
    maxi = max([val for _, val, _ in barres] + [1])
    for i, (lib, val, code) in enumerate(barres):
        yy = HAUT + int(1.3 * CM) + i * int(1.5 * CM)
        zone(s, x2 + int(0.4 * CM), yy, moitie - int(3.2 * CM), int(0.7 * CM), lib, pt=12)
        zone(s, x2 + moitie - int(2.8 * CM), yy, int(2.4 * CM), int(0.7 * CM), f"{_ke(val)} k€", pt=12, gras=True, align=PP_ALIGN.RIGHT)
        barre(s, x2 + int(0.4 * CM), yy + int(0.75 * CM), moitie - int(0.8 * CM), max(val, 0) / maxi, code)
    bas = HAUT + haut_panneau
    equipe = k.d.faits.porteurs.donnees.equipe if k.d.faits.porteurs.statut == "ok" else None
    tuiles: list[tuple[str, str, tuple[str, str] | None]] = []
    if p is not None and p.disponible is not None:
        tuiles.append((f"{_ke(p.disponible)} k€", k.t("disponibles_apres").format(ini=k.ini), (traduire(k.langue, "deck_voyant", p.voyant), TON_VOYANT.get(p.voyant, "gris"))))
    if equipe is not None:
        detail = equipe.libelle + (f" · {k.t('cout_facial').format(cout=_ke(equipe.cout_trimestre))}" if equipe.cout_trimestre is not None else "")
        tuiles.append((f"{valeur_texte(equipe.personnes)} {k.t('etp')}", detail, None))
    if tuiles:
        ecart = int(0.4 * CM)
        wt = (moitie - (len(tuiles) - 1) * ecart) // len(tuiles)
        for i, (grand, petit, voyant) in enumerate(tuiles):
            xt = x2 + i * (wt + ecart)
            forme(s, xt, bas + int(0.4 * CM), wt, int(3.2 * CM), ENCRE, rond=0.08)
            zone(s, xt + int(0.4 * CM), bas + int(0.5 * CM), wt - int(0.8 * CM), int(1.2 * CM), grand, pt=28, couleur=BLANC, gras=True, ancre=MSO_ANCHOR.TOP)
            zone(s, xt + int(0.4 * CM), bas + int(1.8 * CM), wt - int(0.8 * CM), int(0.9 * CM), couper(petit, wt - int(0.8 * CM), 11, 2), pt=11, couleur=CLAIR_SOMBRE, ancre=MSO_ANCHOR.TOP)
            if voyant is not None:
                pastille(s, xt + int(0.4 * CM), bas + int(2.6 * CM), wt - int(0.8 * CM), voyant[0], voyant[1], h=int(0.5 * CM), pt=10)
        bas += int(3.6 * CM)
    e = b.equipes
    if e is not None and e.cout_annuel is not None and e.capacite_annuelle is not None and e.ecart_annuel is not None:
        signe = "+" if e.ecart_annuel >= 0 else "−"
        texte = k.t("signal_equipes").format(capacite=_ke(e.capacite_annuelle), cout=_ke(e.cout_annuel), ecart=f"{signe}{_ke(abs(e.ecart_annuel))}")
        zone(s, x2, bas + int(0.2 * CM), moitie, int(0.9 * CM), couper(texte, moitie, 11, 2), pt=11, couleur=DISCRET, ancre=MSO_ANCHOR.TOP)
        bas += int(1.1 * CM)
    k.recit(s, k.d.recit.budget if k.d.recit else None, MARGE, max(y, bas) + int(0.4 * CM), k.utile)


# --- 5. Porteurs --------------------------------------------------------------------------------------------------------------------------------


def _porteurs(k: _Deck) -> None:
    s = k.slide("porteurs", k.t("t_porteurs"), k.t("sous_porteurs"))
    section = k.d.faits.porteurs
    if section.statut != "ok":
        return k.inaccessible(s)
    p = section.donnees
    g = k.d.faits.garde
    nr = k.t("non_renseigne")
    avis = p.avis
    avis_txt = (traduire(k.langue, "avis_archi", avis.avis) if avis and avis.avis else (k.t("avis_non_requis") if avis and not avis.requis else k.t("avis_non_rendu")))
    cartes = [
        (k.t("porteur_it"), p.porteur_it or nr, g.portefeuille.libelle if g.portefeuille else ""),
        (k.t("porteur_metier"), p.sponsor or nr, ""),
        (k.t("architecte"), p.architecte_referent or nr, ""),
        (k.t("design_authority"), avis_txt, _date(avis.seance) if avis and avis.seance else ""),
        (k.t("equipe"), p.equipe.libelle if p.equipe else nr,
         (f"{valeur_texte(p.equipe.personnes)} {k.t('etp')}" + (f" · {valeur_texte(p.equipe.internes)} {k.t('internes')}" if p.equipe.internes is not None else "") + (f" · {valeur_texte(p.equipe.externes)} {k.t('externes')}" if p.equipe.externes is not None else "")) if p.equipe else ""),
        (k.t("instance_decision"), traduire(k.langue, "instance", g.porte.instance), _date(g.porte.prevue) if g.porte.prevue else ""),
    ]
    ecart = int(0.5 * CM)
    w = (k.utile - 2 * ecart) // 3
    h = int(4.4 * CM)
    for i, (lib, nom, detail) in enumerate(cartes):
        x = MARGE + (i % 3) * (w + ecart)
        y = HAUT + (i // 3) * (h + ecart)
        forme(s, x, y, w, h, FOND_NOTE, rond=0.05)
        zone(s, x + int(0.4 * CM), y + int(0.3 * CM), w - int(0.8 * CM), int(0.6 * CM), lib.upper(), pt=10, couleur=DISCRET, gras=True, ancre=MSO_ANCHOR.TOP)
        zone(s, x + int(0.4 * CM), y + int(1.0 * CM), w - int(0.8 * CM), int(1.5 * CM), couper(nom, w - int(0.8 * CM), 18, 2, True), pt=18, gras=True, ancre=MSO_ANCHOR.TOP)
        if detail:
            zone(s, x + int(0.4 * CM), y + int(2.9 * CM), w - int(0.8 * CM), int(1.2 * CM), couper(detail, w - int(0.8 * CM), 12, 2), pt=12, couleur=DISCRET, ancre=MSO_ANCHOR.TOP)
    k.recit(s, k.d.recit.porteurs if k.d.recit else None, MARGE, HAUT + 2 * (h + ecart), k.utile)


# --- 6. Trajectoire -----------------------------------------------------------------------------------------------------------------------------


def _trajectoire(k: _Deck) -> None:
    s = k.slide("trajectoire", k.t("t_trajectoire"), k.t("sous_trajectoire"))
    section = k.d.faits.trajectoire
    if section.statut != "ok":
        return k.inaccessible(s)
    lots = [(lot, _trimestre(lot.debut), _trimestre(lot.fin)) for lot in section.donnees.lots]
    datés = [(lot, a, b) for lot, a, b in lots if a is not None and b is not None]
    if not datés:
        zone(s, MARGE, HAUT, k.utile, int(1 * CM), k.t("aucun_lot"), pt=14, couleur=DISCRET)
        y = HAUT + int(1.2 * CM)
    else:
        debut = min(a for _, a, _ in datés)
        fin = max(b for _, _, b in datés)
        nb = fin - debut + 1
        etiquettes = int(7 * CM)
        x0, largeur = MARGE + etiquettes, k.utile - etiquettes
        pas = largeur / nb
        forme(s, x0, HAUT, largeur, int(1 * CM), ENCRE)
        for i in range(nb):
            zone(s, int(x0 + i * pas), HAUT, int(pas), int(1 * CM), _libelle_trimestre(debut + i, k.langue), pt=11, couleur=BLANC, gras=True)
        y = HAUT + int(1.2 * CM)
        h = int(1.3 * CM)
        for lot, a, b in datés[:8]:
            zone(s, MARGE, y, etiquettes - int(0.2 * CM), h, couper(f"{lot.id} · {lot.titre}", etiquettes - int(0.4 * CM), 12, 2, True), pt=12, gras=True)
            xb = int(x0 + (a - debut) * pas)
            wb = int((b - a + 1) * pas) - int(0.1 * CM)
            forme(s, xb, y + int(0.35 * CM), wb, int(0.6 * CM), ton("vert" if lot.statut == "livre" else "bleu"), rond=0.3)
            filet(s, MARGE, y + h, MARGE + k.utile, y + h)
            y += h
        prevue = k.d.faits.garde.porte.prevue
        if prevue:
            d = s.shapes.add_shape(MSO_SHAPE.DIAMOND, Emu(MARGE + etiquettes - int(0.3 * CM)), Emu(y + int(0.2 * CM)), Emu(int(0.6 * CM)), Emu(int(0.6 * CM)))
            d.fill.solid()
            d.fill.fore_color.rgb = ENCRE
            d.line.fill.background()
            sans_style(d)
            zone(s, MARGE + etiquettes + int(0.5 * CM), y + int(0.15 * CM), int(8 * CM), int(0.7 * CM), f"{k.t('jalon_porte')} · {_date(prevue)}", pt=11)
        y += int(1.2 * CM)
    moitie = (k.utile - int(0.5 * CM)) // 2
    if k.ia and k.d.recit is not None:
        r = k.d.recit.trajectoire
        a = cadre_assistant(s, MARGE, y + int(0.3 * CM), moitie, [(r.dependances, False)], k.t("assistant"))
        b = cadre_assistant(s, MARGE + moitie + int(0.5 * CM), y + int(0.3 * CM), moitie, [(r.alertes, False)], k.t("assistant"))
        _ = max(a, b)
    else:
        zone(s, MARGE, y, k.utile, int(0.7 * CM), k.t("faits_seuls"), pt=10, couleur=DISCRET)


# --- 7. Attendus et décision --------------------------------------------------------------------------------------------------------------------


def _decision(k: _Deck) -> None:
    s = k.slide("decision", k.t("t_decision"), k.t("sous_decision"))
    f = k.d.faits
    droite = int(9 * CM)
    gauche = k.utile - droite - int(0.6 * CM)
    lignes = [Ligne([traduire(k.langue, "attendu", a.code), Cellule(traduire(k.langue, "deck_source", a.source)), Cellule(traduire(k.langue, "statut_attendu", a.statut), TON_STATUT.get(a.statut, "gris"))]) for a in f.decision.attendus[:8]]
    y = dessiner_tableau(s, Tableau([Colonne(k.t("attendu"), 2.2), Colonne(k.t("source"), 1.0), Colonne(k.t("etat_attendu"), 1.1)], lignes, hauteur_ligne=int(1.0 * CM), pt=12), MARGE, HAUT, gauche)
    x2 = MARGE + gauche + int(0.6 * CM)
    tuile = forme(s, x2, HAUT, droite, int(2.6 * CM), ENCRE, rond=0.08)
    ecrire(tuile, [(f"{f.garde.score.pourcent} %", 32, BLANC, True), (k.t("score_detail").format(fournis=f.garde.score.fournis, total=f.garde.score.total), 11, BLANC, False)], marges=(0.5, 0.1))
    forme(s, x2, HAUT + int(2.9 * CM), droite, int(4.4 * CM), FOND_NOTE, rond=0.05)
    zone(s, x2 + int(0.4 * CM), HAUT + int(3.0 * CM), droite - int(0.8 * CM), int(0.7 * CM), k.t("alertes"), pt=14, gras=True, ancre=MSO_ANCHOR.TOP)
    if not f.decision.alertes:
        zone(s, x2 + int(0.4 * CM), HAUT + int(3.9 * CM), droite - int(0.8 * CM), int(0.8 * CM), k.t("aucune_alerte"), pt=12, couleur=DISCRET, ancre=MSO_ANCHOR.TOP)
    for i, a in enumerate(f.decision.alertes[:4]):
        yy = HAUT + int(3.9 * CM) + i * int(0.85 * CM)
        pastille(s, x2 + int(0.4 * CM), yy, int(2.2 * CM), traduire(k.langue, "deck_niveau_alerte", a.niveau), TON_NIVEAU.get(a.niveau, "gris"))
        zone(s, x2 + int(2.8 * CM), yy - int(0.1 * CM), droite - int(3.2 * CM), int(0.85 * CM), couper(traduire(k.langue, "alerte_validation", a.code), droite - int(3.2 * CM), 11, 2), pt=11)
    y = max(y, HAUT + int(7.5 * CM)) + int(0.3 * CM)
    r = k.d.recit
    if k.ia and r is not None:
        d = r.decision
        lignes_r = [(k.t("decision_demandee").upper(), True), (traduire(k.langue, "deck_issue", d.issue) + " · " + d.titre, True)]
        if d.conditions:
            lignes_r.append((f"{k.t('conditions')} : " + " ; ".join(d.conditions), False))
        yb = cadre_assistant(s, MARGE, y + int(0.3 * CM), k.utile, lignes_r, k.t("assistant"), pt=13)
        xp = MARGE + int(0.4 * CM)
        for code in ("go", "go_avec_reserves", "ajourne", "no_go"):
            texte = traduire(k.langue, "deck_issue", code) + (f" · {k.t('issue_proposee')}" if code == d.issue else "")
            w = largeur_texte(texte, 11, True) + int(0.7 * CM)
            # Les quatre issues sont montrées, la proposée est marquée ; la décision reste celle de l'instance.
            pastille(s, xp, yb + int(0.2 * CM), w, texte, TON_ISSUE[code] if code == d.issue else "gris")
            xp += w + int(0.2 * CM)
    else:
        zone(s, MARGE, y, k.utile, int(0.7 * CM), k.t("faits_seuls"), pt=10, couleur=DISCRET)


# --- Slides libres ------------------------------------------------------------------------------------------------------------------------------


def _libre(k: _Deck, slide_libre: SlideLibre) -> None:
    s = k.slide("libre", slide_libre.titre, slide_libre.sous_titre)
    etiquette = k.t("assistant")
    chip = k.t("assistant_libre")

    w = largeur_texte(chip, 10, True) + int(0.7 * CM)
    f = forme(s, k.largeur - MARGE - w, int(1.75 * CM), w, int(0.6 * CM), RGBColor.from_string("7C55C0"), rond=0.5, nom="etiquette-slide-libre")
    ecrire(f, chip, pt=10, couleur=BLANC, gras=True, align=PP_ALIGN.CENTER, marges=(0.05, 0))
    moitie = (k.utile - int(0.6 * CM)) // 2
    if slide_libre.droite:
        dessiner_blocs(s, slide_libre.gauche, MARGE, HAUT, moitie, k.langue, etiquette)
        dessiner_blocs(s, slide_libre.droite, MARGE + moitie + int(0.6 * CM), HAUT, moitie, k.langue, etiquette)
    else:
        dessiner_blocs(s, slide_libre.gauche, MARGE, HAUT, k.utile, k.langue, etiquette)


def deck_porte_b_pptx(d: DemandeDeckPorteB) -> bytes:
    k = _Deck(d)
    fixes = [("garde", _garde), ("enjeux", _enjeux), ("okr", _okr), ("budget", _budget), ("porteurs", _porteurs), ("trajectoire", _trajectoire), ("decision", _decision)]
    for nom, fonction in fixes:
        fonction(k)
        if k.ia:
            for libre in d.libres:
                if libre.apres == nom:
                    _libre(k, libre)
    return _octets(k.prs)
