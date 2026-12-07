"""Contrats d'entrée du service : tout est borné, rien d'inconnu n'est accepté."""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Code = Annotated[str, StringConstraints(pattern=r"^[a-z0-9_-]{1,32}$")]
Id = Annotated[str, StringConstraints(pattern=r"^[A-Z]{1,5}-[A-Za-z0-9-]{1,20}$")]
Date = Annotated[str, StringConstraints(pattern=r"^\d{4}-\d{2}-\d{2}$")]
Titre = Annotated[str, StringConstraints(min_length=1, max_length=300)]
Texte = Annotated[str, StringConstraints(max_length=20000)]



class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Gabarit(Strict):
    langue: Code = "fr"
    client: Code = "defaut"


class RegleEnEcart(Strict):
    id: Id
    titre: Titre


class Adr(Strict):
    id: Id
    titre: Titre
    statut: Code
    decideur: Titre
    initiative: Titre | None = None
    contexte: Texte = ""
    options: Texte = ""
    decision: Texte = ""
    consequences: Texte = ""
    regles_en_ecart: list[RegleEnEcart] = Field(default_factory=list, max_length=50)


class DemandeSlideDecision(Gabarit):
    adr: Adr


class Sujet(Strict):
    ordre: int = Field(ge=1, le=1000)
    id: Id
    type: Code
    titre: Titre
    duree_min: int | None = Field(default=None, ge=1, le=1440)
    decideur: Titre | None = None
    statut: Code | None = None


class Revue(Strict):
    id: Id
    titre: Titre
    instance: Code
    date: Date
    duree_min: int = Field(ge=1, le=1440)
    membres: list[Titre] = Field(default_factory=list, max_length=100)


class DemandePackRevue(Gabarit):
    revue: Revue
    sujets: list[Sujet] = Field(default_factory=list, max_length=100)
    adrs: list[Adr] = Field(default_factory=list, max_length=100)


Cle = Annotated[str, StringConstraints(pattern=r"^[a-z][a-z0-9_]{0,31}$")]
Coord = Annotated[int, Field(ge=0, le=20000)]
TypeElement = Literal["personne", "systeme", "externe", "application", "base", "composant"]


class Noeud(Strict):
    cle: Cle
    nom: Annotated[str, StringConstraints(max_length=80)]
    type: TypeElement
    description: Annotated[str, StringConstraints(max_length=240)] = ""
    interne: bool
    x: Coord
    y: Coord
    l: Annotated[int, Field(ge=1, le=2000)]
    h: Annotated[int, Field(ge=1, le=2000)]


class Point(Strict):
    x: Coord
    y: Coord


class Lien(Strict):
    de: Cle
    vers: Cle
    libelle: Annotated[str, StringConstraints(max_length=80)]
    technologie: Annotated[str, StringConstraints(max_length=60)] = ""
    x1: Coord
    y1: Coord
    x2: Coord
    y2: Coord
    via: "Point | None" = None
    lx: Coord
    ly: Coord


class Perimetre(Strict):
    x: Coord
    y: Coord
    l: Coord
    h: Coord


class Disposition(Strict):
    """Géométrie calculée par le domaine : le service ne fait que la dessiner."""

    largeur: Annotated[int, Field(ge=1, le=20000)]
    hauteur: Annotated[int, Field(ge=1, le=20000)]
    noeuds: list[Noeud] = Field(default_factory=list, max_length=40)
    perimetre: Perimetre | None = None
    liens: list[Lien] = Field(default_factory=list, max_length=80)


class DemandeSchema(Gabarit):
    niveau: Literal["c1", "c2"]
    titre: Titre
    disposition: Disposition


Narr = Annotated[str, StringConstraints(max_length=6000)]
Court = Annotated[str, StringConstraints(max_length=2000)]


class DossierInitiative(Strict):
    id: Id
    titre: Titre
    categorie: Code
    statut: Code
    classement: Code | None = None
    echeance: Annotated[str, StringConstraints(max_length=20)] | None = None
    sponsor: Titre | None = None
    porteur: Titre | None = None
    completude: int = Field(ge=0, le=10)


class Photographie(Strict):
    date: Date
    version: int = Field(ge=1, le=99)


class Narration(Strict):
    synthese: Narr
    contexte: Narr
    solution: Narr
    risques: Narr
    recommandation: Narr


class Reponse(Strict):
    question: Code
    reponse: Court


class Cout(Strict):
    build: int = Field(ge=0)
    run_annuel: int = Field(ge=0)
    devise: Annotated[str, StringConstraints(pattern=r"^[A-Z]{3}$")]


class DossierValeur(Strict):
    cout: Cout | None = None
    nature: list[Code] = Field(default_factory=list, max_length=20)
    valeur_attendue: Court | None = None
    horizon_mois: int | None = Field(default=None, ge=1)


class RefTitre(Strict):
    id: Id
    titre: Titre


class DossierGap(RefTitre):
    niveau: Code | None = None
    priorite: Code


class DossierApplication(RefTitre):
    nature: Code
    hebergement: Code
    time: Code | None = None
    effet: Code


class DossierRegle(RefTitre):
    force: Code
    evaluation: Code


class DossierNc(RefTitre):
    gravite: Code
    statut: Code


class DossierAdr(RefTitre):
    statut: Code
    decideur: Titre


class DossierSchema(Strict):
    niveau: Literal["c1", "c2"]
    titre: Titre
    disposition: Disposition


class DemandeDossier(Gabarit):
    format: Literal["pptx", "docx"]
    initiative: DossierInitiative
    photographie: Photographie
    narration_par_ia: bool
    narration: Narration
    qualification: list[Reponse] = Field(default_factory=list, max_length=20)
    valeur: DossierValeur
    enjeux: list[RefTitre] = Field(default_factory=list, max_length=100)
    gaps: list[DossierGap] = Field(default_factory=list, max_length=100)
    applications: list[DossierApplication] = Field(default_factory=list, max_length=100)
    regles: list[DossierRegle] = Field(default_factory=list, max_length=100)
    non_conformites: list[DossierNc] = Field(default_factory=list, max_length=100)
    adrs: list[DossierAdr] = Field(default_factory=list, max_length=100)
    schemas: list[DossierSchema] = Field(default_factory=list, max_length=2)


class NarrationPorte(Strict):
    synthese: Narr
    attendus: Narr
    risques: Narr
    recommandation: Narr


class PorteInitiativeRendu(Strict):
    id: Id
    titre: Titre
    validation: Code
    complexite: Code | None = None


class AttenduRendu(Strict):
    code: Code
    statut: Code
    note: Court | None = None


class AlerteRendue(Strict):
    code: Code
    niveau: Literal["rouge", "orange"]


class AvisRendu(Strict):
    requis: bool
    decision: Id | None = None
    avis: Code | None = None


class Score(Strict):
    fournis: int = Field(ge=0, le=100)
    total: int = Field(ge=0, le=100)
    pourcent: int = Field(ge=0, le=100)


class DemandeDossierPorte(Gabarit):
    """Dossier d'une porte (A ou B) : faits calculés par le code, narration rédigée par l'assistant (brouillon à valider)."""

    porte: Literal["a", "b"]
    libelle: Titre
    etat: Code
    issue: Code | None = None
    prevue: Date | None = None
    instance: Code
    initiative: PorteInitiativeRendu
    photographie: Photographie
    narration_par_ia: bool
    narration: NarrationPorte
    score: Score
    attendus: list[AttenduRendu] = Field(default_factory=list, max_length=50)
    alertes: list[AlerteRendue] = Field(default_factory=list, max_length=50)
    avis: AvisRendu | None = None


class IniNote(Strict):
    id: Id
    titre: Titre
    statut: Code
    portefeuille: Code | None = None


class SignalNote(Strict):
    code: Code
    poids: int = Field(ge=0, le=100)
    elements: list[Titre] = Field(default_factory=list, max_length=30)


class DependanceNote(Strict):
    source: Titre
    cible: Titre
    nature: Code
    criticite: Code
    etat: Code


class DecisionNote(Strict):
    id: Id
    statut: Code


class OptionNote(Strict):
    code: Code
    initiative: Id | None = None


class DemandeNoteArbitrage(Gabarit):
    """Note d'arbitrage d'une adhérence : faits calculés par le code, aucune narration."""

    a: IniNote
    b: IniNote
    photographie: Photographie
    score: int = Field(ge=0, le=1000)
    seuil: int = Field(ge=1, le=100)
    etat: Code | None = None
    qualification: Code | None = None
    signaux: list[SignalNote] = Field(default_factory=list, max_length=10)
    dependances: list[DependanceNote] = Field(default_factory=list, max_length=50)
    decision: DecisionNote | None = None
    options: list[OptionNote] = Field(default_factory=list, max_length=20)


# --- Roadmap (L4-E09-F04) : faits calculés par le code, aucune narration -------------------------------------------------------

Trimestre = Annotated[str, StringConstraints(pattern=r"^\d{4}-T[1-4]$")]
ParamInsight = str | int | list[str]


class PhotoRoadmap(Strict):
    date: Date


class CompositionRoadmap(Strict):
    code: Code
    libelle: Titre
    source: Literal["scenario", "souhaite", "initiatives"]
    scenario: Titre | None = None
    statut: Code | None = None


class FenetreRoadmap(Strict):
    annee: int = Field(ge=2000, le=2100)
    trimestres: list[Trimestre] = Field(min_length=1, max_length=8)


class FiltresRoadmap(Strict):
    origine: Code | None = None
    maturite: Code | None = None


class LosangeRoadmap(Strict):
    porte: Literal["a", "b"]
    etat: Literal["franchie", "prevue"]
    mois: float | None = Field(default=None, ge=0, le=24)


class BarreRoadmap(Strict):
    initiative: Id
    titre: Titre
    origine: Code | None = None
    rang_origine: int = Field(ge=0, le=6)
    maturite: Code
    debut: Trimestre
    duree: int = Field(ge=1, le=40)
    ligne: int = Field(ge=-1, le=500)
    ligne_metro: int = Field(ge=-1, le=500)
    pointille: bool = False
    non_tenu: Literal["rouge", "orange"] | None = None
    adherences: int = Field(default=0, ge=0, le=500)
    en_relation: bool = False
    losanges: list[LosangeRoadmap] = Field(default_factory=list, max_length=4)


class BandeRoadmap(Strict):
    code: Code
    libelle: Titre
    source: Literal["scenario", "souhaite", "initiatives"]
    scenario: Titre | None = None
    statut: Code | None = None
    lignes: int = Field(ge=0, le=500)
    lignes_metro: int = Field(ge=0, le=500)
    barres: list[BarreRoadmap] = Field(default_factory=list, max_length=300)


class CorrespondanceRoadmap(Strict):
    fournit: Id
    fournit_titre: Titre
    fournit_portefeuille: Code
    attend: Id
    attend_titre: Titre
    attend_portefeuille: Code
    nature: Code
    criticite: Code
    etat: Code
    ecart_mois: int | None = Field(default=None, ge=0, le=1200)
    marge_mois: int | None = Field(default=None, ge=0, le=1200)
    date_tenable: Trimestre | None = None
    fin_fournit: Trimestre | None = None
    debut_attend: Trimestre | None = None


class CelluleFlux(Strict):
    fournit: Code
    attend: Code
    n: int = Field(ge=0, le=10000)
    non_tenues: int = Field(ge=0, le=10000)
    tenues: int = Field(ge=0, le=10000)


class InsightRoadmap(Strict):
    code: Code
    ton: Code
    params: dict[Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9_]{1,40}$")], ParamInsight] = Field(default_factory=dict, max_length=20)


class InsightsRoadmap(Strict):
    bandeau: list[InsightRoadmap] = Field(default_factory=list, max_length=20)
    lecture: list[InsightRoadmap] = Field(default_factory=list, max_length=20)


Mois = Annotated[str, StringConstraints(pattern=r"^\d{4}-\d{2}$")]
CodeSquad = Annotated[str, StringConstraints(pattern=r"^[A-Za-z][A-Za-z0-9_-]{0,19}$")]


class CapaTrimestre(Strict):
    trimestre: Trimestre
    besoin: float = Field(ge=0, le=1_000_000)
    nominal: float = Field(ge=0, le=1_000_000)
    etendue: float = Field(ge=0, le=1_000_000)
    excedent: float = Field(ge=0, le=1_000_000)


class CapaSquad(Strict):
    code: CodeSquad
    debut: Mois
    fin: Mois
    fin_effective: Mois
    etat: Literal["engagee", "proposee"]


class CapaNouvelle(Strict):
    debut: Trimestre
    nombre: int = Field(ge=1, le=1000)


class CapaBande(Strict):
    code: Code
    libelle: Titre
    source: Literal["scenario", "souhaite", "initiatives"]
    scenario: Titre | None = None
    statut: Code | None = None
    enveloppe: int | None = Field(default=None, ge=0, le=10000)
    verdict: Literal["nominal", "etendu", "ne_rentre_pas"]
    trimestres: list[CapaTrimestre] = Field(default_factory=list, max_length=8)
    squads: list[CapaSquad] = Field(default_factory=list, max_length=50)
    nouvelles: list[CapaNouvelle] = Field(default_factory=list, max_length=20)
    insights: list[InsightRoadmap] = Field(default_factory=list, max_length=20)


class CapaParametres(Strict):
    dev_nominal: int = Field(ge=1, le=100)
    dev_max: int = Field(ge=1, le=100)
    engagement_min_mois: int = Field(ge=1, le=120)


class CapaResume(Strict):
    squads: int = Field(ge=0, le=100000)
    squads_an: float = Field(ge=0, le=100000)
    cout_total: float = Field(ge=0, le=1e13)


class CapaTransverseTrimestre(Strict):
    trimestre: Trimestre
    occupation: float | None = Field(default=None, ge=0, le=1000)
    niveau: Literal["vert", "orange", "rouge"]


class CapaEquipe(Strict):
    code: Code
    libelle: Titre
    trimestres: list[CapaTransverseTrimestre] = Field(default_factory=list, max_length=8)


class CapaInsightTransverse(Strict):
    equipe: Code
    trimestre: Trimestre
    pourcentage: int = Field(ge=0, le=100000)
    niveau: Literal["orange", "rouge"]
    demarrent: int = Field(ge=0, le=10000)


class CapaTransverse(Strict):
    equipes: list[CapaEquipe] = Field(default_factory=list, max_length=20)
    insights: list[CapaInsightTransverse] = Field(default_factory=list, max_length=40)


class CapaciteRoadmap(Strict):
    """Faits de la diapositive capacitaire (extension Capacité) : ceux de l'écran, calculés par le code ; le service ne calcule rien."""

    parametres: CapaParametres
    resume: CapaResume
    bandes: list[CapaBande] = Field(default_factory=list, max_length=100)
    transverse: CapaTransverse = Field(default_factory=CapaTransverse)


class DemandeRoadmap(Gabarit):
    """Roadmap : une diapositive paysage par vue demandée (simplifiée, dépendances, capacitaire). Les faits viennent de la lecture de l'écran."""

    photographie: PhotoRoadmap
    etat: Literal["officielle", "simulee", "non_arbitree"]
    composition: list[CompositionRoadmap] = Field(default_factory=list, max_length=100)
    fenetre: FenetreRoadmap
    filtres: FiltresRoadmap = Field(default_factory=FiltresRoadmap)
    origines: list[Code] = Field(default_factory=list, max_length=20)
    vues: list[Literal["simplifiee", "dependances", "capacitaire"]] = Field(min_length=1, max_length=3)
    bandes: list[BandeRoadmap] = Field(default_factory=list, max_length=100)
    correspondances: list[CorrespondanceRoadmap] = Field(default_factory=list, max_length=200)
    flux: list[CelluleFlux] = Field(default_factory=list, max_length=400)
    insights_simplifiee: InsightsRoadmap = Field(default_factory=InsightsRoadmap)
    insights_dependances: InsightsRoadmap = Field(default_factory=InsightsRoadmap)
    capacite: CapaciteRoadmap | None = None

    @model_validator(mode="after")
    def _capacite_si_vue(self) -> "DemandeRoadmap":
        """La vue capacitaire exige ses faits ; sans la vue, aucune donnée de capacité n'est acceptée (une extension inactive ne laisse aucune trace)."""
        if ("capacitaire" in self.vues) != (self.capacite is not None):
            raise ValueError("capacite et vue capacitaire vont ensemble")
        return self
