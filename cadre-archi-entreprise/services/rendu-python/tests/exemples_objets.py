"""Exemples fictifs (ceux des propositions de mise en page) : servent aux tests et au rendu PNG de comparaison."""

EXEMPLES: dict[str, dict] = {
    "portefeuille": {
        "type": "portefeuille",
        "lignes": [
            {"nom": "Parcours clients", "lecture": {"texte": "Partiel", "ton": "bleu"}, "initiatives": 5, "capacite_k": 420, "cout_k": 310, "ecart_k": 110},
            {"nom": "Cœur de métier", "lecture": {"texte": "Couvert", "ton": "vert"}, "initiatives": 8, "capacite_k": 900, "cout_k": 965, "ecart_k": -65},
            {"nom": "Données & pilotage", "lecture": {"texte": "Partiel", "ton": "bleu"}, "initiatives": 3, "capacite_k": 250},
            {"nom": "Technique & sécurité", "lecture": {"texte": "À risque", "ton": "orange"}, "initiatives": 6, "capacite_k": 600, "cout_k": 540, "ecart_k": 60},
            {"nom": "Fonctions support", "lecture": {"texte": "Absent", "ton": "gris"}, "initiatives": 1, "capacite_k": 80},
        ],
    },
    "budget": {
        "type": "budget",
        "enveloppe_globale_k": 2200,
        "pied": "Exercice 2027 · campagne ouverte · enveloppe globale 2 200 k€ · réserve 5 %.",
        "lignes": [
            {"nom": "Parcours clients", "enveloppe_k": 420, "arbitre_k": 380, "consomme_k": 210, "voyant": {"texte": "Dans l'enveloppe", "ton": "vert"}},
            {"nom": "Cœur de métier", "enveloppe_k": 900, "arbitre_k": 960, "consomme_k": 430, "voyant": {"texte": "Dépassement", "ton": "rouge"}},
            {"nom": "Données & pilotage", "enveloppe_k": 250, "arbitre_k": 230, "consomme_k": 60, "voyant": {"texte": "Dans l'enveloppe", "ton": "vert"}},
            {"nom": "Technique & sécurité", "enveloppe_k": 600, "arbitre_k": 590, "consomme_k": 300, "voyant": {"texte": "Proche du plafond", "ton": "orange"}},
        ],
    },
    "gap": {
        "type": "gap",
        "lignes": [
            {"fondation": "Omnicanale", "domaine": "Parcours clients", "gap": "Pas d'actes autonomes en self-care", "orientation": {"texte": "À faire évoluer", "ton": "bleu"}},
            {"fondation": "Omnicanale", "domaine": "Vue client", "gap": "Pas de vue transverse du client", "orientation": {"texte": "À construire", "ton": "orange"}, "echeance": "T4 2027"},
            {"fondation": "Cœur métier", "domaine": "Contrats", "gap": "Savoir non documenté, pas d'événements", "orientation": {"texte": "À faire évoluer", "ton": "bleu"}},
            {"fondation": "Cœur métier", "domaine": "Sinistres", "gap": "Dépendance à une seule personne", "orientation": {"texte": "À construire", "ton": "orange"}, "echeance": "T4 2027"},
            {"fondation": "Données", "domaine": "Référentiels", "gap": "Pas d'identifiant client unique", "orientation": {"texte": "À construire", "ton": "orange"}, "echeance": "T4 2027"},
            {"fondation": "Données", "domaine": "Pilotage", "gap": "Infocentres sans gouvernance", "orientation": {"texte": "À faire évoluer", "ton": "bleu"}},
            {"fondation": "Technique", "domaine": "API", "gap": "API au cas par cas, pas de catalogue", "orientation": {"texte": "À construire", "ton": "orange"}, "echeance": "T4 2027"},
            {"fondation": "Technique", "domaine": "Identité et accès", "gap": "Pas d'identité client commune", "orientation": {"texte": "À construire", "ton": "orange"}, "echeance": "T4 2027"},
        ],
    },
    "application": {
        "type": "application",
        "lignes": [
            {"nom": "App Alpha", "domaine_role": "Parcours · front", "criticite": "Critique", "cycle_de_vie": "En service", "position_time": {"texte": "Investir", "ton": "vert"}, "note": 2.9},
            {"nom": "App Borée", "domaine_role": "Cœur · gestion", "criticite": "Critique", "cycle_de_vie": "En service", "position_time": {"texte": "Migrer", "ton": "orange"}, "note": 2.6},
            {"nom": "App Cirrus", "domaine_role": "Paiement", "criticite": "Critique", "cycle_de_vie": "En service", "position_time": {"texte": "Tolérer", "ton": "bleu"}, "note": 3.2},
            {"nom": "App Delta", "domaine_role": "Support · RH", "criticite": "Moyenne", "cycle_de_vie": "En décommissionnement", "position_time": {"texte": "Éliminer", "ton": "rouge"}, "note": 2.1},
            {"nom": "App Éclat", "domaine_role": "Données", "criticite": "Forte", "cycle_de_vie": "En construction", "position_time": {"texte": "Investir", "ton": "vert"}, "note": 3.0},
            {"nom": "App Fjord", "domaine_role": "Courrier", "criticite": "Moyenne", "cycle_de_vie": "En service", "position_time": {"texte": "À arbitrer", "ton": "gris"}},
        ],
    },
    "regles_ecart": {
        "type": "regles_ecart",
        "lignes": [
            {"regle": "REG-014 · Identité propagée", "objet": "INI-007", "nature": "Écart", "decision": "ADR-002", "echeance": "T4 2027", "etat": {"texte": "Ouvert", "ton": "orange"}},
            {"regle": "REG-022 · Pas de batch de nuit", "objet": "App Borée", "nature": "Écart toléré", "decision": "ADR-005", "echeance": "T2 2028", "etat": {"texte": "Toléré", "ton": "bleu"}},
            {"regle": "REG-031 · Chiffrement au repos", "objet": "App Fjord", "nature": "À confirmer", "etat": {"texte": "À instruire", "ton": "gris"}},
            {"regle": "REG-009 · Journal d'audit", "objet": "App Delta", "nature": "Écart", "decision": "ADR-006", "echeance": "T1 2027", "etat": {"texte": "Échu", "ton": "rouge"}},
        ],
    },
    "instance": {
        "type": "instance",
        "instance": "Comité d'architecture",
        "date": "12 janvier",
        "duree_min": 90,
        "membres": 6,
        "sujets": [
            {"sujet": "ADR-001 · Lancer la phase 1", "type": "Décision", "duree_min": 25, "porteur": "A. Martin", "etat": {"texte": "À décider", "ton": "orange"}},
            {"sujet": "ADR-002 · Principes d'architecture", "type": "Décision", "duree_min": 20, "porteur": "B. Durand", "etat": {"texte": "À décider", "ton": "orange"}},
            {"sujet": "INI-004 · Point d'avancement", "type": "Information", "duree_min": 15, "porteur": "C. Lopez", "etat": {"texte": "Information", "ton": "gris"}},
            {"sujet": "ADR-003 · Limiter les renforts", "type": "Décision", "duree_min": 20, "porteur": "A. Martin", "etat": {"texte": "Reportée", "ton": "gris"}},
        ],
        "issues": [{"texte": "accepté", "ton": "vert"}, {"texte": "refusé", "ton": "rouge"}, {"texte": "reporté", "ton": "gris"}],
        "livrables": ["Pack de revue (pptx)", "Une slide par décision", "Compte rendu"],
    },
    "equipe": {
        "type": "equipe",
        "aire": {
            "titre": "Capacité par trimestre",
            "periodes": ["T1", "T2", "T3", "T4", "T1", "T2", "T3", "T4"],
            "series": [
                {"nom": "internes", "ton": "noir", "valeurs": [60, 61, 62, 62, 62, 62, 62, 62]},
                {"nom": "externes", "ton": "orange", "valeurs": [0, 5, 14, 16, 14, 10, 6, 3]},
                {"nom": "forfaits", "ton": "turquoise", "valeurs": [0, 3, 16, 22, 18, 10, 4, 0]},
            ],
        },
        "equipes": [
            {"nom": "Équipe Socle", "portefeuille": "Technique", "internes": 4, "externes": 1, "cout_annuel_k": 1200},
            {"nom": "Équipe Parcours", "portefeuille": "Parcours", "internes": 3, "externes": 2, "cout_annuel_k": 1050},
            {"nom": "Équipe Données", "portefeuille": "Données", "internes": 2, "externes": 2, "cout_annuel_k": 800},
            {"nom": "Équipe Cœur", "portefeuille": "Cœur", "internes": 5, "externes": 3, "cout_annuel_k": 1900},
        ],
    },
    "scenario": {
        "type": "scenario",
        "criteres": ["Valeur à 1 an", "Risque", "Coût", "Dette créée"],
        "scenarios": [
            {"nom": "A · Le fond d'abord", "criteres": [{"texte": "Faible", "ton": "vert"}, {"texte": "Élevé", "ton": "rouge"}, {"texte": "Élevé", "ton": "rouge"}, {"texte": "Faible", "ton": "vert"}]},
            {"nom": "B · Le hall d'abord", "criteres": [{"texte": "Forte", "ton": "vert"}, {"texte": "Moyen", "ton": "orange"}, {"texte": "Faible", "ton": "vert"}, {"texte": "Moyenne", "ton": "orange"}]},
            {"nom": "C · Un produit du marché", "criteres": [{"texte": "Moyenne", "ton": "orange"}, {"texte": "Moyen", "ton": "orange"}, {"texte": "Élevé", "ton": "rouge"}, {"texte": "Faible", "ton": "vert"}]},
            {"nom": "D · Le minimum vital", "criteres": [{"texte": "Aucune", "ton": "rouge"}, {"texte": "Faible", "ton": "vert"}, {"texte": "Faible", "ton": "vert"}, {"texte": "Croissante", "ton": "rouge"}]},
            {"nom": "E · Plan proposé", "criteres": [{"texte": "Forte", "ton": "vert"}, {"texte": "Maîtrisé", "ton": "vert"}, {"texte": "Moyen", "ton": "orange"}, {"texte": "Faible", "ton": "vert"}]},
        ],
        "courbes": {
            "titre": "Poids du SI à porter (indicatif)",
            "periodes": ["Auj.", "An 1", "An 2", "An 3", "An 4", "An 5"],
            "series": [
                {"nom": "cohabitation", "ton": "bleu", "valeurs": [10, 70, 60, 40, 25, 20]},
                {"nom": "substitution", "ton": "gris", "valeurs": [10, 30, 45, 55, 60, 62]},
            ],
        },
    },
    "cout_equipe": {
        "type": "cout_equipe",
        "lignes": [
            {"portefeuille": "Parcours clients", "capacite_k": 105, "cout_k": 75},
            {"portefeuille": "Cœur de métier", "capacite_k": 225, "cout_k": 241},
            {"portefeuille": "Technique & sécurité", "capacite_k": 150, "cout_k": 135},
            {"portefeuille": "Données & pilotage", "capacite_k": 62},
        ],
        "lecture": ["Trait noir : capacité fixée par le Budget (enveloppe ÷ 4).", "Barre : coût des équipes actives du trimestre.", "Vert : de la marge. Rouge : dépassement.", "Gris : coût non saisi, donc non calculé."],
    },
}
