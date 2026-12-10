from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from pptx import Presentation

from rendu.app import PPTX, app
from exemples_objets import EXEMPLES

client = TestClient(app)


def rendre(objet: dict) -> bytes:
    r = client.post("/rendu/slide-objet", json={"objet": objet})
    assert r.status_code == 200, r.text
    assert r.headers["content-type"] == PPTX
    return r.content


def textes(contenu: bytes) -> str:
    prs = Presentation(BytesIO(contenu))
    return "\n".join(f.text_frame.text for s in prs.slides for f in s.shapes if f.has_text_frame)


def test_chaque_objet_donne_une_slide_dans_la_page() -> None:
    for nom, objet in EXEMPLES.items():
        prs = Presentation(BytesIO(rendre(objet)))
        assert len(prs.slides) == 1, nom
        for f in prs.slides[0].shapes:
            assert f.left >= 0 and f.top >= 0, (nom, f.name)
            assert f.left + f.width <= prs.slide_width and f.top + f.height <= prs.slide_height, (nom, f.name)


def test_portefeuille_pastilles_et_ecart_non_calcule() -> None:
    tout = textes(rendre(EXEMPLES["portefeuille"]))
    for attendu in ["Portefeuilles : lecture et signal de capacité", "Parcours clients", "Couvert", "+110 k€", "−65 k€", "non calculé"]:
        assert attendu in tout


def test_budget_tuiles_et_total() -> None:
    tout = textes(rendre(EXEMPLES["budget"]))
    for attendu in ["2 200 k€", "enveloppes fixées", "Total", "2 170", "portefeuille en dépassement", "Dépassement"]:
        assert attendu in tout


def test_gap_groupe_une_fois_par_serie() -> None:
    tout = textes(rendre(EXEMPLES["gap"]))
    assert tout.count("Omnicanale") == 1 and tout.count("Technique") == 1
    assert "À construire" in tout and "T4 2027" in tout


def test_application_note_avec_virgule_et_sans_note() -> None:
    tout = textes(rendre(EXEMPLES["application"]))
    assert "2,9" in tout and "À arbitrer" in tout


def test_regles_en_ecart_et_instance() -> None:
    assert "REG-014 · Identité propagée" in textes(rendre(EXEMPLES["regles_ecart"]))
    tout = textes(rendre(EXEMPLES["instance"]))
    assert "Comité d'architecture" in tout and "Issues à enregistrer" in tout and "Compte rendu" in tout


def test_texte_trop_long_est_coupe() -> None:
    objet = {**EXEMPLES["gap"], "lignes": [{**EXEMPLES["gap"]["lignes"][0], "gap": "mot " * 29}]}
    assert "…" in textes(rendre(objet))


@pytest.mark.parametrize("modif", [
    lambda o: {**o, "inconnu": 1},
    lambda o: {**o, "type": "autre"},
    lambda o: {**o, "lignes": [{**o["lignes"][0], "orientation": {"texte": "x", "ton": "violet"}}]} if o["type"] == "gap" else {**o, "extra": 1},
])
def test_entrees_invalides_refusees(modif) -> None:  # type: ignore[no-untyped-def]
    r = client.post("/rendu/slide-objet", json={"objet": modif(EXEMPLES["gap"])})
    assert r.status_code == 422


def test_langue_inconnue_et_caracteres_de_controle() -> None:
    assert client.post("/rendu/slide-objet", json={"langue": "xx", "objet": EXEMPLES["gap"]}).status_code == 422
    objet = {**EXEMPLES["portefeuille"], "lignes": [{**EXEMPLES["portefeuille"]["lignes"][0], "nom": "A\x00B\x0bC"}]}
    assert "ABC" in textes(rendre(objet))


def test_equipe_graphique_natif_et_cartes() -> None:
    prs = Presentation(BytesIO(rendre(EXEMPLES["equipe"])))
    graphiques = [f for f in prs.slides[0].shapes if f.has_chart]
    assert len(graphiques) == 1
    g = graphiques[0].chart
    assert [s.name for s in g.plots[0].series] == ["internes", "externes", "forfaits"]
    assert list(g.plots[0].categories) == ["T1", "T2", "T3", "T4", "T1", "T2", "T3", "T4"]
    tout = textes(rendre(EXEMPLES["equipe"]))
    assert "Équipe Socle" in tout and "4 internes · 1 externes · 1 200 k€/an" in tout


def test_scenario_tableau_et_courbes() -> None:
    contenu = rendre(EXEMPLES["scenario"])
    prs = Presentation(BytesIO(contenu))
    assert sum(1 for f in prs.slides[0].shapes if f.has_chart) == 1
    tout = textes(contenu)
    assert "E · Plan proposé" in tout and "Dette créée" in tout and "Poids du SI à porter (indicatif)" in tout
    sans = {**EXEMPLES["scenario"], "courbes": None}
    assert not any(f.has_chart for f in Presentation(BytesIO(rendre(sans))).slides[0].shapes)


def test_cout_equipe_signal_et_non_calcule() -> None:
    tout = textes(rendre(EXEMPLES["cout_equipe"]))
    for attendu in ["+30 k€", "−16 k€", "dépassement", "écart non calculé", "coût des équipes non saisi", "Un signal, jamais une limite"]:
        assert attendu in tout


def test_serie_trop_longue_refusee() -> None:
    objet = {**EXEMPLES["equipe"], "aire": {**EXEMPLES["equipe"]["aire"], "series": [{"nom": "x", "valeurs": [1.0] * 61}]}}
    assert client.post("/rendu/slide-objet", json={"objet": objet}).status_code == 422


def test_enjeux_trois_niveaux_et_modes() -> None:
    tout = textes(rendre(EXEMPLES["enjeux"]))
    for attendu in ["1 · Réduire les coûts d'exploitation", "Moderniser le cœur", "62 / 80 %", "calculé", "saisi", "jalon", "+ résultat clé · rattacher un gap"]:
        assert attendu in tout


def test_enjeux_cinq_strategiques_refuses() -> None:
    st = EXEMPLES["enjeux"]["strategiques"][0]
    r = client.post("/rendu/slide-objet", json={"objet": {"type": "enjeux", "strategiques": [st] * 5}})
    assert r.status_code == 422


def test_capacites_une_tuile_par_capacite_et_legende() -> None:
    prs = Presentation(BytesIO(rendre(EXEMPLES["capacites"])))
    tuiles = [f for f in prs.slides[0].shapes if f.name.startswith("capacite-")]
    assert len(tuiles) == sum(len(z["capacites"]) for z in EXEMPLES["capacites"]["zones"])
    tout = textes(rendre(EXEMPLES["capacites"]))
    assert "1 absente" in tout and "4 solide" in tout


def test_capacites_maturite_hors_borne_refusee() -> None:
    z = {"nom": "Z", "capacites": [{"nom": "C", "maturite": 5}]}
    assert client.post("/rendu/slide-objet", json={"objet": {"type": "capacites", "zones": [z]}}).status_code == 422


def test_lots_par_vague_et_decisions_en_cartes() -> None:
    tout = textes(rendre(EXEMPLES["lots"]))
    assert "Vague 2 · T3-T4" in tout and "INI-003 · Nouveau moteur de gestion" in tout and "320 j · 2 équipes" in tout
    tout = textes(rendre(EXEMPLES["decisions"]))
    assert "Lancer la phase 1" in tout and "Reportée" in tout and "Conditions de succès" in tout
