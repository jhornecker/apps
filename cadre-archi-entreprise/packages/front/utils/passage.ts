/**
 * Passage d'exercice (UX-E04-F10) : types de l'aperçu (`GET /budget/exercices/:id/passage`), du résultat de `ouvrirExerciceSuivant` et du run repris (`reprise` de la
 * lecture de l'exercice). Aucune règle : tout vient du serveur ; ici on nomme et on propose le titre par défaut.
 */
export type EtatPassageApi = 'a_ouvrir' | 'deja_ouvert' | 'suivant_existant'
export type AlertePassageApi = 'enveloppes_a_saisir' | 'a_placer_restantes' | 'snapshot_cloture_existant'
export type RunBasculeApi = { initiative: string; titre: string; nature: string; annuel: number }
export type PassageExerciceApi = {
  depuis: string
  suivant: string
  annee: number
  etat: EtatPassageApi
  parametres: {
    debutMois: number
    fraisStructure: number | null
    tjInterne: number
    joursProductifsEtpAn: number
    accompagnementExternePct: number
    plafondMonteeChargePct: number
    coutIntegrationEtpJours: number
    portefeuilles: readonly { code: string; tj: number | null; capaciteEtp: number | null }[]
    transverses: readonly { code: string; pourcentage: number; capaciteEtp: number | null }[]
  }
  run: { reconduit: number; bascule: readonly RunBasculeApi[]; parNature: readonly { nature: string; annuel: number }[]; runExistantSuivant: number }
  engagesReconduits: readonly { initiative: string; titre: string; portefeuille: string | null; resteAFaire: number; partSuivant: number; auDela: number }[]
  projetes: readonly { initiative: string; titre: string; resteAFaire: number }[]
  nonRetenues: readonly { initiative: string; titre: string }[]
  alertes: readonly AlertePassageApi[]
}
export type ResultatOuvertureApi = { suivant: string; dejaOuvert: boolean; snapshotCloture: string | null; snapshotOuverture: string | null; passage: PassageExerciceApi }
export type RepriseApi = { depuis: string; runExistantReconduit: number; runBascule: readonly RunBasculeApi[] }
