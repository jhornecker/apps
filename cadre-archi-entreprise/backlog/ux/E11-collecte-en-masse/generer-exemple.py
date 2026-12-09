"""Génère exemple-collecte.xlsx (UX-E11) : classeur de collecte en masse, au format cible de l'epic.

Usage : python3 generer-exemple.py   (openpyxl requis ; écrit le fichier à côté de ce script)

Le format suit celui des gabarits d'import de Cadre : ligne 1 = clés de colonne (lues par l'outil),
ligne 2 = libellés (ignorés), données à partir de la ligne 3. Codes neutres dans les cellules.
Toutes les colonnes sont lues par Cadre depuis UX-E11-L1 (dépôt dans l'assistant ou écran Import).
Données 100 % fictives.
"""

from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation

SORTIE = Path(__file__).with_name("exemple-collecte.xlsx")
DERNIERE_LIGNE = 1002  # listes déroulantes posées sur 1 000 lignes de données

# --- Codes autorisés (repris des énumérations du domaine, packages/domaine/src) ---
CATEGORIE = ["nouveau_produit", "evolution", "remplacement", "tactique"]
STATUT_INI = ["brouillon", "en_qualification", "en_instruction", "en_arbitrage", "decidee", "en_realisation", "cloturee", "abandonnee"]
CLASSEMENT = ["cible", "transitoire", "tactique", "hors_trajectoire"]
ORIGINE = ["metier", "architecture", "technique", "modernisation", "reglementaire"]  # défaut du paramétrage
NATURE_VALEUR = ["gain_financier", "cout_evite", "risque_reduit", "reglementaire", "productivite", "croissance", "qualitatif"]
NOTE = ["1", "2", "3", "4", "5"]
TAILLE = ["1", "2", "3", "5", "8"]
NATURE_APP = ["developpement", "progiciel", "saas"]
HEBERGEMENT = ["on_premise", "cloud", "saas"]
CRITICITE = ["basse", "moyenne", "haute"]
STATUT_APP = ["actuelle", "cible", "a_decommissionner", "decommissionnee"]
TIME = ["tolerate", "invest", "migrate", "eliminate"]
DETTE = ["faible", "moyenne", "forte"]
BMM = ["bonne", "moyenne", "mauvaise"]
COMPLETUDE = ["complete", "partielle", "insuffisante"]
CONTOURNEMENTS = ["aucun", "quelques_uns", "nombreux"]
STATUT_LOT = ["a_planifier", "planifie", "en_cours", "livre", "abandonne"]

REF_PORTEFEUILLES = f"portefeuilles!$A$3:$A${DERNIERE_LIGNE}"


def c(cle, libelle, obligatoire, description, codes=None, liste=None, entier=None):
    """Une colonne : clé, libellé, obligatoire, description, codes affichés, liste déroulante, bornes entières."""
    return {"cle": cle, "libelle": libelle, "obligatoire": obligatoire, "description": description,
            "codes": codes, "liste": liste if liste is not None else codes, "entier": entier}


FEUILLES = {
    "portefeuilles": [
        c("code", "Code", True, "Code court et stable du portefeuille, en minuscules sans accent ni espace (lettres, chiffres, _). Repris par la colonne portefeuille des initiatives."),
        c("libelle", "Libellé", True, "Nom affiché du portefeuille (120 caractères au plus)."),
        c("proprietaire", "Propriétaire", False, "Personne ou fonction qui porte le portefeuille."),
        c("instance", "Instance d'arbitrage", False, "Instance qui arbitre : identifiant d'instance (INS-01) ou texte libre (40 caractères au plus)."),
        c("plafondP1", "Plafond de P1", False, "Nombre maximal d'initiatives en priorité 1 dans ce portefeuille. Vide : plafond général du paramétrage.", entier=(0, 999)),
    ],
    "applications": [
        c("id", "Identifiant", False, "Au motif APP-NNN (ex. APP-101). Facultatif : sans ID, l'application est créée et le compte rendu donne l'ID attribué. Un ID existant met l'application à jour."),
        c("titre", "Nom", True, "Nom de l'application."),
        c("nature", "Type", True, "Développement, progiciel ou SaaS.", NATURE_APP),
        c("hebergement", "Hébergement", True, "On-premise, cloud ou SaaS.", HEBERGEMENT),
        c("criticite", "Criticité métier", True, "Basse, moyenne ou haute.", CRITICITE),
        c("statut", "État", False, "Vide : actuelle.", STATUT_APP),
        c("domaine", "Domaine métier", False, "Domaine servi."),
        c("responsableMetier", "Responsable métier", False, "Personne ou fonction."),
        c("responsableIt", "Responsable IT", False, "Personne ou fonction."),
        c("editeur", "Éditeur", False, "Éditeur du progiciel ou du SaaS."),
        c("version", "Version", False, "Version en production."),
        c("stack", "Pile technique", False, "Langages et technologies, séparés par ; (Java 17;PostgreSQL)."),
        c("finSupport", "Fin de support", False, "Année (ex. 2027).", entier=(2000, 2100)),
        c("time", "Classement TIME", False, "Tolerate, Invest, Migrate ou Eliminate.", TIME),
        c("timeJustification", "Justification TIME", False, "Pourquoi ce classement."),
        c("adequationFonctionnelle", "Adéquation fonctionnelle", False, "Note retenue, entier de 1 à 5.", NOTE),
        c("santeTechnique", "Santé technique", False, "Note retenue, entier de 1 à 5.", NOTE),
        c("utilisateurs", "Utilisateurs", False, "Nombre d'utilisateurs (entier). Un poids pour la priorité de refonte, pas une note.", entier=(0, 100_000_000)),
        c("dette", "Dette technique", False, "Critère de notation : faible, moyenne ou forte.", DETTE),
        c("stabilite", "Stabilité", False, "Critère de notation : bonne, moyenne ou mauvaise.", BMM),
        c("completude", "Complétude fonctionnelle", False, "Critère de notation : complète, partielle ou insuffisante.", COMPLETUDE),
        c("satisfaction", "Satisfaction", False, "Critère de notation : bonne, moyenne ou mauvaise.", BMM),
        c("contournements", "Contournements", False, "Critère de notation : aucun, quelques-uns ou nombreux.", CONTOURNEMENTS),
        c("corps", "Description", False, "Texte libre."),
    ],
    "initiatives": [
        c("id", "Identifiant", False, "Au motif INI-NNN (ex. INI-101). Facultatif : sans ID, l'initiative est créée et le compte rendu donne l'ID attribué. Un ID existant met l'initiative à jour."),
        c("titre", "Titre", True, "Intitulé de l'initiative."),
        c("categorie", "Catégorie", True, "Nature de l'initiative.", CATEGORIE),
        c("statut", "Statut", False, "Vide : brouillon. Un projet en cours se déclare tel quel. Une initiative existante ne passe jamais à « clôturée » ou « abandonnée » par le classeur (bouton dédié, avec motif).", STATUT_INI),
        c("classement", "Classement", False, "Cible, transitoire, tactique ou hors trajectoire.", CLASSEMENT),
        c("classementEcheance", "Échéance du classement", False, "Obligatoire si le classement est transitoire : 2027, 2027-T3 ou 2027-09-30."),
        c("sponsor", "Sponsor", False, "Sponsor métier."),
        c("porteur", "Porteur", False, "Identifiant de la personne qui porte l'initiative."),
        c("echeance", "Échéance", False, "2027, 2027-T3 ou 2027-09-30."),
        c("portefeuille", "Portefeuille", False, "Code d'un portefeuille de la feuille portefeuilles ou déjà paramétré dans Cadre. Vide : « à rattacher ».", liste=REF_PORTEFEUILLES),
        c("origine", "Origine", False, "Code de l'origine paramétrée. Un code inconnu est signalé à la revue.", ORIGINE),
        c("dateSouhaitee", "Date souhaitée", False, "Trimestre demandé avant tout arbitrage : 2027-T3."),
        c("dureeTrimestres", "Durée (trimestres)", False, "Durée prévue, en trimestres (1 à 40). Vide : un trimestre.", entier=(1, 40)),
        c("coutBuild", "Coût de construction (€)", False, "Coût demandé, en euros entiers, sans séparateur ni décimale. Une seule enveloppe, capex interne (le découpage se fait ensuite dans Cadre).", entier=(0, 1_000_000_000)),
        c("runAnnuel", "Run annuel (€)", False, "Coût de fonctionnement par an après livraison, en euros entiers. Négatif : économie (décommissionnement).", entier=(-1_000_000_000, 1_000_000_000)),
        c("valeurMetier", "Valeur métier", False, "Axe de valeur, note de 1 à 5.", NOTE),
        c("urgence", "Urgence", False, "Axe de valeur, note de 1 à 5.", NOTE),
        c("reductionRisque", "Réduction de risque", False, "Axe de valeur, note de 1 à 5.", NOTE),
        c("effetLevier", "Effet de levier", False, "Axe de valeur, note de 1 à 5.", NOTE),
        c("taille", "Taille (WSJF)", False, "Taille relative pour le WSJF : 1, 2, 3, 5 ou 8.", TAILLE),
        c("natureValeur", "Nature de la valeur", False, "Un ou plusieurs codes séparés par ; (pas de liste déroulante pour un choix multiple).", NATURE_VALEUR, liste=[]),
        c("valeurAttendue", "Valeur attendue", False, "Description libre de la valeur (image, k€, délais…)."),
        c("gapsVises", "Gaps visés", False, "Identifiants des gaps (G-03;G-04), déjà dans Cadre : lien « contribue à »."),
        c("applicationsTouchees", "Applications modifiées", False, "Identifiants des applications modifiées (APP-101;APP-106), de la feuille applications ou déjà dans Cadre."),
        c("applicationsDecommissionnees", "Applications retirées", False, "Identifiants des applications que l'initiative décommissionne (APP-102), de la feuille applications ou déjà dans Cadre."),
        c("corps", "Description", False, "Texte libre."),
    ],
    "lots": [
        c("initiative", "Initiative", True, "Identifiant de l'initiative qui porte le lot (INI-101) : feuille initiatives ou déjà dans Cadre."),
        c("titre", "Titre", True, "Intitulé du lot (une tranche livrable). L'identifiant INI-101-L1 est attribué par l'outil."),
        c("statut", "Statut", False, "Vide : à planifier.", STATUT_LOT),
        c("livrables", "Livrables", False, "Ce que le lot livre, en texte libre."),
        c("dependDe", "Dépend de", False, "Identifiants des initiatives dont le lot dépend (INI-104;INI-105)."),
        c("applications", "Applications touchées", False, "Identifiants des applications modifiées par le lot (APP-101;APP-106)."),
    ],
}

# --- Exemples fictifs et cohérents : 5 portefeuilles, 7 applications, 7 initiatives, 6 lots ---
DONNEES = {
    "portefeuilles": [
        ["usagers", "Services aux usagers", "Directrice de la relation usagers", "Comité usagers", 3],
        ["rh", "Ressources humaines", "Directeur des ressources humaines", None, 2],
        ["finances", "Finances et achats", "Directrice financière", None, 2],
        ["socle", "Socle technique", "DSI", "Comité technique", 4],
        ["donnees", "Pilotage et données", "Responsable de la donnée", None, 2],
    ],
    "applications": [
        ["APP-101", "Portail usagers", "developpement", "cloud", "haute", "actuelle", "Relation usagers", "Directrice de la relation usagers", "Équipe web", None, "3.4", "Vue.js;Java 17;PostgreSQL", 2029, "invest", "Canal principal, à enrichir", 3, 3, 45000, "moyenne", "bonne", "partielle", "moyenne", "quelques_uns", "Démarches en ligne et suivi des demandes."],
        ["APP-102", "Socle RH", "progiciel", "on_premise", "haute", "a_decommissionner", "Ressources humaines", "Directeur des ressources humaines", "Équipe RH-SI", "Éditeur RH fictif", "9.2", "Oracle Database;Java 8", 2027, "migrate", "Fin de support proche, à remplacer", 2, 2, 1200, "forte", "moyenne", "partielle", "mauvaise", "nombreux", "Paie, carrières et dossiers agents."],
        ["APP-103", "Gestion des congés", "saas", "saas", "moyenne", "actuelle", "Ressources humaines", "Directeur des ressources humaines", "Équipe RH-SI", "Nuage RH (fictif)", None, None, None, "tolerate", None, 4, 4, 1300, "faible", "bonne", "complete", "bonne", "aucun", None],
        ["APP-104", "Comptabilité générale", "progiciel", "on_premise", "haute", "actuelle", "Finances", "Directrice financière", "Équipe finances-SI", "Éditeur compta fictif", "12", "SQL Server;C#", 2030, "tolerate", "Stable, peu d'évolutions attendues", 3, 4, 80, "moyenne", "bonne", "partielle", "moyenne", "quelques_uns", None],
        ["APP-105", "Entrepôt de données", "developpement", "on_premise", "moyenne", "actuelle", "Pilotage", "Responsable de la donnée", "Équipe données", None, None, "PostgreSQL 11;Python", 2026, "migrate", "Moteur hors support, à migrer", 3, 2, 150, "forte", "mauvaise", "partielle", "moyenne", "nombreux", None],
        ["APP-106", "Plateforme d'échanges", "developpement", "cloud", "haute", "cible", "Transverse", None, "Équipe socle", None, None, "API REST;Kafka", None, "invest", "Socle des échanges entre applications", None, None, None, None, None, None, None, None, "Expose et transporte les données entre applications."],
        ["APP-107", "Gestion des courriers", "progiciel", "on_premise", "basse", "actuelle", "Relation usagers", "Directrice de la relation usagers", "Équipe web", "Éditeur GED fictif", "5.1", "Java 6", 2025, "eliminate", "Remplacée par le portail", 2, 1, 40, "forte", "mauvaise", "insuffisante", "mauvaise", "nombreux", None],
    ],
    "initiatives": [
        ["INI-101", "Refonte du portail usagers", "evolution", "en_instruction", "cible", None, "Directrice de la relation usagers", "c.martin", "2028", "usagers", "metier", "2027-T2", 4, 850000, 60000, 5, 4, 3, 4, 5, "productivite;qualitatif", "Démarches en ligne sans ressaisie, moins d'appels au centre de contact.", None, "APP-101;APP-106", None, None],
        ["INI-102", "Remplacement du Socle RH", "remplacement", "en_qualification", "cible", None, "Directeur des ressources humaines", "a.durand", "2028-T4", "rh", "modernisation", "2027-T3", 6, 1200000, 150000, 4, 5, 5, 3, 8, "risque_reduit;reglementaire", "Sortir d'un progiciel hors support avant 2028.", None, "APP-103", "APP-102", None],
        ["INI-103", "Dématérialisation des notes de frais", "nouveau_produit", "brouillon", None, None, "Directrice financière", "l.petit", None, "finances", "metier", "2027-T1", 2, 180000, 25000, 3, 2, 2, 2, 2, "cout_evite", "Environ 2 000 notes papier par an en moins.", None, "APP-104;APP-106", None, None],
        ["INI-104", "Mise en place de la plateforme d'échanges", "nouveau_produit", "decidee", "cible", None, "DSI", "s.bernard", "2027-T4", "socle", "architecture", "2027-T1", 4, 600000, 90000, 3, 3, 4, 5, 5, "risque_reduit", "Des échanges normalisés, réutilisables par les autres projets.", None, "APP-106", None, None],
        ["INI-105", "Migration de l'entrepôt de données", "remplacement", "en_instruction", "transitoire", "2028", "Responsable de la donnée", "m.roux", "2028-T2", "donnees", "technique", "2027-T4", 3, 400000, 30000, 3, 4, 4, 4, 3, "risque_reduit", None, None, "APP-105", None, None],
        ["INI-106", "Tableau de bord de pilotage RH", "evolution", "brouillon", None, None, "Directeur des ressources humaines", "m.roux", None, "donnees", "metier", "2028-T1", 2, 120000, 15000, 3, 2, 1, 2, 2, "productivite", "Indicateurs RH mensuels sans retraitement manuel.", None, "APP-105;APP-103", None, None],
        ["INI-107", "Retrait de la gestion des courriers", "tactique", "en_arbitrage", "tactique", None, "Directrice de la relation usagers", "c.martin", "2027-T3", "usagers", "reglementaire", "2027-T2", 1, 60000, -40000, 2, 3, 3, 1, 1, "cout_evite;risque_reduit", "Retirer un outil hors support une fois le portail en place.", None, "APP-101", "APP-107", None],
    ],
    "lots": [
        ["INI-101", "Espace personnel et authentification", "planifie", "Compte usager, connexion unique", None, "APP-101"],
        ["INI-101", "Démarches en ligne", "a_planifier", "Cinq démarches dématérialisées", "INI-104", "APP-101;APP-106"],
        ["INI-102", "Choix de la solution et paramétrage", "a_planifier", "Solution retenue, paramétrage de base", None, None],
        ["INI-102", "Reprise des données et bascule", "a_planifier", "Données agents reprises, ancien socle arrêté", None, "APP-103"],
        ["INI-104", "Socle de la plateforme d'échanges", "planifie", "Plateforme en production, trois premiers flux", None, "APP-106"],
        ["INI-105", "Copie des flux existants", "a_planifier", "Flux de l'entrepôt rejoués sur le nouveau moteur", "INI-104", "APP-105"],
    ],
}

INSTRUCTIONS = [
    "Classeur de collecte en masse pour Cadre (exemple fictif, epic UX-E11). Remplir les feuilles dans l'ordre : portefeuilles, applications, initiatives, lots.",
    "Dans chaque feuille : la ligne 1 porte les clés techniques (ne pas les modifier), la ligne 2 les libellés (ignorée à l'import). Les données commencent ligne 3.",
    "Seules les valeurs sont lues : pas de formule, pas de macro, pas de lien vers un autre fichier. Enregistrer au format .xlsx.",
    "Les colonnes à choix attendent le code technique (liste déroulante) ; une liste de plusieurs valeurs se sépare par un point-virgule : APP-101;APP-106.",
    "Les liens entre feuilles passent par les identifiants : code du portefeuille, APP-NNN, INI-NNN. Un identifiant peut aussi désigner un objet déjà présent dans Cadre.",
    "Montants en euros entiers, sans espace ni décimale (850000). Notes de valeur de 1 à 5 ; taille WSJF 1, 2, 3, 5 ou 8.",
    "Déposer le classeur dans l'assistant (le chat) : le code le lit, l'assistant montre un aperçu (créés, mis à jour, inchangés, en erreur), l'architecte confirme, puis l'assistant applique. L'écran Import accepte le même classeur.",
    "L'identifiant (ID) est facultatif : une ligne sans ID crée l'objet et le compte rendu donne l'ID attribué, à recopier ici avant de recharger. Une ligne dont l'ID existe met l'objet à jour.",
    "Une cellule vide n'efface rien : une mise à jour ne touche que les cellules remplies. Recharger le même fichier sans modification ne change rien.",
    "Un portefeuille déjà paramétré n'est jamais modifié : identique, rien n'est écrit ; différent, il est signalé. Les initiatives créées entrent en P3 ; la priorité n'est jamais modifiée. Une application décommissionnée ou une initiative close ou abandonnée est refusée.",
]

ENTETE = Font(bold=True)
FOND_ENTETE = PatternFill("solid", fgColor="DDE6F3")
LIBELLE = Font(italic=True, size=10, color="666666")
TITRE = Font(bold=True, size=14)
ENVELOPPE = Alignment(wrap_text=True, vertical="top")


def lettre(i):
    from openpyxl.utils import get_column_letter
    return get_column_letter(i)


def feuille_donnees(wb, nom, colonnes, lignes):
    ws = wb.create_sheet(nom)
    for j, col in enumerate(colonnes, start=1):
        cle = ws.cell(row=1, column=j, value=col["cle"])
        cle.font, cle.fill = ENTETE, FOND_ENTETE
        lib = ws.cell(row=2, column=j, value=col["libelle"] + (" *" if col["obligatoire"] else ""))
        lib.font = LIBELLE
        ws.column_dimensions[lettre(j)].width = 40 if col["cle"] in ("corps", "valeurAttendue", "livrables") else 22
        plage = f"{lettre(j)}3:{lettre(j)}{DERNIERE_LIGNE}"
        if isinstance(col["liste"], str):
            dv = DataValidation(type="list", formula1=f"={col['liste']}", allow_blank=True, showErrorMessage=True)
        elif col["liste"]:
            dv = DataValidation(type="list", formula1='"' + ",".join(col["liste"]) + '"', allow_blank=True, showErrorMessage=True)
        elif col["entier"] is not None:
            bas, haut = col["entier"]
            dv = DataValidation(type="whole", operator="between", formula1=str(bas), formula2=str(haut), allow_blank=True, showErrorMessage=True)
        else:
            dv = None
        if dv is not None:
            dv.error = "Valeur non autorisée : voir la feuille lisez-moi."
            dv.add(plage)
            ws.add_data_validation(dv)
    for i, ligne in enumerate(lignes, start=3):
        assert len(ligne) == len(colonnes), f"{nom} ligne {i} : {len(ligne)} valeurs pour {len(colonnes)} colonnes"
        for j, v in enumerate(ligne, start=1):
            if v is not None:
                cellule = ws.cell(row=i, column=j, value=v)
                if isinstance(v, str):
                    cellule.number_format = "@"  # texte : 2027-T3, 3.4 ou 2028 restent tels quels
    ws.freeze_panes = "A3"


def lisez_moi(wb):
    ws = wb.active
    ws.title = "lisez-moi"
    ws["A1"] = "Collecte en masse : portefeuilles, applications, initiatives, lots"
    ws["A1"].font = TITRE
    ligne = 3
    for t in INSTRUCTIONS:
        ws.cell(row=ligne, column=1, value=t).alignment = ENVELOPPE
        ws.merge_cells(start_row=ligne, start_column=1, end_row=ligne, end_column=5)
        ws.row_dimensions[ligne].height = 30
        ligne += 1
    ligne += 1
    for nom, colonnes in FEUILLES.items():
        ws.cell(row=ligne, column=1, value=f"Feuille {nom}").font = TITRE
        ligne += 1
        for j, t in enumerate(["Colonne (clé)", "Libellé", "Obligatoire", "Description", "Codes autorisés"], start=1):
            cel = ws.cell(row=ligne, column=j, value=t)
            cel.font, cel.fill = ENTETE, FOND_ENTETE
        ligne += 1
        for col in colonnes:
            if col["codes"]:
                codes = ", ".join(col["codes"])
            elif isinstance(col["liste"], str):
                codes = "codes de la feuille portefeuilles (ou déjà paramétrés)"
            elif col["entier"] is not None:
                codes = f"entier de {col['entier'][0]} à {col['entier'][1]}"
            else:
                codes = ""
            valeurs = [col["cle"], col["libelle"], "oui" if col["obligatoire"] else "non", col["description"], codes]
            for j, v in enumerate(valeurs, start=1):
                ws.cell(row=ligne, column=j, value=v).alignment = ENVELOPPE
            ligne += 1
        ligne += 1
    for j, w in enumerate([26, 26, 12, 70, 50], start=1):
        ws.column_dimensions[lettre(j)].width = w


def main():
    wb = Workbook()
    lisez_moi(wb)
    for nom, colonnes in FEUILLES.items():
        feuille_donnees(wb, nom, colonnes, DONNEES[nom])
    wb.save(SORTIE)
    print(f"écrit : {SORTIE}")


if __name__ == "__main__":
    main()
