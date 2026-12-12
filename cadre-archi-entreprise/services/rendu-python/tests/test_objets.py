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
    assert "Sans initiative" in tout and "T4 2027" in tout


def test_application_note_avec_virgule_et_sans_note() -> None:
    tout = textes(rendre(EXEMPLES["application"]))
    assert "2,9" in tout and "Non placée" in tout and "Investir" in tout


def test_regles_en_ecart_et_instance() -> None:
    assert "REG-014 · Identité propagée" in textes(rendre(EXEMPLES["regles_ecart"]))
    tout = textes(rendre(EXEMPLES["instance"]))
    assert "Comité d'architecture" in tout and "Ordre du jour validé le 05/01/2027" in tout and "Décisions par état" in tout


def test_texte_trop_long_est_coupe() -> None:
    objet = {**EXEMPLES["gap"], "lignes": [{**EXEMPLES["gap"]["lignes"][0], "gap": "mot " * 29}]}
    assert "…" in textes(rendre(objet))


@pytest.mark.parametrize("modif", [
    lambda o: {**o, "inconnu": 1},
    lambda o: {**o, "type": "autre"},
    lambda o: {**o, "lignes": [{**o["lignes"][0], "couverture": "violet"}]},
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
    for attendu in ["+30 k€", "−16 k€", "dépassement", "écart non calculé", "coût des équipes non saisi"]:
        assert attendu in tout


def test_serie_trop_longue_refusee() -> None:
    objet = {**EXEMPLES["equipe"], "aire": {**EXEMPLES["equipe"]["aire"], "series": [{"nom": "x", "valeurs": [1.0] * 61}]}}
    assert client.post("/rendu/slide-objet", json={"objet": objet}).status_code == 422


def test_enjeux_trois_niveaux_et_modes() -> None:
    tout = textes(rendre(EXEMPLES["enjeux"]))
    for attendu in ["1 · Réduire les coûts d'exploitation", "Moderniser le cœur", "62 / 80 %", "4 / 6", "à mesurer", "calculé", "saisi", "jalon"]:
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
    assert "Sans application" in tout and "Redondante" in tout


def test_capacites_couverture_inconnue_refusee() -> None:
    z = {"nom": "Z", "capacites": [{"nom": "C", "couverture": "inconnue"}]}
    assert client.post("/rendu/slide-objet", json={"objet": {"type": "capacites", "zones": [z]}}).status_code == 422


def test_lots_par_vague_et_decisions_en_cartes() -> None:
    tout = textes(rendre(EXEMPLES["lots"]))
    assert "Vague 2" in tout and "INI-003 · Nouveau moteur de gestion" in tout and "Démarre T1 2027" in tout and "attend 2" in tout and "Non placée" in tout
    assert "INI-001 démarre 2 trim. trop tard" in tout and "Rédigé par l'assistant · à relire" in tout and "premier arbitrage" in tout
    sans_ia = {**EXEMPLES["lots"], "lecture_par_ia": False}
    assert "Faits calculés par Cadre" in textes(rendre(sans_ia)) and "Rédigé par l'assistant" not in textes(rendre(sans_ia))
    assert "Lecture" not in textes(rendre({k: v for k, v in EXEMPLES["lots"].items() if k not in ("lecture", "lecture_par_ia")}))
    tout = textes(rendre(EXEMPLES["decisions"]))
    assert "Lancer la phase 1" in tout and "Remplacée" in tout and "attente 12 j" in tout and "Décideur : Direction SI" in tout


def test_gantt_barres_marges_et_jalons() -> None:
    prs = Presentation(BytesIO(rendre(EXEMPLES["gantt"])))
    noms = [f.name for f in prs.slides[0].shapes]
    assert sum(n.startswith("barre-") for n in noms) == 7
    assert "marge-INI-001 Socle API" in noms and sum(n.startswith("jalon-") for n in noms) == 3
    barre = {f.name: f for f in prs.slides[0].shapes}["barre-INI-004 Référentiel client"]
    assert barre.width > 0
    tout = textes(rendre(EXEMPLES["gantt"]))
    assert "2027" in tout and "2028" in tout and "T1" in tout


def test_gantt_beaucoup_de_barres_tiennent_sur_la_slide_et_la_legende_suit_le_contenu() -> None:
    groupes = [{"nom": f"P{i}", "barres": [{"libelle": f"INI-{i}{j} Initiative", "debut": "2027-01", "fin": "2027-06"} for j in range(6)]} for i in range(3)]
    objet = {**EXEMPLES["gantt"], "groupes": groupes, "jalons": [], "note": "18 initiatives sur 31 affichées"}
    prs = Presentation(BytesIO(rendre(objet)))
    bas = prs.slide_height
    assert all(f.top + f.height <= bas for f in prs.slides[0].shapes)
    tout = textes(rendre(objet))
    assert "18 initiatives sur 31 affichées" in tout and "jalons" not in tout and "programme externe" not in tout


def test_gantt_hors_fenetre_ignore_et_mois_invalide_refuse() -> None:
    objet = {**EXEMPLES["gantt"], "groupes": [{"nom": "G", "barres": [{"libelle": "Loin", "debut": "2035-01", "fin": "2035-06"}]}], "jalons": [{"libelle": "J", "mois": "2040-01"}]}
    noms = [f.name for f in Presentation(BytesIO(rendre(objet))).slides[0].shapes]
    assert not any(n.startswith(("barre-", "jalon-")) for n in noms)
    mauvais = {**EXEMPLES["gantt"], "debut": "2027-13"}
    assert client.post("/rendu/slide-objet", json={"objet": mauvais}).status_code == 422


def test_time_bulles_anneau_et_panneaux() -> None:
    prs = Presentation(BytesIO(rendre(EXEMPLES["time"])))
    noms = [f.name for f in prs.slides[0].shapes]
    assert sum(n.startswith("bulle-") for n in noms) == 9 and sum(n.startswith("quadrant-") for n in noms) == 4
    tout = textes(rendre(EXEMPLES["time"]))
    for attendu in ["Migrate", "Invest", "décidé : Invest", "Non placées", "À revoir", "Santé technique →"]:
        assert attendu in tout


def test_slides_historiques_alignees_sur_la_charte() -> None:
    r = client.post("/rendu/slide-decision", json={"adr": {"id": "ADR-001", "titre": "T", "statut": "propose", "decideur": "D"}})
    prs = Presentation(BytesIO(r.content))
    assert any(f.name == "titre-lisere" for f in prs.slides[0].shapes)
    assert prs.slides[0].shapes.title.text_frame.paragraphs[0].runs[0].font.bold


def test_aucun_element_d_interface_ni_mention_de_maquette() -> None:
    interdits = ["proposition de mise en page", "données fictives", "rattacher un gap", "+ résultat clé", "Clic sur"]
    for nom, objet in EXEMPLES.items():
        r = client.post("/rendu/slide-objet", json={"objet": objet, "date": "2026-12-10"})
        tout = textes(r.content)
        for mot in interdits:
            assert mot not in tout, (nom, mot)
        assert "2026-12-10" in tout and "Cadre · " in tout, nom


def test_pied_avec_objet_date_et_numero() -> None:
    r = client.post("/rendu/slide-objet", json={"objet": EXEMPLES["gap"], "date": "2026-12-10"})
    tout = textes(r.content)
    assert "Cadre · Gaps · 2026-12-10" in tout
    assert client.post("/rendu/slide-objet", json={"objet": EXEMPLES["gap"], "date": "10/12"}).status_code == 422


def test_cout_equipe_sans_capacite_sans_panneau_de_lecture() -> None:
    objet = {"type": "cout_equipe", "lignes": [
        {"portefeuille": "A", "capacite_k": 100, "cout_k": 80},
        {"portefeuille": "B", "cout_k": 50, "situation": "capacite_non_fixee"},
        {"portefeuille": "C", "situation": "aucune_equipe"},
    ]}
    contenu = rendre(objet)
    tout = textes(contenu)
    assert "+20 k€" in tout and tout.count("écart non calculé") == 2 and "aucune équipe active" in tout and "capacité non fixée" in tout
    assert "Lecture" not in tout
