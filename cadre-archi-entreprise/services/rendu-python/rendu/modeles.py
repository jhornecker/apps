"""Contrats d'entrée du service : tout est borné, rien d'inconnu n'est accepté."""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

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
    technologies: Annotated[str, StringConstraints(max_length=80)] = ""
    # Application liée (calques de la fiche) : acceptée, jamais dessinée.
    application: Id | None = None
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
    mode: Literal["utilisation", "api_synchrone", "api_asynchrone", "commande", "evenement", "batch"] | None = None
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


class LigneVoletRendu(Strict):
    montant: float | None = None
    duree_trimestres: int | None = Field(default=None, ge=0, le=400)


class VoletRendu(Strict):
    avant: LigneVoletRendu
    demande: LigneVoletRendu
    apres: LigneVoletRendu
    inchange: bool
    decision: Code


class LotRendu(Strict):
    id: Id
    titre: Titre


class LotsCouvertsRendu(Strict):
    tous: bool
    lots: list[LotRendu] = Field(default_factory=list, max_length=100)


class RevueRendue(Strict):
    """Revue intermédiaire (UX-E21-R5) : motif, nature de la demande, lots couverts et volet budget, calculés par le code."""

    id: Id
    motif: Code | None = None
    precision: str | None = Field(default=None, max_length=500)
    nature: Code
    lots: LotsCouvertsRendu
    volet: VoletRendu | None = None


class Score(Strict):
    fournis: int = Field(ge=0, le=100)
    total: int = Field(ge=0, le=100)
    pourcent: int = Field(ge=0, le=100)


class DemandeDossierPorte(Gabarit):
    """Dossier d'une porte (A ou B) : faits calculés par le code, narration rédigée par l'assistant (brouillon à valider)."""

    porte: Literal["a", "b", "intermediaire"]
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
    revue: RevueRendue | None = None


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


# --- Roadmap (UX-E12-F03) : vision simple, faits calculés par le code, aucune narration ---------------------------------------

Trimestre = Annotated[str, StringConstraints(pattern=r"^\d{4}-T[1-4]$")]


class PhotoRoadmap(Strict):
    date: Date


class FenetreRoadmap(Strict):
    trimestres: list[Trimestre] = Field(min_length=1, max_length=8)


class LigneRoadmap(Strict):
    initiative: Id
    titre: Titre
    teinte: int = Field(ge=0, le=6)
    debut: Trimestre
    duree: int = Field(ge=1, le=40)
    situation: Literal["retenue", "projetee", "non_retenue"] | None = None
    dependances_non_tenues: int = Field(default=0, ge=0)


class BandeRoadmap(Strict):
    genre: Literal["portefeuille", "priorite"]
    code: Code | None = None
    libelle: Titre | None = None
    lignes: list[LigneRoadmap] = Field(default_factory=list, max_length=300)


class ADaterRoadmap(Strict):
    initiative: Id
    titre: Titre
    portefeuille: Titre | None = None
    date_souhaitee: Trimestre | None = None  # trimestre « 2027-T1 » (DateSouhaitee du domaine), plus une date


class DemandeRoadmap(Gabarit):
    """Roadmap, vision simple : une diapositive paysage, les lignes de l'écran. Les faits viennent de la lecture de l'écran."""

    photographie: PhotoRoadmap
    exercice: int | None = Field(default=None, ge=2000, le=2100)
    fenetre: FenetreRoadmap
    bandes: list[BandeRoadmap] = Field(default_factory=list, max_length=100)
    a_dater: list[ADaterRoadmap] = Field(default_factory=list, max_length=200)
