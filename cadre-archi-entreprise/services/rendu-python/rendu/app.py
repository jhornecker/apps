"""Service de rendu de Cadre. Les générateurs pptx / docx arrivent avec MVP-E10."""

from fastapi import FastAPI

app = FastAPI(title="cadre-rendu", docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/sante")
def sante() -> dict[str, str]:
    return {"statut": "ok"}
