"""Contrats d'entrée du service : tout est borné, rien d'inconnu n'est accepté."""

from typing import Annotated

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
