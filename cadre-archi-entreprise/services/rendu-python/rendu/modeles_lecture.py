"""Contrats de la lecture d'une diapositive (UX-E22, § 2.9) : le service ne dessine rien, il décrit ce qu'il lit."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

# 20 Mo de pptx en base64 : 4/3 de la taille, avec une marge pour le remplissage.
PPTX_BASE64_MAX = 28_000_000
# Archive décompressée (bombe de décompression) : 200 Mo et 5 000 entrées au plus.
ARCHIVE_OCTETS_MAX = 200 * 1024 * 1024
ARCHIVE_ENTREES_MAX = 5_000
IMAGE_MAX = 5 * 1024 * 1024
FORMES_MAX = 200
CONNECTEURS_MAX = 400
IMAGES_MAX = 3


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class DemandeLireDiapositive(Strict):
    pptx_base64: str = Field(min_length=1, max_length=PPTX_BASE64_MAX)
    diapositive: int = Field(default=1, ge=1, le=1000)


class FormeLue(Strict):
    id: int
    texte: str = Field(max_length=500)
    x: int
    y: int
    l: int  # noqa: E741
    h: int
    forme: str = Field(max_length=40)


Sens = Literal["avant", "deux", "aucun"]
Liaison = Literal["accroche", "proximite", "aucune"]


class ConnecteurLu(Strict):
    """`depart` et `arrivee` : id d'une forme lue, ou nul si l'extrémité ne touche aucune forme.

    `sens` : `avant` (une pointe : le flux va de `depart` vers `arrivee`, les extrémités sont déjà remises dans ce sens), `deux`
    (pointes aux deux bouts) ou `aucun` (trait sans pointe, sens inconnu ; `depart` est alors le début du tracé).
    `liaison_depart` / `liaison_arrivee` : `accroche` (point d'accroche déclaré dans le fichier), `proximite` (forme déduite de la
    position de l'extrémité) ou `aucune`. `texte_voisin` : texte d'une zone de texte libre posée au milieu du trait, si le trait n'a pas de texte.
    """

    depart: int | None
    arrivee: int | None
    texte: str = Field(max_length=500)
    sens: Sens
    liaison_depart: Liaison
    liaison_arrivee: Liaison
    texte_voisin: str = Field(max_length=500)


class ImageLue(Strict):
    type: str = Field(max_length=20)
    octets_base64: str
    x: int
    y: int
    l: int  # noqa: E741
    h: int


class DiapositiveLue(Strict):
    """Positions et tailles en EMU, dans le repère de la diapositive (largeur x hauteur)."""

    largeur: int
    hauteur: int
    nombre_diapositives: int
    formes: list[FormeLue] = Field(max_length=FORMES_MAX)
    connecteurs: list[ConnecteurLu] = Field(max_length=CONNECTEURS_MAX)
    images: list[ImageLue] = Field(max_length=IMAGES_MAX)
