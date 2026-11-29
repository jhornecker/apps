from fastapi.testclient import TestClient

from rendu.app import app


def test_sante_repond_ok() -> None:
    reponse = TestClient(app).get("/sante")
    assert reponse.status_code == 200
    assert reponse.json() == {"statut": "ok"}


def test_documentation_interactive_desactivee() -> None:
    client = TestClient(app)
    assert client.get("/docs").status_code == 404
    assert client.get("/openapi.json").status_code == 404
