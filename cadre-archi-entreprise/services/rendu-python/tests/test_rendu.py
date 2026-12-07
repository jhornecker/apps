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


def test_pack_de_seance_avec_les_codes_du_registre_des_decisions() -> None:
    corps = {
        "revue": {"id": "INS-01", "titre": "Comité Digital", "instance": "comite_portefeuille", "date": "2026-12-10", "duree_min": 60},
        "sujets": [{"ordre": 1, "id": "DEC-012", "type": "decision", "titre": "Arbitrage", "decideur": "DSI", "statut": "soumise"}],
        "adrs": [{**ADR, "id": "DEC-012", "statut": "soumise"}],
    }
    r = client.post("/rendu/pack-revue", json=corps)
    assert r.status_code == 200
    tout = "\n".join(textes(r.content))
    assert "Comité de portefeuille" in tout and "Soumise" in tout and "DEC-012" in tout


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


def _noeud(cle: str, type_: str, x: int, y: int, interne: bool = False, nom: str = "") -> dict:
    return {"cle": cle, "nom": nom or cle, "type": type_, "description": "desc " + cle, "interne": interne, "x": x, "y": y, "l": 220, "h": 92}


DISPOSITION = {
    "largeur": 900,
    "hauteur": 300,
    "noeuds": [_noeud("u", "personne", 40, 100, nom="Distributeur"), _noeud("s", "systeme", 380, 100, True, "Portail"), _noeud("crm", "externe", 640, 100, nom="CRM")],
    "perimetre": None,
    "liens": [
        {"de": "u", "vers": "s", "libelle": "utilise", "technologie": "", "x1": 260, "y1": 146, "x2": 380, "y2": 146, "lx": 320, "ly": 146},
        {"de": "s", "vers": "crm", "libelle": "API", "technologie": "REST", "x1": 600, "y1": 146, "x2": 640, "y2": 146, "lx": 620, "ly": 146},
    ],
}


def test_schema_formes_natives_textes_et_fleches() -> None:
    r = client.post("/rendu/schema", json={"niveau": "c1", "titre": "C1 · Portail", "disposition": DISPOSITION})
    assert r.status_code == 200 and r.headers["content-type"] == PPTX
    prs = Presentation(BytesIO(r.content))
    assert len(prs.slides) == 1
    formes = list(prs.slides[0].shapes)
    noms = [f.name for f in formes]
    assert {"element-u", "element-s", "element-crm", "relation-u-s", "relation-s-crm"} <= set(noms)
    tout = "\n".join(textes(r.content))
    for attendu in ["C1 · Portail", "Distributeur", "Portail", "CRM", "[Personne]", "[Système étudié]", "[Système externe]", "utilise", "API [REST]"]:
        assert attendu in tout
    # connecteurs natifs avec pointe de flèche
    xml = [f._element.xml for f in formes if f.name.startswith("relation-")]
    assert len(xml) == 2 and all("tailEnd" in x for x in xml)
    # tout tient dans la diapositive
    for f in formes:
        assert f.left >= 0 and f.top >= 0 and f.left + f.width <= prs.slide_width and f.top + f.height <= prs.slide_height


def test_schema_c2_perimetre_et_caracteres_de_controle() -> None:
    d = {**DISPOSITION, "perimetre": {"x": 300, "y": 60, "l": 360, "h": 180}}
    d["noeuds"] = [{**d["noeuds"][0]}, {**_noeud("w", "application", 380, 100, True, "Web\x07\x00")}]
    d["liens"] = []
    r = client.post("/rendu/schema", json={"niveau": "c2", "titre": "C2\x01", "disposition": d})
    assert r.status_code == 200
    tout = "\n".join(textes(r.content))
    assert "Système étudié" in tout and "Web" in tout and "\x07" not in tout


def test_schema_entrees_refusees() -> None:
    base = {"niveau": "c1", "titre": "T", "disposition": DISPOSITION}
    assert client.post("/rendu/schema", json={**base, "niveau": "c3"}).status_code == 422
    assert client.post("/rendu/schema", json={**base, "extra": 1}).status_code == 422
    assert client.post("/rendu/schema", json={**base, "langue": "xx"}).status_code == 422
    assert client.post("/rendu/schema", json={**base, "disposition": {**DISPOSITION, "noeuds": [_noeud("../x", "externe", 0, 0)]}}).status_code == 422
    assert client.post("/rendu/schema", json={**base, "disposition": {**DISPOSITION, "noeuds": [_noeud(f"n{i}", "externe", 0, 0) for i in range(41)]}}).status_code == 422
    assert client.post("/rendu/schema", json={**base, "disposition": {**DISPOSITION, "noeuds": [{**_noeud("a", "inconnu", 0, 0)}]}}).status_code == 422


DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
DOSSIER = {
    "format": "pptx",
    "initiative": {"id": "INI-009", "titre": "Portail distributeur – souscription en ligne", "categorie": "nouveau_produit", "statut": "en_instruction", "classement": "cible", "echeance": "T3 2027", "sponsor": "Direction commerciale", "porteur": "a.durand", "completude": 8},
    "photographie": {"date": "2026-11-29", "version": 2},
    "narration_par_ia": True,
    "narration": {
        "synthese": "Le portail remplace les formulaires PDF.\n- Gain de temps\n- Plus de volume",
        "contexte": "**Enjeu** : distribution et partenaires.",
        "solution": "Un portail SaaS adossé au référentiel client.",
        "risques": "Une règle est en écart : clause de réversibilité.",
        "recommandation": "Décider l'ADR-034 en revue.",
    },
    "qualification": [{"question": "enjeu", "reponse": "Distribution"}],
    "valeur": {"cout": {"build": 420000, "run_annuel": 60000, "devise": "EUR"}, "nature": ["productivite"], "valeur_attendue": "-35 % de temps", "horizon_mois": 18},
    "enjeux": [{"id": "ENJ-02", "titre": "Distribution et partenaires"}],
    "gaps": [{"id": "G-03", "titre": "Souscription manuelle", "niveau": "reduit", "priorite": "haute"}],
    "applications": [{"id": "APP-001", "titre": "Gestion des contrats", "nature": "progiciel", "hebergement": "on_premise", "time": None, "effet": "modifie"}],
    "regles": [{"id": "REG-SAAS-02", "titre": "Réversibilité SaaS", "force": "obligatoire", "evaluation": "ecart"}],
    "non_conformites": [{"id": "NC-014", "titre": "Pas de clause", "gravite": "majeure", "statut": "ouverte"}],
    "adrs": [{"id": "ADR-034", "titre": "SaaS ou développement", "statut": "propose", "decideur": "DSI"}],
    "schemas": [{"niveau": "c1", "titre": "C1 · Portail", "disposition": DISPOSITION}],
}


def test_dossier_pptx_garde_photographie_sections_et_schema() -> None:
    r = client.post("/rendu/dossier", json=DOSSIER)
    assert r.status_code == 200 and r.headers["content-type"] == PPTX
    tout = "\n".join(textes(r.content))
    for attendu in [
        "Dossier d'architecture · INI-009", "Photographie du 2026-11-29 · version 2", "En instruction", "complétude 8/10", "brouillon à relire",
        "Synthèse", "• Gain de temps", "Contexte et enjeux", "ENJ-02", "G-03", "Réduit", "Haute", "Solution", "Gestion des contrats", "Modifiée", "On-premise",
        "C1 · Portail", "Règles et évaluation", "Écart", "Obligatoire", "NC-014", "Majeure", "Ouverte", "Écarts et risques",
        "420 000 EUR en build", "Productivité", "Décisions (ADR)", "ADR-034", "Proposé", "Recommandation", "Qualification", "Distribution",
    ]:
        assert attendu in tout, attendu
    prs = Presentation(BytesIO(r.content))
    assert any(f.name == "element-s" for s in prs.slides for f in s.shapes)  # le schéma est redessiné en formes natives


def test_dossier_pptx_pagine_les_listes_et_coupe_les_narrations_longues() -> None:
    corps = {**DOSSIER, "regles": [{"id": "REG-SAAS-02", "titre": f"Règle {i}", "force": "obligatoire", "evaluation": "conforme"} for i in range(25)], "narration": {**DOSSIER["narration"], "contexte": "\n".join(f"- ligne {i} " + "x" * 60 for i in range(40))}}
    prs = Presentation(BytesIO(client.post("/rendu/dossier", json=corps).content))
    titres = [s.shapes.title.text for s in prs.slides if s.shapes.title is not None]
    assert titres.count("Règles et évaluation") == 1 and titres.count("Règles et évaluation (suite)") == 2
    assert sum(t.startswith("Contexte et enjeux") for t in titres) >= 3
    tout = "\n".join(textes(client.post("/rendu/dossier", json=corps).content))
    assert "ligne 39" in tout  # rien n'est tronqué : on continue sur la diapositive suivante


def test_dossier_sans_fait_affiche_aucun() -> None:
    vide = {**DOSSIER, "narration_par_ia": False, "enjeux": [], "gaps": [], "applications": [], "regles": [], "non_conformites": [], "adrs": [], "schemas": [], "qualification": [], "valeur": {}}
    tout = "\n".join(textes(client.post("/rendu/dossier", json=vide).content))
    assert "Aucun" in tout and "non rédigée par l'assistant" in tout


def test_dossier_docx_titres_tableaux_et_schema_en_image() -> None:
    from docx import Document

    r = client.post("/rendu/dossier", json={**DOSSIER, "format": "docx"})
    assert r.status_code == 200 and r.headers["content-type"] == DOCX
    doc = Document(BytesIO(r.content))
    titres = [p.text for p in doc.paragraphs if p.style.name.startswith("Heading") or p.style.name == "Title"]
    assert titres[0] == "Dossier d'architecture · INI-009"
    assert {"Synthèse", "Contexte et enjeux", "Solution", "Règles et évaluation", "Écarts et risques", "Recommandation"} <= set(titres)
    corps = "\n".join(p.text for p in doc.paragraphs)
    assert "Photographie du 2026-11-29 · version 2" in corps and "Gain de temps" in corps
    cellules = [c.text for t in doc.tables for row in t.rows for c in row.cells]
    assert "REG-SAAS-02" in cellules and "Écart" in cellules and "ADR-034" in cellules
    assert len(doc.inline_shapes) == 1  # le schéma est inséré en PNG
    assert any(rel.reltype.endswith("/image") for rel in doc.part.rels.values())


def test_png_schema_valide() -> None:
    from PIL import Image

    from rendu.dessin_png import png_schema
    from rendu.modeles import Disposition

    png = png_schema(Disposition.model_validate({**DISPOSITION, "perimetre": {"x": 300, "y": 60, "l": 360, "h": 180}}), "fr")
    image = Image.open(BytesIO(png))
    assert image.format == "PNG" and image.size[0] > 800


def test_dossier_entrees_refusees() -> None:
    assert client.post("/rendu/dossier", json={**DOSSIER, "format": "pdf"}).status_code == 422
    assert client.post("/rendu/dossier", json={**DOSSIER, "inconnu": 1}).status_code == 422
    assert client.post("/rendu/dossier", json={**DOSSIER, "langue": "xx"}).status_code == 422
    assert client.post("/rendu/dossier", json={**DOSSIER, "photographie": {"date": "2026-11-29", "version": 100}}).status_code == 422
    assert client.post("/rendu/dossier", json={**DOSSIER, "narration": {**DOSSIER["narration"], "synthese": "x" * 6001}}).status_code == 422
    assert client.post("/rendu/dossier", json={**DOSSIER, "initiative": {**DOSSIER["initiative"], "id": "n'importe"}}).status_code == 422
    assert client.post("/rendu/dossier", json={**DOSSIER, "regles": [DOSSIER["regles"][0]] * 101}).status_code == 422


PORTE = {
    "porte": "b",
    "libelle": "Lancement",
    "etat": "prevue",
    "issue": None,
    "prevue": "2027-06-10",
    "instance": "comite_dsi",
    "initiative": {"id": "INI-009", "titre": "Portail distributeur", "validation": "avant_projet", "complexite": "complexe"},
    "photographie": {"date": "2026-12-01", "version": 1},
    "narration_par_ia": True,
    "narration": {
        "synthese": "Le portail est cadré ; la porte B approche.",
        "attendus": "- Cadrage fourni\n- HLD partiel",
        "risques": "Pas d'avis de la design authority.",
        "recommandation": "Demander l'avis avant la séance.",
    },
    "score": {"fournis": 4, "total": 7, "pourcent": 57},
    "attendus": [
        {"code": "cadrage", "statut": "fourni", "note": "Note v1.2"},
        {"code": "hld", "statut": "partiel", "note": "v0.6"},
        {"code": "inconnu_futur", "statut": "non_demarre"},
    ],
    "alertes": [{"code": "porte_b_sans_avis", "niveau": "rouge"}],
    "avis": {"requis": True},
}


def test_dossier_porte_contient_les_faits_les_attendus_les_alertes_et_la_mention_brouillon() -> None:
    r = client.post("/rendu/dossier-porte", json=PORTE)
    assert r.status_code == 200
    assert r.headers["content-type"] == PPTX
    tout = "\n".join(textes(r.content))
    for attendu in ("Dossier de porte · INI-009", "Portail distributeur", "Porte B · Lancement", "Comité DSI", "57 %", "Cadrage détaillé", "HLD complet", "Partiel", "Note v1.2"):
        assert attendu in tout
    assert "Porte B sans avis de la design authority" in tout
    assert "Non rendu" in tout
    assert "Brouillon rédigé par l'assistant" in tout
    assert "inconnu_futur" in tout


def test_dossier_porte_sans_assistant_le_dit() -> None:
    r = client.post("/rendu/dossier-porte", json={**PORTE, "narration_par_ia": False, "avis": {"requis": True, "decision": "DEC-017", "avis": "favorable"}, "alertes": []})
    tout = "\n".join(textes(r.content))
    assert "assistant indisponible" in tout
    assert "Favorable" in tout and "DEC-017" in tout


def test_dossier_porte_refuse_une_entree_inconnue_une_porte_inconnue_une_langue_inconnue() -> None:
    assert client.post("/rendu/dossier-porte", json={**PORTE, "inconnu": 1}).status_code == 422
    assert client.post("/rendu/dossier-porte", json={**PORTE, "porte": "c"}).status_code == 422
    assert client.post("/rendu/dossier-porte", json={**PORTE, "langue": "xx"}).status_code == 422
    assert client.post("/rendu/dossier-porte", json={**PORTE, "alertes": [{"code": "x", "niveau": "jaune"}]}).status_code == 422


NOTE = {
    "a": {"id": "INI-001", "titre": "Portail distributeur", "statut": "en_instruction", "portefeuille": "digital"},
    "b": {"id": "INI-002", "titre": "Nouvel ERP", "statut": "en_instruction", "portefeuille": "finance"},
    "photographie": {"date": "2026-12-02", "version": 1},
    "score": 9,
    "seuil": 4,
    "etat": "qualifiee",
    "qualification": "conflit",
    "signaux": [{"code": "meme_application", "poids": 4, "elements": ["APP-001"]}, {"code": "decommission_croisee", "poids": 5, "elements": ["APP-001"]}],
    "dependances": [{"source": "INI-002", "cible": "INI-001", "nature": "fin_debut", "criticite": "bloquante", "etat": "non_tenue"}],
    "decision": {"id": "DEC-020", "statut": "brouillon"},
    "options": [{"code": "decaler", "initiative": "INI-001"}, {"code": "deroger"}],
}


def test_note_arbitrage_contient_les_deux_initiatives_le_score_les_signaux_et_les_options() -> None:
    r = client.post("/rendu/note-arbitrage", json=NOTE)
    assert r.status_code == 200
    assert r.headers["content-type"] == PPTX
    tout = "\n".join(textes(r.content))
    for attendu in ("Note d'arbitrage · INI-001 / INI-002", "Portail distributeur", "Nouvel ERP", "Score : 9", "Conflit", "DEC-020", "Même application", "Décommissionnement croisé", "APP-001", "Décaler", "Déroger"):
        assert attendu in tout
    assert "Faits calculés par le code" in tout


def test_note_arbitrage_sans_signal_ni_dependance_dit_aucun() -> None:
    r = client.post("/rendu/note-arbitrage", json={**NOTE, "signaux": [], "dependances": [], "options": [], "decision": None, "etat": None, "qualification": None})
    assert r.status_code == 200
    assert "Aucun" in "\n".join(textes(r.content))


def test_note_arbitrage_refuse_une_entree_inconnue_un_score_negatif_une_langue_inconnue() -> None:
    assert client.post("/rendu/note-arbitrage", json={**NOTE, "inconnu": 1}).status_code == 422
    assert client.post("/rendu/note-arbitrage", json={**NOTE, "score": -1}).status_code == 422
    assert client.post("/rendu/note-arbitrage", json={**NOTE, "langue": "xx"}).status_code == 422


# --- Roadmap (L4-E09-F04) ---------------------------------------------------------------------------------------------------------

TRIMESTRES = ["2027-T1", "2027-T2", "2027-T3", "2027-T4", "2028-T1", "2028-T2", "2028-T3", "2028-T4"]


def barre(ini: str, titre: str, debut: str, duree: int, ligne: int = 0, **extra: object) -> dict[str, object]:
    return {"initiative": ini, "titre": titre, "origine": "metier", "rang_origine": 1, "maturite": "indicative", "debut": debut, "duree": duree, "ligne": ligne, "ligne_metro": -1, **extra}


ROADMAP = {
    "photographie": {"date": "2026-12-01"},
    "etat": "simulee",
    "composition": [
        {"code": "digital", "libelle": "Digital", "source": "scenario", "scenario": "scénario B", "statut": "brouillon"},
        {"code": "finance", "libelle": "Finance", "source": "scenario", "scenario": "référence", "statut": "elu"},
        {"code": "data", "libelle": "Data", "source": "souhaite"},
    ],
    "fenetre": {"annee": 2027, "trimestres": TRIMESTRES},
    "filtres": {},
    "origines": ["metier", "architecture", "technique", "modernisation", "reglementaire"],
    "vues": ["simplifiee", "dependances"],
    "bandes": [
        {
            "code": "digital", "libelle": "Digital", "source": "scenario", "scenario": "scénario B", "statut": "brouillon", "lignes": 2, "lignes_metro": 2,
            "barres": [
                barre("INI-012", "Référentiel client", "2027-T1", 4, 0, rang_origine=4, adherences=1, en_relation=True, ligne_metro=0,
                      losanges=[{"porte": "a", "etat": "franchie", "mois": 2.5}, {"porte": "b", "etat": "prevue", "mois": 8.0}]),
                barre("INI-009", "Portail distributeur", "2027-T3", 3, 1, non_tenu="rouge", en_relation=True, ligne_metro=1),
            ],
        },
        {
            "code": "finance", "libelle": "Finance", "source": "scenario", "scenario": "référence", "statut": "elu", "lignes": 1, "lignes_metro": 1,
            "barres": [barre("INI-041", "Migration ERP finance", "2027-T2", 5, 0, rang_origine=4, en_relation=True, ligne_metro=0)],
        },
        {
            "code": "data", "libelle": "Data", "source": "souhaite", "lignes": 1, "lignes_metro": 1,
            "barres": [barre("INI-019", "Data commerciale", "2027-T4", 1, 0, pointille=True, non_tenu="rouge", en_relation=True, ligne_metro=0)],
        },
    ],
    "correspondances": [
        {"fournit": "INI-041", "fournit_titre": "Migration ERP", "fournit_portefeuille": "finance", "attend": "INI-009", "attend_titre": "Portail", "attend_portefeuille": "digital",
         "nature": "fin_debut", "criticite": "bloquante", "etat": "non_tenue", "ecart_mois": 12, "date_tenable": "2028-T3", "fin_fournit": "2028-T2", "debut_attend": "2027-T3"},
        {"fournit": "INI-012", "fournit_titre": "Référentiel client", "fournit_portefeuille": "digital", "attend": "INI-019", "attend_titre": "Data commerciale", "attend_portefeuille": "data",
         "nature": "livrable", "criticite": "souhaitable", "etat": "tenue", "marge_mois": 3, "fin_fournit": "2027-T4", "debut_attend": "2028-T1"},
    ],
    "flux": [
        {"fournit": "finance", "attend": "digital", "n": 1, "non_tenues": 1, "tenues": 0},
        {"fournit": "digital", "attend": "data", "n": 1, "non_tenues": 0, "tenues": 1},
    ],
    "insights_simplifiee": {
        "bandeau": [
            {"code": "roadmap_initiatives", "ton": "neutre", "params": {"n": 4, "portefeuilles": 3}},
            {"code": "roadmap_non_tenues", "ton": "alerte", "params": {"n": 1}},
            {"code": "roadmap_non_arbitres", "ton": "info", "params": {"portefeuilles": ["Data"]}},
        ],
        "lecture": [{"code": "roadmap_attend", "ton": "alerte", "params": {"attend": "INI-009", "attendTitre": "Portail", "attendPortefeuille": "Digital", "fournit": "INI-041", "fournitTitre": "Migration ERP", "fournitPortefeuille": "Finance", "fin": "2028-T2"}}],
    },
    "insights_dependances": {
        "bandeau": [{"code": "correspondances", "ton": "neutre", "params": {"n": 2}}, {"code": "correspondances_non_tenues", "ton": "alerte", "params": {"n": 1, "mois": 12}}],
        "lecture": [{"code": "flux_centre", "ton": "neutre", "params": {"portefeuille": "Digital", "attend": ["Finance"], "attendu": ["Data"]}}],
    },
}


def formes(contenu: bytes) -> list[tuple[int, str]]:
    prs = Presentation(BytesIO(contenu))
    return [(i, f.name) for i, slide in enumerate(prs.slides) for f in slide.shapes]


def test_roadmap_une_diapositive_paysage_par_vue_avec_etat_legende_et_composition() -> None:
    r = client.post("/rendu/roadmap", json=ROADMAP)
    assert r.status_code == 200
    assert r.headers["content-type"] == PPTX
    prs = Presentation(BytesIO(r.content))
    assert len(prs.slides) == 2
    assert prs.slide_width > prs.slide_height
    for i in (0, 1):
        tout = "\n".join(f.text_frame.text for f in prs.slides[i].shapes if f.has_text_frame)
        assert "Roadmap simulée" in tout
        assert "Digital : scénario B (Brouillon)" in tout and "Finance : référence (Élu)" in tout and "Data : dates souhaitées" in tout
        assert "Export du 2026-12-01" in tout
    premiere = "\n".join(textes(r.content))
    assert "vue simplifiée" in premiere and "vue dépendances" in premiere


def test_roadmap_simplifiee_barres_pointille_badges_et_losanges() -> None:
    r = client.post("/rendu/roadmap", json={**ROADMAP, "vues": ["simplifiee"]})
    assert r.status_code == 200
    prs = Presentation(BytesIO(r.content))
    assert len(prs.slides) == 1
    noms = {f.name: f for f in prs.slides[0].shapes}
    assert {"barre-INI-012", "barre-INI-009", "barre-INI-041", "barre-INI-019", "losange-INI-012-a", "losange-INI-012-b", "bande-digital", "etat-roadmap"} <= set(noms)
    assert "⛓" in noms["barre-INI-009"].text_frame.text and "⚠" in noms["barre-INI-012"].text_frame.text
    assert noms["barre-INI-019"].line.dash_style is not None
    assert noms["barre-INI-009"].line.dash_style is None
    tout = "\n".join(textes(r.content))
    for attendu in ("4 initiatives sur 3 portefeuilles", "1 dépendance entre portefeuilles non tenue", "Data non arbitré : dates souhaitées affichées",
                    "INI-009 Portail (Digital) attend INI-041 Migration ERP (Finance), prévue jusqu'au T2 2028", "Lecture de la roadmap", "Pointillé : dates souhaitées"):
        assert attendu in tout
    assert "Digital" in tout and "Métier" in tout


def test_roadmap_dependances_troncons_correspondances_ruban_fantome_et_matrice() -> None:
    r = client.post("/rendu/roadmap", json={**ROADMAP, "vues": ["dependances"]})
    assert r.status_code == 200
    prs = Presentation(BytesIO(r.content))
    assert len(prs.slides) == 1
    noms = [f.name for f in prs.slides[0].shapes]
    for attendu in ("troncon-INI-009", "station-INI-009", "depart-INI-012", "correspondance-INI-041-INI-009", "ruban-INI-041-INI-009", "fantome-INI-041-INI-009", "marge-INI-012-INI-019"):
        assert attendu in noms
    tout = "\n".join(textes(r.content))
    for attendu in ("−12 mois", "tenable : T3 2028", "marge +3 mois", "Correspondances", "Fin → début · Bloquante", "Livrable · Souhaitable", "Flux entre portefeuilles", "1 ✕", "1 ✓",
                    "2 correspondances entre portefeuilles", "1 non tenue · cumul 12 mois d'écart", "Digital est au centre"):
        assert attendu in tout


def test_roadmap_sans_barre_ni_correspondance_ne_plante_pas() -> None:
    vide = {**ROADMAP, "bandes": [], "correspondances": [], "flux": [], "composition": [], "insights_simplifiee": {}, "insights_dependances": {}}
    r = client.post("/rendu/roadmap", json=vide)
    assert r.status_code == 200
    tout = "\n".join(textes(r.content))
    assert "Aucune initiative placée" in tout and "Aucune correspondance entre portefeuilles" in tout


def test_roadmap_beaucoup_de_correspondances_sont_coupees_avec_un_decompte() -> None:
    beaucoup = [{**ROADMAP["correspondances"][0], "attend": f"INI-{100 + i}"} for i in range(12)]  # type: ignore[index]
    tout = "\n".join(textes(client.post("/rendu/roadmap", json={**ROADMAP, "vues": ["dependances"], "correspondances": beaucoup}).content))
    assert "… et 5 autres" in tout


def test_roadmap_un_code_inconnu_est_affiche_tel_quel_et_le_filtre_est_dit() -> None:
    demande = {**ROADMAP, "filtres": {"origine": "inconnue", "maturite": "macro"}, "insights_simplifiee": {"bandeau": [{"code": "code_nouveau", "ton": "neutre", "params": {}}], "lecture": []}}
    tout = "\n".join(textes(client.post("/rendu/roadmap", json=demande).content))
    assert "Origine : inconnue" in tout and "Maturité du chiffrage : macro" in tout and "code_nouveau" in tout


def test_roadmap_insight_des_p1_est_compose_depuis_les_libelles() -> None:
    demande = {**ROADMAP, "insights_simplifiee": {"bandeau": [{"code": "roadmap_p1", "ton": "neutre", "params": {"n": 9, "m": 5, "trimestre": "2027-T1"}}], "lecture": []}}
    tout = "\n".join(textes(client.post("/rendu/roadmap", json=demande).content))
    assert "9 P1 dont 5 démarrent au" in tout


def test_roadmap_texte_hostile_ne_casse_pas_le_fichier() -> None:
    demande = {**ROADMAP, "bandes": [{**ROADMAP["bandes"][0], "libelle": "Digi\x00tal"}]}  # type: ignore[index]
    assert client.post("/rendu/roadmap", json=demande).status_code == 200


def test_roadmap_refuse_une_entree_inconnue_une_vue_inconnue_une_langue_inconnue_un_etat_inconnu() -> None:
    assert client.post("/rendu/roadmap", json={**ROADMAP, "inconnu": 1}).status_code == 422
    assert client.post("/rendu/roadmap", json={**ROADMAP, "vues": ["autre"]}).status_code == 422
    assert client.post("/rendu/roadmap", json={**ROADMAP, "vues": ["capacitaire"]}).status_code == 422  # la vue exige ses faits
    assert client.post("/rendu/roadmap", json={**ROADMAP, "capacite": CAPACITE}).status_code == 422  # des faits sans la vue : aucune trace
    assert client.post("/rendu/roadmap", json={**ROADMAP, "vues": []}).status_code == 422
    assert client.post("/rendu/roadmap", json={**ROADMAP, "langue": "xx"}).status_code == 422
    assert client.post("/rendu/roadmap", json={**ROADMAP, "etat": "autre"}).status_code == 422
    assert client.post("/rendu/roadmap", json={**ROADMAP, "fenetre": {"annee": 2027, "trimestres": []}}).status_code == 422
    assert client.post("/rendu/roadmap", json={**ROADMAP, "bandes": [{**ROADMAP["bandes"][0], "barres": [barre("INI-1", "x", "2027-T9", 1)]}]}).status_code == 422  # type: ignore[index]


def test_roadmap_source_initiatives_est_libellee_dates_des_initiatives() -> None:
    composition = [{"code": "data", "libelle": "Data", "source": "initiatives"}]
    r = client.post("/rendu/roadmap", json={**ROADMAP, "etat": "officielle", "composition": composition})
    assert r.status_code == 200
    assert "Data : dates des initiatives" in "\n".join(textes(r.content))


def capa_trimestres(besoins: list[float], nominal: float = 5.0, etendue: float = 7.0) -> list[dict[str, object]]:
    return [{"trimestre": q, "besoin": b, "nominal": nominal, "etendue": etendue, "excedent": max(0.0, b - etendue)} for q, b in zip(TRIMESTRES, besoins, strict=True)]


CAPACITE = {
    "parametres": {"dev_nominal": 3, "dev_max": 5, "engagement_min_mois": 12},
    "resume": {"squads": 4, "squads_an": 7.5, "cout_total": 5760000},
    "bandes": [
        {
            "code": "digital", "libelle": "Digital", "source": "scenario", "scenario": "scénario B", "statut": "brouillon", "enveloppe": 1, "verdict": "ne_rentre_pas",
            "trimestres": capa_trimestres([3, 4, 6, 9, 5, 5, 2, 1]),
            "squads": [{"code": "D3", "debut": "2027-07", "fin": "2028-06", "fin_effective": "2028-06", "etat": "proposee"}],
            "nouvelles": [{"debut": "2027-T4", "nombre": 1}],
            "insights": [
                {"code": "capa_ne_rentre_pas", "ton": "alerte", "params": {"portefeuille": "Digital", "trimestres": ["2027-T4"], "pic": 9}},
                {"code": "capa_ajouter_squad", "ton": "info", "params": {"portefeuille": "Digital", "nombre": 1, "debut": "2027-T4"}},
            ],
        },
        {
            "code": "data", "libelle": "Data", "source": "souhaite", "enveloppe": None, "verdict": "nominal", "trimestres": capa_trimestres([2, 2, 2, 2, 2, 2, 2, 2]), "squads": [], "nouvelles": [],
            "insights": [{"code": "capa_non_arbitre", "ton": "info", "params": {"portefeuille": "Data"}}, {"code": "capa_enveloppe_manquante", "ton": "alerte", "params": {"portefeuille": "Data"}}],
        },
    ],
    "transverse": {
        "equipes": [{"code": "archi", "libelle": "Architecture", "trimestres": [{"trimestre": q, "occupation": o, "niveau": n} for q, o, n in zip(TRIMESTRES, [0.5, 0.9, 1.4, 0.2, None, 0.0, 0.1, 0.1], ["vert", "orange", "rouge", "vert", "vert", "vert", "vert", "vert"], strict=True)]}],
        "insights": [{"equipe": "archi", "trimestre": "2027-T3", "pourcentage": 140, "niveau": "rouge", "demarrent": 4}],
    },
}


def test_roadmap_capacitaire_une_diapositive_avec_courbe_squads_lecture_et_transverse() -> None:
    r = client.post("/rendu/roadmap", json={**ROADMAP, "vues": ["capacitaire"], "capacite": CAPACITE})
    assert r.status_code == 200
    prs = Presentation(BytesIO(r.content))
    assert len(prs.slides) == 1
    noms = {f.name: f for f in prs.slides[0].shapes}
    # Une bande par portefeuille, les segments de chaque trimestre et le plafond sont des formes natives nommées
    assert {"capa-bande-digital", "capa-bande-data", "capa-digital-2027-T4-hors-capacite", "capa-digital-2027-T4-extension", "capa-digital-2027-T1-inoccupe", "capa-digital-2027-T1-plafond", "etat-roadmap"} <= set(noms)
    assert "capa-data-2027-T1-hors-capacite" not in noms
    tout = "\n".join(textes(r.content))
    for attendu in (
        "vue capacitaire", "Roadmap simulée", "Règles de dimensionnement : squad nominale 3 dev · extension jusqu'à 5 dev", "engagement minimum 12 mois",
        "4 squads · 7,5 squads-an sur 2 ans · coût projeté 5 760 000 €", "Enveloppe 1 squad(s)", "Enveloppe non renseignée", "Ne rentre pas",
        "Digital : ne rentre pas (T4 2027), pic de 9 personnes", "Digital : ajouter 1 squad(s) pour un an dès T4 2027", "Data non arbitré : besoin estimé sur les dates souhaitées",
        "D3 proposée 2027-07 → 2028-06", "1 squad(s) proposée(s) dès T4 2027", "Lecture du capacitaire", "Ressources transverses", "140 %",
    ):
        assert attendu in tout, attendu
    assert "capacite" not in tout.lower().replace("capacité", "")


def test_roadmap_capacitaire_source_initiatives_est_libellee_dates_des_initiatives() -> None:
    bande = {**CAPACITE["bandes"][1], "source": "initiatives", "insights": []}  # type: ignore[index]
    r = client.post("/rendu/roadmap", json={**ROADMAP, "vues": ["capacitaire"], "capacite": {**CAPACITE, "bandes": [bande]}})
    assert r.status_code == 200
    assert "dates des initiatives" in "\n".join(textes(r.content))


def test_roadmap_capacitaire_s_ajoute_aux_autres_vues_dans_l_ordre_et_sans_equipe_transverse() -> None:
    sans = {**CAPACITE, "transverse": {"equipes": [], "insights": []}, "bandes": []}
    r = client.post("/rendu/roadmap", json={**ROADMAP, "vues": ["simplifiee", "dependances", "capacitaire"], "capacite": sans})
    assert r.status_code == 200
    prs = Presentation(BytesIO(r.content))
    assert len(prs.slides) == 3
    dernier = "\n".join(f.text_frame.text for f in prs.slides[2].shapes if f.has_text_frame)
    assert "Aucun portefeuille à afficher." in dernier and "Aucune équipe transverse paramétrée." in dernier


def test_roadmap_sans_vue_capacitaire_aucune_diapositive_ni_texte_de_capacite() -> None:
    r = client.post("/rendu/roadmap", json=ROADMAP)
    assert len(Presentation(BytesIO(r.content)).slides) == 2
    tout = "\n".join(textes(r.content)).lower()
    assert "squad" not in tout and "capacitaire" not in tout and "ressources transverses" not in tout


def test_roadmap_capacitaire_refuse_les_faits_hors_bornes() -> None:
    mauvais = {**CAPACITE, "bandes": [{**CAPACITE["bandes"][0], "verdict": "autre"}]}  # type: ignore[index]
    assert client.post("/rendu/roadmap", json={**ROADMAP, "vues": ["capacitaire"], "capacite": mauvais}).status_code == 422
    inconnu = {**CAPACITE, "extra": 1}
    assert client.post("/rendu/roadmap", json={**ROADMAP, "vues": ["capacitaire"], "capacite": inconnu}).status_code == 422
    squad = {**CAPACITE, "bandes": [{**CAPACITE["bandes"][0], "squads": [{"code": "../x", "debut": "2027-07", "fin": "2028-06", "fin_effective": "2028-06", "etat": "proposee"}]}]}  # type: ignore[index]
    assert client.post("/rendu/roadmap", json={**ROADMAP, "vues": ["capacitaire"], "capacite": squad}).status_code == 422
