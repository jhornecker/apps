"""Contrats de la lecture d'une diapositive (UX-E22, § 2.9) : le service ne dessine rien, il décrit ce qu'il lit."""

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


class ConnecteurLu(Strict):
    """`depart` et `arrivee` : id d'une forme lue, ou nul si le connecteur ne touche aucune forme."""

    depart: int | None
    arrivee: int | None
    texte: str = Field(max_length=500)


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
