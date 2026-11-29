"""Choix du gabarit pptx : client, puis défaut de la langue, puis gabarit embarqué."""

import os
from pathlib import Path

from pptx import Presentation
from pptx.presentation import Presentation as Prs
from pptx.slide import SlideLayout
from pptx.util import Emu

RACINE = Path(os.environ.get("CADRE_RENDU_GABARITS", str(Path(__file__).parent / "gabarits")))
NOM_MISE_EN_PAGE = "Cadre titre seul"
LARGEUR, HAUTEUR = Emu(12192000), Emu(6858000)  # 16:9


def ouvrir(langue: str, client: str) -> Prs:
    """`langue` et `client` sont validés (motif sans séparateur) ; le chemin reste de toute façon sous la racine."""
    racine = RACINE.resolve()
    for dossier in (client, "defaut"):
        fichier = (racine / langue / dossier / "gabarit.pptx").resolve()
        if fichier.is_relative_to(racine) and fichier.is_file():
            return Presentation(str(fichier))
    prs = Presentation()
    prs.slide_width, prs.slide_height = LARGEUR, HAUTEUR
    return prs


def mise_en_page(prs: Prs) -> SlideLayout:
    """Mise en page « Cadre titre seul » du gabarit, à défaut la n° 5 (titre seul), à défaut la dernière."""
    couches = list(prs.slide_layouts)
    for couche in couches:
        if couche.name == NOM_MISE_EN_PAGE:
            return couche
    return couches[5] if len(couches) > 5 else couches[-1]
