from io import BytesIO

from fastapi.testclient import TestClient
from pptx import Presentation

from rendu.app import PPTX, app

client = TestClient(app)

ADR = {
    "id": "ADR-001",
    "titre": "Choix du bus d'événements",
    "statut": "propose",
    "decideur": "Direction SI",
    "initiative": "INI-001 · Refonte commandes",
    "contexte": "## Contexte\nLe SI actuel est **couplé**.",
    "options": "- Kafka\n- RabbitMQ",
    "decision": "Retenir Kafka.",
    "consequences": "Formation des équipes.",
    "regles_en_ecart": [{"id": "REG-INT-01", "titre": "Pas de point à point"}],
}


def textes(contenu: bytes) -> list[str]:
    prs = Presentation(BytesIO(contenu))
    sortie: list[str] = []
    for slide in prs.slides:
        for forme in slide.shapes:
            if forme.has_text_frame:
                sortie.append(forme.text_frame.text)
            if getattr(forme, "has_table", False) and forme.has_table:
                sortie.extend(c.text for r in forme.table.rows for c in r.cells)
    return sortie


def test_slide_decision_contient_les_cinq_blocs() -> None:
    r = client.post("/rendu/slide-decision", json={"adr": ADR})
    assert r.status_code == 200
    assert r.headers["content-type"] == PPTX
    tout = "\n".join(textes(r.content))
    for attendu in ["ADR-001 · Choix du bus", "Proposé", "Contexte", "Options", "Décision proposée", "Conséquences",
                    "Le SI actuel est couplé.", "• Kafka", "REG-INT-01 — Pas de point à point", "Règles en écart"]:
        assert attendu in tout


def test_section_vide_et_aucune_regle() -> None:
    adr = {**ADR, "contexte": "", "regles_en_ecart": []}
    tout = "\n".join(textes(client.post("/rendu/slide-decision", json={"adr": adr}).content))
    assert "À compléter" in tout and "Aucune règle en écart" in tout


def test_texte_long_coupe() -> None:
    adr = {**ADR, "contexte": "mot " * 1000}
    tout = "\n".join(textes(client.post("/rendu/slide-decision", json={"adr": adr}).content))
    assert "…" in tout and len(tout) < 4000


def test_pack_de_revue_titre_ordre_du_jour_et_slide_par_adr() -> None:
    corps = {
        "revue": {"id": "REV-2026-12", "titre": "DA décembre", "instance": "design_authority", "date": "2026-12-03", "duree_min": 90, "membres": ["Alice", "Bob"]},
        "sujets": [
            {"ordre": 2, "id": "INI-001", "type": "initiative", "titre": "Refonte"},
            {"ordre": 1, "id": "ADR-001", "type": "adr", "titre": "Bus", "duree_min": 20, "decideur": "Direction SI", "statut": "propose"},
        ],
        "adrs": [ADR],
    }
    r = client.post("/rendu/pack-revue", json=corps)
    assert r.status_code == 200
    prs = Presentation(BytesIO(r.content))
    assert len(prs.slides) == 3
    tout = "\n".join(textes(r.content))
    assert "Design authority" in tout and "Alice, Bob" in tout and "Ordre du jour" in tout and "20 min" in tout
    assert tout.index("ADR-001 · Bus") < tout.index("INI-001 · Refonte")


def test_pack_sans_sujet() -> None:
    corps = {"revue": {"id": "REV-2026-12", "titre": "DA", "instance": "design_authority", "date": "2026-12-03", "duree_min": 60}}
    assert len(Presentation(BytesIO(client.post("/rendu/pack-revue", json=corps).content)).slides) == 2


def test_entrees_refusees() -> None:
    assert client.post("/rendu/slide-decision", json={"adr": ADR, "inconnu": 1}).status_code == 422
    assert client.post("/rendu/slide-decision", json={"adr": ADR, "client": "../../etc"}).status_code == 422
    assert client.post("/rendu/slide-decision", json={"adr": ADR, "langue": "xx"}).status_code == 422
    assert client.post("/rendu/slide-decision", json={"adr": {**ADR, "id": "n'importe quoi"}}).status_code == 422


def test_gabarit_client_inconnu_replie_sur_embarque() -> None:
    assert client.post("/rendu/slide-decision", json={"adr": ADR, "client": "acme"}).status_code == 200


def test_adr_sans_initiative_et_code_inconnu_affiche_tel_quel() -> None:
    adr = {**ADR, "statut": "code_inconnu"}
    adr.pop("initiative")
    r = client.post("/rendu/slide-decision", json={"adr": adr})
    assert r.status_code == 200
    assert "code_inconnu" in "\n".join(textes(r.content))


def test_puces_courtes_nombreuses_coupees_en_hauteur() -> None:
    options = "\n".join(f"- p{i}" for i in range(40))
    r = client.post("/rendu/slide-decision", json={"adr": {**ADR, "options": options}})
    tout = "\n".join(textes(r.content))
    assert "p7" in tout and "p20" not in tout


def test_limites_du_contrat() -> None:
    assert client.post("/rendu/slide-decision", json={"adr": {**ADR, "contexte": "x" * 20000}}).status_code == 200
    assert client.post("/rendu/slide-decision", json={"adr": {**ADR, "contexte": "x" * 20001}}).status_code == 422
    sujets = [{"ordre": i + 1, "id": "ADR-001", "type": "adr", "titre": "t"} for i in range(101)]
    corps = {"revue": {"id": "REV-2026-12", "titre": "DA", "instance": "design_authority", "date": "2026-12-03", "duree_min": 60}, "sujets": sujets}
    assert client.post("/rendu/pack-revue", json=corps).status_code == 422


def test_ordre_du_jour_pagine_au_dela_de_14_sujets() -> None:
    sujets = [{"ordre": i + 1, "id": "ADR-001", "type": "adr", "titre": f"sujet {i}"} for i in range(30)]
    corps = {"revue": {"id": "REV-2026-12", "titre": "DA", "instance": "design_authority", "date": "2026-12-03", "duree_min": 60}, "sujets": sujets}
    prs = Presentation(BytesIO(client.post("/rendu/pack-revue", json=corps).content))
    assert len(prs.slides) == 1 + 3
