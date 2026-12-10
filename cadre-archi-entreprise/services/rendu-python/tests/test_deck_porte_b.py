"""Deck de la porte B : sept slides fixes, marquage « rédigé par l'assistant », slides libres, mode dégradé, entrées refusées."""

import copy
from io import BytesIO

from fastapi.testclient import TestClient
from pptx import Presentation

from rendu.app import PPTX, app

client = TestClient(app)

FAITS = {
    "garde": {
        "initiative": {"id": "INI-014", "titre": "Refonte du parcours client", "validation": "a_valider", "complexite": "Moyenne"},
        "portefeuille": {"code": "PF-WEB", "libelle": "Digital et e-commerce"},
        "porte": {"code": "b", "libelle": "Porte B", "etat": "preparee", "issue": None, "prevue": "2026-12-18", "instance": "COPIL"},
        "score": {"fournis": 9, "total": 12, "pourcent": 75},
        "photographie": {"date": "2026-12-10", "version": 2},
    },
    "enjeux": {"statut": "ok", "donnees": {
        "lignes": [{"ref": "enjeux.1", "id": "ENJ-1", "code": "E1", "titre": "Fluidifier le parcours", "niveau": "operationnel", "lien": "direct",
                    "porteur": "Alice Martin", "strategique": {"code": "S1", "titre": "Croissance"}}],
        "gaps": [{"ref": "gaps.1", "id": "GAP-1", "titre": "Paiement hors ligne", "echeance": "2027-03-31"}],
        "strategiques_total": 3, "strategiques_touches": 1}},
    "okr": {"statut": "ok", "donnees": {"resultats": [
        {"ref": "okr.1", "enjeu": "ENJ-1", "libelle": "Taux de conversion", "mode": "saisi", "unite": "pourcent", "depart": 2.0, "actuel": 2.6, "cible": 3.5, "progression": 40}]}},
    "budget": {"statut": "ok", "donnees": {
        "exercice": "2027", "maturite": "estime", "cout_total_alloue": 420.5,
        "trimestres": [{"ref": "budget.t1", "trimestre": "T1 2027", "build": 80.0, "run": 20.0, "total": 100.0}], "enveloppe_portefeuille": 1000.0}},
    "porteurs": {"statut": "ok", "donnees": {
        "porteur_it": "Bruno Leroy", "sponsor": "Claire Dupont", "architecte_referent": "David Petit",
        "avis": {"requis": True, "avis": "favorable", "decision": "ADR-007", "seance": "2026-11-20"},
        "equipe": {"ref": "equipe.1", "code": "EQ-WEB", "libelle": "Équipe web", "personnes": 6.0, "internes": 4.0, "externes": 2.0, "debut": "2027-01", "fin": "2027-12"}}},
    "trajectoire": {"statut": "ok", "donnees": {
        "lots": [{"ref": "lots.1", "id": "LOT-1", "titre": "Cadrage", "statut": "en_cours", "debut": "2027-T1", "fin": "2027-T2"}],
        "alertes": [{"ref": "alertes.1", "code": "dependance_en_retard", "niveau": "avertissement", "cible": "INI-020"}]}},
    "decision": {"attendus": [{"ref": "attendus.1", "code": "avis_da", "statut": "fourni", "source": "calcule", "note": None}],
                 "alertes": []},
}
RECIT = {
    "garde": "Refonte du parcours client.",
    "enjeux": "Répond à un enjeu de croissance.", "okr": "La conversion progresse.", "budget": "Coût maîtrisé.",
    "porteurs": "Équipe constituée.", "trajectoire": {"dependances": "Une dépendance à surveiller.", "alertes": "Une alerte ouverte."},
    "decision": {"issue": "go_avec_reserves", "titre": "Go avec réserves", "conditions": ["Lever la dépendance"]},
}
LIBRE = {
    "apres": "budget", "titre": "Risques de livraison", "sous_titre": "Vue assistant",
    "gauche": [
        {"type": "texte", "titre": "Constat", "contenu": "Le calendrier est tendu."},
        {"type": "puces", "puces": ["Dépendance à INI-020", "Équipe à consolider"]},
        {"type": "citation", "texte": "Budget estimé", "origine": "budget"},
    ],
    "droite": [
        {"type": "faits", "lignes": [{"libelle": "Coût", "valeur": 420.5, "origine": "budget"}]},
        {"type": "tableau", "lignes": [{"libelle": "T1", "valeur": 100, "origine": "budget"}, {"libelle": "Exercice", "valeur": "2027", "origine": "budget"}]},
        {"type": "graphique", "forme": "barres", "points": [{"libelle": "Build", "valeur": 80, "origine": "budget"}, {"libelle": "Run", "valeur": 20, "origine": "budget"}]},
    ],
}


def corps(**surcharge):
    d = {"faits": copy.deepcopy(FAITS), "narration_par_ia": True, "recit": copy.deepcopy(RECIT), "libres": []}
    d.update(surcharge)
    return d


def appel(d):
    r = client.post("/rendu/deck-porte-b", json=d)
    return r


def textes(contenu: bytes):
    prs = Presentation(BytesIO(contenu))
    par_slide = []
    for slide in prs.slides:
        t = []
        for f in slide.shapes:
            if f.has_text_frame:
                t.append(f.text_frame.text)
            if getattr(f, "has_table", False) and f.has_table:
                t.extend(c.text for r in f.table.rows for c in r.cells)
        par_slide.append("\n".join(t))
    return par_slide


def test_sept_slides_fixes_et_marquage_assistant() -> None:
    r = appel(corps())
    assert r.status_code == 200 and r.headers["content-type"] == PPTX
    s = textes(r.content)
    assert len(s) == 7
    assert "Refonte du parcours client" in s[0]
    assert "Rédigé par l'assistant" in "\n".join(s)
    assert "Taux de conversion" in s[2] and "Bruno Leroy" in s[4]


def test_mode_degrade_sans_recit_et_sans_libre() -> None:
    r = appel(corps(narration_par_ia=False, recit=None, libres=[LIBRE]))
    assert r.status_code == 200
    s = textes(r.content)
    assert len(s) == 7
    assert "Rédigé par l'assistant" not in "\n".join(s)


def test_slide_libre_tous_les_blocs_inseree_apres_budget() -> None:
    r = appel(corps(libres=[LIBRE]))
    assert r.status_code == 200
    s = textes(r.content)
    assert len(s) == 8
    assert "Risques de livraison" in s[4]
    assert "Slide ajoutée par l'assistant" in s[4]
    assert "Le calendrier est tendu." in s[4]


def test_section_inaccessible_ne_casse_pas_le_deck() -> None:
    d = corps()
    d["faits"]["budget"] = {"statut": "inaccessible"}
    d["faits"]["okr"] = {"statut": "inaccessible"}
    r = appel(d)
    assert r.status_code == 200 and len(textes(r.content)) == 7


def test_entrees_refusees() -> None:
    assert appel(corps(libres=[LIBRE] * 4)).status_code == 422
    d = corps()
    d["extra"] = 1
    assert appel(d).status_code == 422
    d = corps(libres=[{**LIBRE, "gauche": [{"type": "inconnu"}]}])
    assert appel(d).status_code == 422


def test_trajectoire_dessine_les_lots_dates() -> None:
    s = textes(appel(corps()).content)
    assert "LOT-1" in s[5] and "Aucun lot" not in s[5]


def test_budget_situation_du_portefeuille_et_signal_des_equipes() -> None:
    """Slide 4 validée : enveloppe, arbitré, dont l'initiative, consommé, disponible et voyant, équipe et coût facial, écart des équipes."""
    d = corps()
    d["faits"]["budget"]["donnees"].update({
        "situation": {"enveloppe": 420000, "arbitre": 380000, "consomme": 210000, "dont_initiative": 140000, "disponible": 40000, "voyant": "dans_enveloppe"},
        "equipes": {"trimestre": "2027-T1", "cout_annuel": 380000, "capacite_annuelle": 420000, "ecart_annuel": 40000, "statut": "disponible"},
    })
    d["faits"]["porteurs"]["donnees"]["equipe"]["cout_trimestre"] = 36000
    r = appel(d)
    assert r.status_code == 200
    s = textes(r.content)[3]
    for attendu in ("Arbitré, INI-014 comprise", "380 k€", "Consommé à ce jour", "210 k€", "40 k€", "Dans l'enveloppe", "coût facial 36 k€", "écart +40 k€"):
        assert attendu in s, attendu


def test_budget_sans_situation_garde_enveloppe_et_cout() -> None:
    s = textes(appel(corps()).content)[3]
    assert "Enveloppe fixée" in s and "Coût total alloué" in s and "disponibles" not in s


def test_recit_markdown_gras_sans_asterisques() -> None:
    recit = copy.deepcopy(RECIT)
    recit["budget"] = "**Signal, pas contrainte.** Coût maîtrisé."
    prs = Presentation(BytesIO(appel(corps(recit=recit)).content))
    runs = [r for f in prs.slides[3].shapes if f.has_text_frame for p in f.text_frame.paragraphs for r in p.runs]
    assert not any("**" in r.text for r in runs)
    assert any(r.text == "Signal, pas contrainte." and r.font.bold for r in runs)
    assert any(r.text == " Coût maîtrisé." and not r.font.bold for r in runs)


def test_decision_montre_les_quatre_issues_dont_la_proposee() -> None:
    s = textes(appel(corps()).content)[6]
    assert "Go avec réserves · proposée" in s and "Ajourné" in s and "No go" in s


def test_enjeu_strategique_libelle_comme_tel() -> None:
    s = textes(appel(corps()).content)[1]
    assert "Enjeu stratégique · servi directement" in s
