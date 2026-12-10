"""Contrat du deck de la porte B (LLD docs/lld/deck-porte-b.md § 6) : faits déjà calculés, récit et slides libres déjà vérifiés par le code TypeScript.

Le service ne résout aucune référence et n'accède à aucun référentiel : il met en page. Tout est borné, rien d'inconnu n'est accepté.
"""

from typing import Annotated, Literal, Union

from pydantic import Field, StringConstraints, create_model

from .modeles import Code, Date, Gabarit, Id, Strict, Titre

Court = Annotated[str, StringConstraints(min_length=1, max_length=300)]
Note = Annotated[str, StringConstraints(max_length=1000)]
Recit = Annotated[str, StringConstraints(min_length=1, max_length=700)]
Ref = Annotated[str, StringConstraints(pattern=r"^[A-Za-z_]+(\.[A-Za-z0-9_-]+)*$", max_length=80)]
Origine = Literal["validation", "enjeux", "okr", "budget", "equipe", "roadmap", "instance", "avis"]
Apres = Literal["garde", "enjeux", "okr", "budget", "porteurs", "trajectoire", "decision"]
Valeur = str | int | float | None


class InitiativeDeck(Strict):
    id: Id
    titre: Titre
    validation: Code
    complexite: Court | None = None


class PorteDeck(Strict):
    code: Literal["b"]
    libelle: Titre
    etat: Code
    issue: Code | None = None
    prevue: Date | None = None
    instance: Court


class ScoreDeck(Strict):
    fournis: int = Field(ge=0, le=1000)
    total: int = Field(ge=0, le=1000)
    pourcent: int = Field(ge=0, le=100)


class PhotoDeck(Strict):
    date: Date
    version: int = Field(ge=1, le=999)


class PortefeuilleDeck(Strict):
    code: Court
    libelle: Titre


class GardeDeck(Strict):
    initiative: InitiativeDeck
    portefeuille: PortefeuilleDeck | None = None
    porte: PorteDeck
    score: ScoreDeck
    photographie: PhotoDeck


class StrategiqueRef(Strict):
    code: Court
    titre: Titre


class EnjeuServi(Strict):
    ref: Ref
    id: Id
    code: Court | None = None
    titre: Titre
    niveau: Code
    lien: Literal["direct", "via_gap"]
    porteur: Court | None = None
    strategique: StrategiqueRef | None = None


class GapDeck(Strict):
    ref: Ref
    id: Id
    titre: Titre
    echeance: Date | None = None


class DonneesEnjeux(Strict):
    lignes: list[EnjeuServi] = Field(max_length=10)
    gaps: list[GapDeck] = Field(max_length=10)
    strategiques_total: int = Field(ge=0, le=100)
    strategiques_touches: int = Field(ge=0, le=100)


class ResultatCle(Strict):
    ref: Ref
    enjeu: Id
    libelle: Titre
    mode: Code
    unite: Code
    depart: float | None = None
    actuel: float | None = None
    cible: float | None = None
    progression: int | None = Field(default=None, ge=0, le=100)


class DonneesOkr(Strict):
    resultats: list[ResultatCle] = Field(max_length=20)


class TrimestreBudget(Strict):
    ref: Ref
    trimestre: Court
    build: float
    run: float
    total: float


class SituationPortefeuille(Strict):
    """Situation du portefeuille sur l'exercice (écran Budget), en euros : arbitré = retenu + projeté ; disponible = enveloppe - arbitré."""

    enveloppe: float | None = None
    arbitre: float
    consomme: float
    dont_initiative: float
    disponible: float | None = None
    voyant: Literal["dans_enveloppe", "proche_plafond", "depassement", "sans_enveloppe"]


class SignalEquipes(Strict):
    """Capacité fixée par l'exercice comparée au coût facial annuel des équipes du portefeuille, en euros."""

    trimestre: Court
    cout_annuel: float | None = None
    capacite_annuelle: float | None = None
    ecart_annuel: float | None = None
    statut: Code


class DonneesBudget(Strict):
    exercice: Court
    maturite: Code
    cout_total_alloue: float
    trimestres: list[TrimestreBudget] = Field(max_length=12)
    enveloppe_portefeuille: float | None = None
    situation: SituationPortefeuille | None = None
    equipes: SignalEquipes | None = None


class AvisDeck(Strict):
    requis: bool
    avis: Code | None = None
    decision: Id | None = None
    seance: Date | None = None


class EquipeDeck(Strict):
    ref: Ref
    code: Court
    libelle: Titre
    personnes: float = Field(ge=0)
    internes: float | None = None
    externes: float | None = None
    debut: Court | None = None
    fin: Court | None = None
    cout_trimestre: float | None = None


class DonneesPorteurs(Strict):
    porteur_it: Court | None = None
    sponsor: Court | None = None
    architecte_referent: Court | None = None
    avis: AvisDeck | None = None
    equipe: EquipeDeck | None = None


class LotDeck(Strict):
    ref: Ref
    id: Court
    titre: Titre
    statut: Code
    debut: Court | None = None
    fin: Court | None = None


class AlerteDeck(Strict):
    ref: Ref
    code: Code
    niveau: Code
    cible: Court | None = None


class DonneesTrajectoire(Strict):
    lots: list[LotDeck] = Field(max_length=20)
    alertes: list[AlerteDeck] = Field(max_length=50)


class AttenduDeck(Strict):
    ref: Ref
    code: Code
    statut: Code
    source: Literal["declare", "calcule"]
    note: Note | None = None


class DonneesDecision(Strict):
    attendus: list[AttenduDeck] = Field(max_length=50)
    alertes: list[AlerteDeck] = Field(max_length=50)


class Inaccessible(Strict):
    statut: Literal["inaccessible"]


def _section(nom: str, modele: type[Strict]):  # type: ignore[no-untyped-def]
    return create_model(nom, __base__=Strict, statut=(Literal["ok"], ...), donnees=(modele, ...))


SectionEnjeux, SectionOkr, SectionBudget = _section('SectionEnjeux', DonneesEnjeux), _section('SectionOkr', DonneesOkr), _section('SectionBudget', DonneesBudget)
SectionPorteurs, SectionTrajectoire = _section('SectionPorteurs', DonneesPorteurs), _section('SectionTrajectoire', DonneesTrajectoire)


def _ou_inaccessible(section):  # type: ignore[no-untyped-def]
    return Annotated[Union[section, Inaccessible], Field(discriminator="statut")]


class FaitsDeck(Strict):
    garde: GardeDeck
    enjeux: _ou_inaccessible(SectionEnjeux)  # type: ignore[valid-type]
    okr: _ou_inaccessible(SectionOkr)  # type: ignore[valid-type]
    budget: _ou_inaccessible(SectionBudget)  # type: ignore[valid-type]
    porteurs: _ou_inaccessible(SectionPorteurs)  # type: ignore[valid-type]
    trajectoire: _ou_inaccessible(SectionTrajectoire)  # type: ignore[valid-type]
    decision: DonneesDecision


class TrajectoireRecit(Strict):
    dependances: Recit
    alertes: Recit


class DecisionRecit(Strict):
    issue: Literal["go", "go_avec_reserves", "ajourne", "no_go"]
    titre: Court
    conditions: list[Court] = Field(max_length=5)


class RecitDeck(Strict):
    garde: Recit | None = None
    enjeux: Recit
    okr: Recit
    budget: Recit
    porteurs: Recit
    trajectoire: TrajectoireRecit
    decision: DecisionRecit


class LigneFait(Strict):
    libelle: Court
    valeur: Valeur = None
    origine: Origine


class PointGraphique(Strict):
    libelle: Court
    valeur: float
    origine: Origine


class BlocTexte(Strict):
    type: Literal["texte"]
    titre: Court | None = None
    contenu: Recit


class BlocPuces(Strict):
    type: Literal["puces"]
    titre: Court | None = None
    puces: list[Court] = Field(min_length=1, max_length=6)


class BlocCitation(Strict):
    type: Literal["citation"]
    texte: Note
    origine: Origine


class BlocFaits(Strict):
    type: Literal["faits"]
    titre: Court | None = None
    lignes: list[LigneFait] = Field(min_length=1, max_length=8)


class BlocTableau(Strict):
    type: Literal["tableau"]
    lignes: list[LigneFait] = Field(min_length=1, max_length=12)


class BlocGraphique(Strict):
    type: Literal["graphique"]
    forme: Literal["barres", "courbes", "jauge"]
    points: list[PointGraphique] = Field(min_length=1, max_length=8)


Bloc = Annotated[Union[BlocTexte, BlocPuces, BlocCitation, BlocFaits, BlocTableau, BlocGraphique], Field(discriminator="type")]


class SlideLibre(Strict):
    apres: Apres
    titre: Court
    sous_titre: Court | None = None
    gauche: list[Bloc] = Field(min_length=1, max_length=3)
    droite: list[Bloc] = Field(default_factory=list, max_length=3)


class DemandeDeckPorteB(Gabarit):
    faits: FaitsDeck
    narration_par_ia: bool
    recit: RecitDeck | None = None
    libres: list[SlideLibre] = Field(default_factory=list, max_length=3)
