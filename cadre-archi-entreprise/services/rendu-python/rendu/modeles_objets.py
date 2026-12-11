"""Contrats d'entrée des slides par objet : les faits (et leurs tons) viennent du domaine, le service ne fait que dessiner."""

from typing import Annotated, Literal

from pydantic import Field, StringConstraints

from .modeles import Code, Date, Gabarit, Strict

Ton = Literal["bleu", "vert", "orange", "rouge", "gris", "noir", "turquoise"]
Court = Annotated[str, StringConstraints(min_length=1, max_length=120)]
Libre = Annotated[str, StringConstraints(max_length=400)]
Entier = Annotated[int, Field(ge=-10_000_000, le=10_000_000)]


class Pastille(Strict):
    texte: Court
    ton: Ton = "gris"


class SlideBase(Strict):
    titre: Court | None = None
    sous_titre: Libre | None = None
    note: Libre | None = None


# --- Portefeuille -----------------------------------------------------------------------------------------------

class LignePortefeuille(Strict):
    nom: Court
    lecture: Pastille
    initiatives: int = Field(ge=0, le=100000)
    capacite_k: Entier | None = None
    cout_k: Entier | None = None
    ecart_k: Entier | None = None  # null : « non calculé »


class SlidePortefeuille(SlideBase):
    type: Literal["portefeuille"]
    lignes: list[LignePortefeuille] = Field(max_length=20)


# --- Budget -----------------------------------------------------------------------------------------------------

class LigneBudget(Strict):
    nom: Court
    enveloppe_k: Entier | None = None  # null : portefeuille sans enveloppe
    arbitre_k: Entier
    consomme_k: Entier
    voyant: Literal["dans_enveloppe", "proche_plafond", "depassement", "sans_enveloppe"]


class SlideBudget(SlideBase):
    type: Literal["budget"]
    lignes: list[LigneBudget] = Field(max_length=20)
    enveloppe_globale_k: Entier | None = None
    pied: Libre | None = None  # ex. « Exercice 2027 · campagne ouverte »


# --- Gap --------------------------------------------------------------------------------------------------------

class LigneGap(Strict):
    fondation: Court  # groupe : l'enjeu servi par le gap (ou « sans enjeu »)
    domaine: Court | None = None  # colonne omise quand aucune ligne n'en donne
    gap: Court
    priorite: Literal["haute", "moyenne", "basse"] | None = None
    couverture: Literal["couvert", "partiel", "aucune", "resorbe"]
    echeance: Court | None = None


class SlideGap(SlideBase):
    type: Literal["gap"]
    lignes: list[LigneGap] = Field(max_length=30)


# --- Application ------------------------------------------------------------------------------------------------

class LigneApplication(Strict):
    nom: Court
    domaine: Court | None = None
    criticite: Literal["haute", "moyenne", "basse"]
    cycle_de_vie: Literal["actuelle", "cible", "a_decommissionner", "decommissionnee"]
    position_time: Literal["tolerate", "invest", "migrate", "eliminate"] | None = None
    note: Annotated[float, Field(ge=0, le=5)] | None = None


class SlideApplication(SlideBase):
    type: Literal["application"]
    lignes: list[LigneApplication] = Field(max_length=20)


# --- Règles en écart ---------------------------------------------------------------------------------------------

class LigneRegleEcart(Strict):
    regle: Court
    objet: Court
    gravite: Literal["mineure", "moyenne", "majeure"]
    decision: Court | None = None
    echeance: Court | None = None
    etat: Literal["ouverte", "acceptee", "en_remediation", "levee"]


class SlideReglesEcart(SlideBase):
    type: Literal["regles_ecart"]
    lignes: list[LigneRegleEcart] = Field(max_length=20)


# --- Instance ---------------------------------------------------------------------------------------------------

class SujetInstance(Strict):
    sujet: Court
    type: Literal["decision", "initiative"]
    duree_min: int | None = Field(default=None, ge=1, le=1440)
    porteur: Court | None = None
    etat: Literal["brouillon", "soumise", "acceptee", "rejetee", "remplacee", "depreciee"] | None = None


class IssueInstance(Strict):
    statut: Literal["brouillon", "soumise", "acceptee", "rejetee", "remplacee", "depreciee"]
    nombre: int = Field(ge=0, le=999)


class SlideInstance(SlideBase):
    type: Literal["instance"]
    instance: Court
    date: Date
    duree_min: int = Field(ge=1, le=1440)
    membres: int = Field(ge=0, le=1000)
    sujets: list[SujetInstance] = Field(max_length=14)
    issues: list[IssueInstance] = Field(default_factory=list, max_length=6)
    ordre_du_jour_valide_le: Date | None = None
    pack_envoye_le: Date | None = None
    actions_a_suivre: int = Field(default=0, ge=0, le=999)


# --- Graphiques natifs (équipe, scénario) -----------------------------------------------------------------------

class Serie(Strict):
    nom: Court
    ton: Ton = "bleu"
    valeurs: list[Annotated[float, Field(ge=-1e9, le=1e9)]] = Field(max_length=60)


class Courbes(Strict):
    titre: Court
    periodes: list[Court] = Field(max_length=60)
    series: list[Serie] = Field(max_length=6)


class CarteEquipe(Strict):
    nom: Court
    portefeuille: Court | None = None
    internes: int = Field(ge=0, le=500)
    externes: int = Field(ge=0, le=500)
    cout_annuel_k: Entier | None = None


class SlideEquipe(SlideBase):
    type: Literal["equipe"]
    aire: Courbes
    equipes: list[CarteEquipe] = Field(max_length=6)


class LigneScenario(Strict):
    nom: Court
    criteres: list[Pastille] = Field(max_length=6)


class SlideScenario(SlideBase):
    type: Literal["scenario"]
    criteres: list[Court] = Field(max_length=6)
    scenarios: list[LigneScenario] = Field(max_length=8)
    courbes: Courbes | None = None


class LigneCoutEquipe(Strict):
    portefeuille: Court
    capacite_k: Entier | None = None  # null : capacité non fixée, écart « non calculé »
    cout_k: Entier | None = None  # null : coût des équipes non saisi ou aucune équipe, écart « non calculé »
    situation: Literal["aucune_equipe", "cout_non_renseigne", "capacite_non_fixee"] | None = None


class SlideCoutEquipe(SlideBase):
    type: Literal["cout_equipe"]
    lignes: list[LigneCoutEquipe] = Field(max_length=8)
    lecture: list[Court] = Field(default_factory=list, max_length=8)


# --- Cartes (enjeux et OKR, capacités, lots, décisions) --------------------------------------------------------

Mode = Literal["calcule", "saisi", "jalon"]
Mois = Annotated[str, StringConstraints(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")]


class ResultatCle(Strict):
    libelle: Court
    mode: Mode
    unite: Literal["pourcentage", "nombre", "euros", "heures", "minutes"] = "nombre"
    actuel: float | None = None  # null : pas encore de valeur (« à mesurer »)
    cible: float | None = None
    progression: Annotated[int, Field(ge=0, le=100)] | None = None  # calculée par le domaine ; null : à mesurer


class EnjeuOperationnel(Strict):
    titre: Court
    resultats: list[ResultatCle] = Field(default_factory=list, max_length=6)


class EnjeuStrategique(Strict):
    titre: Court
    enjeux: list[EnjeuOperationnel] = Field(default_factory=list, max_length=5)


class SlideEnjeux(SlideBase):
    type: Literal["enjeux"]
    strategiques: list[EnjeuStrategique] = Field(max_length=4)


class CapaciteMetier(Strict):
    nom: Court
    couverture: Literal["couverte", "partielle", "sans_application", "redondante"]


class ZoneCapacites(Strict):
    nom: Court
    capacites: list[CapaciteMetier] = Field(max_length=20)


class SlideCapacites(SlideBase):
    type: Literal["capacites"]
    zones: list[ZoneCapacites] = Field(max_length=8)


class LotCarte(Strict):
    titre: Court
    portefeuille: Court | None = None
    demarrage: Annotated[str, StringConstraints(pattern=r"^\d{4}-T[1-4]$")] | None = None
    attend: int = Field(default=0, ge=0, le=999)  # initiatives dont elle attend la livraison (dépendances bloquantes)
    regroupee: bool = False  # construite avec d'autres (adhérence qui regroupe)
    avancement: Annotated[float, Field(ge=0, le=1)] | None = None  # barre omise quand rien n'est calculé
    conflit: Court | None = None  # date en conflit : un prérequis démarre après cette initiative (texte posé par le domaine)


class Vague(Strict):
    titre: Court
    sous_titre: Court = ""
    ton: Ton = "noir"
    lots: list[LotCarte] = Field(max_length=8)


class SlideLots(SlideBase):
    type: Literal["lots"]
    vagues: list[Vague] = Field(max_length=4)
    lecture: list[Libre] = Field(default_factory=list, max_length=6)  # zone de droite : commentaire de l'assistant, ou les faits sans lui
    lecture_par_ia: bool = False  # vrai : le commentaire est rédigé par l'assistant (mention « à relire »)


class CarteDecision(Strict):
    titre: Court
    statut: Literal["brouillon", "soumise", "acceptee", "rejetee", "remplacee", "depreciee"]
    texte: Libre = ""
    decideur: Court | None = None
    reference: Court | None = None  # identifiant de la décision (« ADR-001 »)
    bloque: Court | None = None  # initiative que la décision bloque tant qu'elle n'est pas prise
    attente_jours: int | None = Field(default=None, ge=0, le=36500)


class SlideDecisions(SlideBase):
    type: Literal["decisions"]
    cartes: list[CarteDecision] = Field(max_length=4)


class BarreGantt(Strict):
    libelle: Court
    debut: Mois
    fin: Mois  # dernier mois inclus
    ton: Ton = "bleu"
    marge_jusqua: Mois | None = None  # bande beige de marge après la fin
    externe: bool = False  # programme externe : contour pointillé, sans remplissage


class GroupeGantt(Strict):
    nom: Court
    barres: list[BarreGantt] = Field(max_length=10)


class JalonGantt(Strict):
    libelle: Court
    mois: Mois


class SlideGantt(SlideBase):
    type: Literal["gantt"]
    debut: Mois
    nb_mois: int = Field(ge=3, le=36)
    groupes: list[GroupeGantt] = Field(max_length=8)
    jalons: list[JalonGantt] = Field(default_factory=list, max_length=10)


class Etiquette(Strict):
    x: float = Field(ge=-100, le=1000)
    y: float = Field(ge=-100, le=1000)
    ancre: Literal["start", "middle", "end"]


class PointTime(Strict):
    """Une bulle déjà placée par le domaine dans la vue 780 × 560 de la carte TIME (même géométrie que le front)."""

    titre: Court
    sous_titre: Court = ""
    cx: float = Field(ge=0, le=780)
    cy: float = Field(ge=0, le=560)
    r: float = Field(ge=2, le=60)
    ton: Ton = "gris"
    inconnu: bool = False  # utilisateurs inconnus : contour pointillé, sans remplissage
    a_revoir: bool = False
    decide: Court | None = None  # « décidé : Invest » si le TIME décidé diffère du proposé : anneau pointillé rouge
    etiquette: Etiquette


class PanneauTime(Strict):
    titre: Court
    badge: int | None = Field(default=None, ge=0, le=999)
    lignes: list[Court] = Field(default_factory=list, max_length=8)


class SlideTime(SlideBase):
    type: Literal["time"]
    points: list[PointTime] = Field(max_length=80)
    panneaux: list[PanneauTime] = Field(default_factory=list, max_length=4)
    legende: list[Pastille] = Field(default_factory=list, max_length=6)


ObjetSlide = Annotated[
    SlidePortefeuille | SlideBudget | SlideGap | SlideApplication | SlideReglesEcart | SlideInstance | SlideEquipe | SlideScenario | SlideCoutEquipe | SlideEnjeux | SlideCapacites | SlideLots | SlideDecisions | SlideGantt | SlideTime,
    Field(discriminator="type"),
]


class DemandeSlideObjet(Gabarit):
    objet: ObjetSlide
    date: Date | None = None  # date de génération affichée au pied ; aujourd'hui par défaut
