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
    "enjeux": {
        "type": "enjeux",
        "strategiques": [
            {"titre": "Réduire les coûts d'exploitation", "enjeux": [
                {"titre": "Moderniser le cœur", "resultats": [
                    {"libelle": "Part d'applis avec étiquette", "valeur": "62 / 80 %", "ratio": 0.78, "ton": "vert", "mode": "calcule"},
                    {"libelle": "Applis sur techno hors support", "valeur": "9 / 3", "ratio": 0.2, "ton": "rouge", "mode": "calcule"}]},
                {"titre": "Simplifier la chaîne", "resultats": [{"libelle": "Étapes supprimées", "valeur": "4 / 6", "ratio": 0.66, "ton": "orange", "mode": "saisi"}]}]},
            {"titre": "Améliorer l'expérience client", "enjeux": [
                {"titre": "Parcours en ligne", "resultats": [
                    {"libelle": "Actes réalisables en self-care", "valeur": "8 / 12", "ratio": 0.66, "ton": "bleu", "mode": "saisi"},
                    {"libelle": "Mise en production du nouveau portail", "valeur": "T3", "ratio": 0.4, "ton": "bleu", "mode": "jalon"}]},
                {"titre": "Vue client unique", "resultats": [{"libelle": "Référentiel conforme à la règle", "valeur": "35 / 90 %", "ratio": 0.38, "ton": "orange", "mode": "calcule"}]}]},
            {"titre": "Sécuriser le SI", "enjeux": [
                {"titre": "Identités et accès", "resultats": [{"libelle": "Applications en authentification forte", "valeur": "14 / 20", "ratio": 0.7, "ton": "vert", "mode": "calcule"}]},
                {"titre": "Continuité", "resultats": [{"libelle": "Plans de reprise testés", "valeur": "2 / 6", "ratio": 0.33, "ton": "rouge", "mode": "saisi"}]}]},
        ],
    },
    "capacites": {
        "type": "capacites",
        "zones": [
            {"nom": "Relation client", "capacites": [{"nom": "Gérer les contacts", "maturite": 3}, {"nom": "Souscrire en ligne", "maturite": 2}, {"nom": "Gérer les réclamations", "maturite": 1}, {"nom": "Self-care", "maturite": 2}]},
            {"nom": "Cœur de métier", "capacites": [{"nom": "Tarifer", "maturite": 4}, {"nom": "Gérer les contrats", "maturite": 3}, {"nom": "Gérer les sinistres", "maturite": 2}, {"nom": "Gérer les paiements", "maturite": 3}, {"nom": "Calculer les provisions", "maturite": 1}]},
            {"nom": "Pilotage", "capacites": [{"nom": "Suivi budgétaire", "maturite": 2}, {"nom": "Tableaux de bord", "maturite": 3}, {"nom": "Gestion des risques", "maturite": 1}]},
            {"nom": "Données", "capacites": [{"nom": "Référentiel client", "maturite": 1}, {"nom": "Entrepôt", "maturite": 3}, {"nom": "Qualité", "maturite": 2}]},
            {"nom": "Support", "capacites": [{"nom": "Comptabilité", "maturite": 4}, {"nom": "RH", "maturite": 3}, {"nom": "Achats", "maturite": 2}]},
        ],
    },
    "lots": {
        "type": "lots",
        "vagues": [
            {"titre": "Vague 1 · T1-T2", "sous_titre": "Fondations", "ton": "noir", "lots": [
                {"titre": "INI-001 · Socle API", "portefeuille": "Technique", "detail": "320 j · 2 équipes", "avancement": 0.75},
                {"titre": "INI-004 · Référentiel client", "portefeuille": "Données", "detail": "410 j · 3 équipes", "avancement": 0.5},
                {"titre": "INI-007 · Identité et accès", "portefeuille": "Technique", "detail": "180 j · 1 équipe", "avancement": 0.3}]},
            {"titre": "Vague 2 · T3-T4", "sous_titre": "Parcours", "ton": "bleu", "lots": [
                {"titre": "INI-002 · Portail client", "portefeuille": "Parcours", "detail": "520 j · 3 équipes", "avancement": 0.1},
                {"titre": "INI-005 · Poste conseiller", "portefeuille": "Parcours", "detail": "260 j · 2 équipes"}]},
            {"titre": "Vague 3 · 2028", "sous_titre": "Modernisation du cœur", "ton": "gris", "lots": [
                {"titre": "INI-003 · Nouveau moteur de gestion", "portefeuille": "Cœur", "detail": "900 j · 4 équipes"},
                {"titre": "INI-006 · Décommissionner App Delta", "portefeuille": "Cœur", "detail": "140 j · 1 équipe"}]},
        ],
    },
    "decisions": {
        "type": "decisions",
        "note": "Conditions de succès : un sponsor métier, des décisions sous un mois. Statuts : proposée, acceptée, refusée, reportée, remplacée.",
        "cartes": [
            {"titre": "Lancer la phase 1", "statut": {"texte": "Proposée", "ton": "orange"}, "texte": "Dispositif de deux équipes, enveloppe 2 170 k€, réserve incluse.", "pied": "Décideur : Comité d'architecture · ADR-001 · bloque INI-001"},
            {"titre": "Sécuriser le patrimoine existant", "statut": {"texte": "Acceptée", "ton": "vert"}, "texte": "Premier lot livré avant fin 2027.", "pied": "Décideur : Direction SI · ADR-002 · bloque INI-002"},
            {"titre": "Adopter trois principes", "statut": {"texte": "Acceptée", "ton": "vert"}, "texte": "Un client, un identifiant ; temps réel par défaut ; aucun front sans contrat d'API.", "pied": "Décideur : Comité d'architecture · ADR-003 · bloque INI-003"},
            {"titre": "Limiter les renforts", "statut": {"texte": "Reportée", "ton": "gris"}, "texte": "Au plus 8 personnes en régie, le reste au forfait.", "pied": "Décideur : Direction SI · ADR-004 · bloque INI-004"},
        ],
    },
    "gantt": {
        "type": "gantt",
        "debut": "2027-01",
        "nb_mois": 24,
        "groupes": [
            {"nom": "Technique", "barres": [
                {"libelle": "INI-001 Socle API", "debut": "2027-01", "fin": "2027-06", "ton": "vert", "marge_jusqua": "2027-07"},
                {"libelle": "INI-007 Identité et accès", "debut": "2027-04", "fin": "2027-09", "ton": "vert"}]},
            {"nom": "Données", "barres": [
                {"libelle": "INI-004 Référentiel client", "debut": "2027-03", "fin": "2027-11", "ton": "orange"},
                {"libelle": "Programme externe", "debut": "2027-10", "fin": "2028-02", "externe": True}]},
            {"nom": "Parcours", "barres": [
                {"libelle": "INI-002 Portail client", "debut": "2027-07", "fin": "2028-02", "ton": "bleu"},
                {"libelle": "INI-005 Poste conseiller", "debut": "2027-12", "fin": "2028-06", "ton": "bleu"}]},
            {"nom": "Cœur", "barres": [{"libelle": "INI-003 Nouveau moteur", "debut": "2028-02", "fin": "2028-12", "ton": "noir"}]},
        ],
        "jalons": [{"libelle": "Jalon A", "mois": "2027-07"}, {"libelle": "Jalon B", "mois": "2028-02"}, {"libelle": "Jalon C", "mois": "2028-11"}],
    },
    "time": {
        "type": "time",
        "sous_titre": "11 applications · 9 placées · 2 non placées · 1 écart TIME · données fictives, format de la carte TIME de Cadre",
        "points": [
            {"titre": "App Alpha", "sous_titre": "APP-001", "cx": 477, "cy": 82, "r": 22, "ton": "rouge", "etiquette": {"x": 507, "y": 83, "ancre": "start"}},
            {"titre": "App Borée", "sous_titre": "APP-002", "cx": 236, "cy": 165, "r": 24, "ton": "rouge", "decide": "Invest", "etiquette": {"x": 196, "y": 166, "ancre": "end"}},
            {"titre": "App Héron", "sous_titre": "APP-008", "cx": 300, "cy": 163, "r": 9, "ton": "gris", "etiquette": {"x": 313, "y": 164, "ancre": "start"}},
            {"titre": "App Éclat", "sous_titre": "APP-005", "cx": 440, "cy": 160, "r": 12, "ton": "orange", "a_revoir": True, "etiquette": {"x": 460, "y": 161, "ancre": "start"}},
            {"titre": "App Fjord", "sous_titre": "APP-006", "cx": 350, "cy": 280, "r": 10, "ton": "gris", "inconnu": True, "etiquette": {"x": 368, "y": 281, "ancre": "start"}},
            {"titre": "App Gamma", "sous_titre": "APP-007", "cx": 265, "cy": 335, "r": 20, "ton": "rouge", "etiquette": {"x": 295, "y": 336, "ancre": "start"}},
            {"titre": "App Delta", "sous_titre": "APP-004", "cx": 175, "cy": 430, "r": 9, "ton": "gris", "etiquette": {"x": 188, "y": 431, "ancre": "start"}},
            {"titre": "App Cirrus", "sous_titre": "APP-003", "cx": 560, "cy": 335, "r": 20, "ton": "orange", "etiquette": {"x": 530, "y": 336, "ancre": "end"}},
            {"titre": "App Sirocco", "sous_titre": "APP-009", "cx": 520, "cy": 440, "r": 9, "ton": "gris", "etiquette": {"x": 533, "y": 441, "ancre": "start"}},
        ],
        "panneaux": [
            {"titre": "Non placées", "badge": 2, "lignes": ["APP-010 App Lumen : pas de santé", "APP-011 App Rivage : à noter"]},
            {"titre": "À revoir", "badge": 1, "lignes": ["APP-005 App Éclat : un critère a changé"]},
            {"titre": "Écart proposé / décidé", "badge": 1, "lignes": ["APP-002 App Borée : Migrate → Invest"]},
        ],
        "legende": [{"texte": "Haute", "ton": "rouge"}, {"texte": "Moyenne", "ton": "orange"}, {"texte": "Basse", "ton": "gris"}],
    },
}
