"""Service de rendu de Cadre : reçoit des faits en JSON, renvoie un fichier. Aucun accès au référentiel."""

import base64
import binascii

from fastapi import FastAPI, Response

from . import deck_porte_b, dossier, dossier_porte, lecture_diapositive, note_arbitrage, objets, roadmap, schemas, slides
from .libelles import LANGUES
from .modeles_lecture import DemandeLireDiapositive, DiapositiveLue
from .modeles_deck import DemandeDeckPorteB
from .modeles_objets import DemandeSlideObjet
from .modeles import DemandeDossier, DemandeDossierPorte, DemandeNoteArbitrage, DemandePackRevue, DemandeRoadmap, DemandeSchema, DemandeSlideDecision

PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation"
DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

app = FastAPI(title="cadre-rendu", docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/sante")
def sante() -> dict[str, str]:
    return {"statut": "ok"}


def _langue_connue(langue: str) -> Response | None:
    if langue not in LANGUES:
        return Response(status_code=422, content=b'{"erreur":"langue_inconnue"}', media_type="application/json")
    return None


@app.post("/rendu/slide-decision")
def slide_decision(demande: DemandeSlideDecision) -> Response:
    return _langue_connue(demande.langue) or Response(content=slides.slide_decision(demande), media_type=PPTX)


@app.post("/rendu/pack-revue")
def pack_revue(demande: DemandePackRevue) -> Response:
    return _langue_connue(demande.langue) or Response(content=slides.pack_revue(demande), media_type=PPTX)


@app.post("/rendu/schema")
def schema(demande: DemandeSchema) -> Response:
    return _langue_connue(demande.langue) or Response(content=schemas.schema_pptx(demande), media_type=PPTX)


@app.post("/rendu/dossier")
def rendu_dossier(demande: DemandeDossier) -> Response:
    if (refus := _langue_connue(demande.langue)) is not None:
        return refus
    if demande.format == "docx":
        return Response(content=dossier.dossier_docx(demande), media_type=DOCX)
    return Response(content=dossier.dossier_pptx(demande), media_type=PPTX)


@app.post("/rendu/dossier-porte")
def rendu_dossier_porte(demande: DemandeDossierPorte) -> Response:
    return _langue_connue(demande.langue) or Response(content=dossier_porte.dossier_porte_pptx(demande), media_type=PPTX)


@app.post("/rendu/note-arbitrage")
def rendu_note_arbitrage(demande: DemandeNoteArbitrage) -> Response:
    return _langue_connue(demande.langue) or Response(content=note_arbitrage.note_arbitrage_pptx(demande), media_type=PPTX)


@app.post("/rendu/roadmap")
def rendu_roadmap(demande: DemandeRoadmap) -> Response:
    return _langue_connue(demande.langue) or Response(content=roadmap.roadmap_pptx(demande), media_type=PPTX)


@app.post("/rendu/slide-objet")
def slide_objet(demande: DemandeSlideObjet) -> Response:
    return _langue_connue(demande.langue) or Response(content=objets.slide_objet(demande), media_type=PPTX)


@app.post("/rendu/deck-porte-b")
def rendu_deck_porte_b(demande: DemandeDeckPorteB) -> Response:
    return _langue_connue(demande.langue) or Response(content=deck_porte_b.deck_porte_b_pptx(demande), media_type=PPTX)


def _refus(code: str) -> Response:
    return Response(status_code=422, content=f'{{"erreur":"{code}"}}'.encode(), media_type="application/json")


@app.post("/lecture/diapositive", response_model=DiapositiveLue)
def lire_diapositive(demande: DemandeLireDiapositive) -> Response:
    """Décrit une diapositive (formes, connecteurs, images) sans rien dessiner ni conserver."""
    try:
        contenu = base64.b64decode(demande.pptx_base64, validate=True)
    except (binascii.Error, ValueError):
        return _refus("pptx_illisible")
    try:
        lue = lecture_diapositive.lire_diapositive(contenu, demande.diapositive)
    except lecture_diapositive.LectureRefusee as e:
        return _refus(e.code)
    return Response(content=lue.model_dump_json(), media_type="application/json")
