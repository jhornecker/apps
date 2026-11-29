"""Service de rendu de Cadre : reçoit des faits en JSON, renvoie un fichier. Aucun accès au référentiel."""

from fastapi import FastAPI, Response

from . import schemas, slides
from .libelles import LANGUES
from .modeles import DemandePackRevue, DemandeSchema, DemandeSlideDecision

PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation"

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
