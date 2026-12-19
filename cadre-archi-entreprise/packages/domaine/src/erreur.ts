import type { RaisonChargementRefuse } from './chargement.ts'
import type { DecisionId, IniId, NcId, TypeObjet } from './id.ts'

/** Refus des règles de la revue d'engagement (UX-E21, LLD § 2.2, 2.4, 2.5, 8.1 et 8.4) : codes neutres, un par règle. */
export type RaisonRefusRevue =
  | 'revue_deja_franchie' // RG-REV-01 : une revue a ou b franchie au plus
  | 'revue_non_tranchee_existante' // RG-REV-01 : une revue non tranchée par type à la fois
  | 'revue_intermediaire_hors_realisation' // RG-REV-03
  | 'revue_tranchee' // RG-REV-04
  | 'decision_soumise' // RG-REV-04
  | 'seance_ne_convient_pas' // RG-REV-05
  | 'perimetre_lots_porte_a' // RG-REV-25
  | 'lot_inconnu' // RG-REV-25
  | 'lot_abandonne' // RG-REV-25
  | 'chiffre_manquant' // RG-REV-26
  | 'budget_issue_manquant' // RG-REV-26 : réduit ou suspendu sans le budget de l'issue
  | 'valeur_non_declaree' // RG-VPB-06
  | 'partiel_sans_budget' // § 8.4 : validé en partie sans montant demandé
  | 'partiel_sans_ecart' // RG-REV-39
  | 'valide_montant_reduit' // RG-REV-39
  | 'accorde_superieur_demande' // RG-REV-39
  | 'issue_hors_type' // l'issue n'existe pas pour ce type de revue
  | 'issue_non_parametree' // le paramétrage du client ne la propose pas
  | 'choix_hors_type' // § 8.4 : choix à l'écran sans issue pour ce type
  | 'reserves_hors_porte' // « avec réserves » n'existe qu'aux portes
  | 'attendu_derive' // § 2.5 : un attendu calculé ne se déclare pas
  | 'forcage_interdit' // RG-REV-23 : seuls archi_simple, hld et analyse_secu se forcent
  | 'forcage_sans_cause' // RG-REV-23 : seulement un partiel dû à un avis avec réserves
  | 'forcage_sans_motif' // RG-REV-23
  | 'option_demande_non_retirable' // RG-REV-33
  | 'option_sans_demande' // RG-REV-34
  | 'ajustement_impossible' // RG-AJU-01 : `detail` porte le refus de la règle d'ajustement

export type RaisonImportRefuse =
  | 'format'
  | 'macros'
  | 'formule'
  | 'liens_externes'
  | 'taille'
  | 'structure'
  | 'gabarit_inconnu'
  | 'colonne_manquante'
  | 'colonne_inconnue'
  /** Documents : aucun texte exploitable (scanné, chiffré), trop de documents, texte total trop long. */
  | 'illisible'
  | 'trop_de_documents'
  | 'trop_long'

/**
 * Erreurs métier : codes neutres et paramètres, jamais de libellé (les textes sont dans les fichiers de langue).
 * Elles sont **retournées** (`Result`), jamais levées.
 */
export type ErreurMetier =
  | { readonly code: 'validation'; readonly chemin: string; readonly detail: string }
  | { readonly code: 'objet_introuvable'; readonly id: string }
  | { readonly code: 'non_authentifie' }
  | { readonly code: 'non_autorise'; readonly usecase: string }
  | { readonly code: 'transition_interdite'; readonly type: TypeObjet; readonly de: string; readonly vers: string }
  /** UX-E42-F06 : transition réservée à une commande dédiée (`deprecierEnjeu`, `retablirEnjeu`) ; `changerStatut` la refuse. */
  | { readonly code: 'transition_par_commande_dediee'; readonly type: TypeObjet; readonly de: string; readonly vers: string; readonly commande: string }
  /** Lot d'initiative : transition refusée par son cycle de vie (`a_planifier → planifie → en_cours → livre`, `abandonne`). */
  | { readonly code: 'transition_lot_interdite'; readonly lot: string; readonly de: string; readonly vers: string }
  | { readonly code: 'lot_incoherent'; readonly initiative: IniId; readonly detail: string }
  | { readonly code: 'lien_couple_interdit'; readonly source: TypeObjet; readonly lien: string; readonly cible: string }
  | { readonly code: 'lien_vers_soi_meme'; readonly lien: string; readonly cible: string }
  | { readonly code: 'lien_en_double'; readonly lien: string; readonly cible: string }
  | { readonly code: 'adr_bloquant_non_tranche'; readonly initiative: IniId; readonly adrs: readonly DecisionId[] }
  /** UX-E16 : une NC bloquante du comité de mise en production, non levée, refuse toute inscription de l'initiative (RG-MEP-042). */
  | { readonly code: 'nc_bloquante_ouverte'; readonly initiative: IniId; readonly nc: NcId }
  /** UX-E16 : le rejet d'une release enregistre une NC (RG-MEP-033). */
  | { readonly code: 'nc_obligatoire_au_rejet' }
  | { readonly code: 'version_deja_utilisee'; readonly initiative: IniId }
  | { readonly code: 'url_invalide' }
  /** UX-E21 : options et document d'une décision rendue (acceptée ou rejetée) ne se modifient plus (RG-REV-36, RG-REV-38). */
  | { readonly code: 'decision_figee'; readonly id: string }
  /** UX-E21 : deux options d'une même décision portent le même titre (RG-REV-32). */
  | { readonly code: 'option_titre_double'; readonly titre: string }
  | { readonly code: 'critere_libelle_double'; readonly libelle: string }
  /** UX-E21 : le document désigne une pièce qui n'est pas jointe à la décision (RG-REV-37). */
  | { readonly code: 'piece_inconnue'; readonly chemin: string }
  /** UX-E21 : une règle de la revue d'engagement refuse le geste (`raison`) ; `revue` et `detail` quand ils précisent. */
  | { readonly code: 'revue_refusee'; readonly raison: RaisonRefusRevue; readonly revue?: string; readonly detail?: string }
  | { readonly code: 'nc_acceptee_sans_adr'; readonly nc: NcId }
  /** Seul un ADR (décision de type `adr`) porte le lien `accepte` vers une NC. */
  | { readonly code: 'accepte_hors_adr'; readonly decision: DecisionId }
  | { readonly code: 'nc_remediation_sans_gap'; readonly nc: NcId }
  | { readonly code: 'initiative_transitoire_sans_echeance'; readonly initiative: IniId }
  | { readonly code: 'objet_deja_existant'; readonly id: string }
  /** RG-DEC-02 : le type demandé n'existe qu'avec une extension inactive. */
  | { readonly code: 'extension_inactive'; readonly extension: 'architecture' | 'capacite' | 'budget' }
  /** Envoi de mail : service absent (réseau, délai, authentification) ou message refusé. */
  | { readonly code: 'notification_indisponible' }
  | { readonly code: 'notification_refusee' }
  /** Service de rendu : absent (réseau, délai) ou entrée refusée. */
  | { readonly code: 'rendu_indisponible' }
  | { readonly code: 'rendu_refuse' }
  /** Transformation de tags groupée interrompue par une panne d'écriture : les objets déjà écrits ont été rétablis (best effort). */
  | { readonly code: 'transformation_interrompue'; readonly id: string }
  /** Export complet du référentiel : service absent, déjà en cours, ou contenu trop volumineux pour l'archive. */
  /** Chargement d'un jeu de données : refusé pour une raison neutre (jamais de nom de fichier ni de chemin) ; `rejetes` pour `jeu_invalide`. */
  | { readonly code: 'chargement_refuse'; readonly raison: RaisonChargementRefuse; readonly rejetes?: number }
  /** Un chargement remplace le référentiel : toute autre route est refusée le temps de l'opération. */
  | { readonly code: 'referentiel_en_chargement' }
  | { readonly code: 'export_refuse'; readonly raison: 'indisponible' | 'en_cours' | 'volume' }
  /** Source de transcriptions : service absent ou non configuré, réunion introuvable, demande refusée. */
  | { readonly code: 'transcription_indisponible' }
  | { readonly code: 'transcription_introuvable' }
  | { readonly code: 'transcription_refusee' }
  | { readonly code: 'piece_jointe_refusee'; readonly raison: 'type' | 'taille' | 'vide' | 'nom' }
  /** Fichier d'import refusé : `feuille`, `ligne` et `colonne` situent le problème quand il y en a un. */
  | {
      readonly code: 'import_refuse'
      readonly raison: RaisonImportRefuse
      readonly feuille?: string
      readonly ligne?: number
      readonly colonne?: string
    }
  /** L'objet est dans un état qui ne permet pas la commande (statut final, issue déjà donnée…). */
  | { readonly code: 'etat_incompatible'; readonly id: string; readonly statut: string }
  /** Suppression refusée : des objets pointent encore vers la capacité (`references` : source, type de la source, nom du lien). */
  | { readonly code: 'capacite_referencee'; readonly id: string; readonly references: readonly { readonly id: string; readonly type: TypeObjet; readonly lien: string }[] }
  /** Snapshots (UX-E04-F04). */
  | { readonly code: 'snapshot_sans_budget'; readonly id: string }
  | { readonly code: 'snapshot_non_actable'; readonly id: string }
  | { readonly code: 'snapshot_deja_acte'; readonly id: string; readonly decision: string }
  /** Campagnes de l'exercice (UX-E04-F11, F12). Une seule annuelle, une campagne par période, un portefeuille sur une seule campagne de période à la fois. */
  | { readonly code: 'annuelle_existante'; readonly exercice: string }
  | { readonly code: 'campagne_existante'; readonly campagne: string }
  | { readonly code: 'chevauchement_campagne'; readonly campagne: string; readonly portefeuille: string }
  /** Annulation refusée : des initiatives sont retenues dans la campagne. */
  | { readonly code: 'campagne_non_vide'; readonly campagne: string; readonly retenues: number }
  /** Retenue refusée : le portefeuille de l'initiative n'est pas dans la campagne. */
  | { readonly code: 'campagne_incompatible'; readonly campagne: string; readonly initiative: string }
  /** « Ne plus projeter » refusé tant que l'initiative est retenue dans une campagne (RG-RET-03). */
  | { readonly code: 'retenue_dans_une_campagne'; readonly initiative: string; readonly campagne: string }
  /** Clôture de l'annuelle refusée tant que des campagnes de période sont en cours (UX-E04-F15 RG-CLO-07, Q4). */
  | { readonly code: 'campagnes_de_periode_ouvertes'; readonly exercice: string; readonly campagnes: readonly string[] }
  /** Enjeux en OKR : plafond d'enjeux stratégiques atteint (RG-ENJ-01). */
  | { readonly code: 'maximum_strategiques_atteint'; readonly max: number }
  /** UX-E42 (RG-DEP-10) : déprécier un stratégique qui a des opérationnels actifs exige un choix (les déprécier aussi, ou les rattacher). */
  | { readonly code: 'choix_operationnels_requis'; readonly id: string; readonly operationnels: readonly string[] }
  /** UX-E42 (RG-DEP-11, 12) : un enjeu lié à quelque chose (hors le `repond_a` d'une feuille opérationnelle) ne se supprime pas : il se déprécie. */
  | { readonly code: 'enjeu_rattache'; readonly id: string; readonly liens: readonly { readonly type: string; readonly id: string }[] }
  /** L'objet a changé depuis la lecture qui a servi à la modification (empreinte du contenu différente). */
  | { readonly code: 'conflit_modification'; readonly id: string }
  /** Schéma C1/C2 : la révision envoyée n'est plus celle du fichier (modifié entre-temps) ; porte la révision courante et l'auteur de la dernière version. */
  | { readonly code: 'conflit_version'; readonly revision: number; readonly par: string }
  /** Données maîtres (UX-E23, RG-DM-03) : un titre déjà pris par une donnée active (sans casse ni accents) ; le plafond de données actives est atteint (`max`). */
  | { readonly code: 'titre_deja_pris'; readonly titre: string }
  | { readonly code: 'plafond_donnees_maitres'; readonly max: number }
  /** Annuaire des personnes (UX-E15-F07) : demande refusée par une règle (domaine, dernier architecte…) ou annuaire absent, indisponible. */
  | { readonly code: 'personne_refusee'; readonly raison: 'domaine_non_autorise' | 'adresse_invalide' | 'nom_invalide' | 'role_invalide' | 'dernier_architecte' | 'propre_role' | 'deja_present' | 'personne_inconnue' }
  | { readonly code: 'annuaire_indisponible' }
  /** Valorisation (UX-E34) : le TJM de cette nature n'est pas saisi dans le Paramétrage (seul l'externe global peut manquer). */
  | { readonly code: 'tjm_non_renseigne'; readonly nature: 'interne' | 'externe' }
  /** Calendrier de l'initiative (UX-E20-F06, RG-CAL-04) : rien pour retrouver le début ; `manque` dit quoi saisir. */
  | { readonly code: 'calendrier_incomplet'; readonly manque: 'duree' | 'cout_build' | 'cout_equipe' }
  /** Calendrier de l'initiative (RG-CAL-05) : durée hors de 1 à 40 trimestres. */
  | { readonly code: 'duree_hors_bornes'; readonly duree: number }
  /** Rapprochement (UX-E24) : la paire a déjà été décidée (`distinctes`, `liees` ou `fusionnees`). */
  | { readonly code: 'paire_deja_decidee'; readonly cle: string }

export type CodeErreur = ErreurMetier['code']
