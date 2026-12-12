// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { porteBrut, porteFetch } from '#porte'
import type { Porte } from '~/api/transport'

// Gardes des clients d'API par domaine (LLD `docs/lld/clients-api-front.md` § 3) : hors de `app/api/`, un domaine migré n'écrit plus
// de chemin d'API ni de commande, et n'appelle plus `useApi()`. Même technique que `gardes-socle.test.ts` : on lit les sources.
const racine = fileURLToPath(new URL('../../app/', import.meta.url))
const dossierApi = join(racine, 'api') + '/'

const sources = (d: string): string[] => readdirSync(d).flatMap((n) => {
  const c = join(d, n)
  if (statSync(c).isDirectory()) return n === 'node_modules' || n === '.nuxt' || n === '.output' ? [] : sources(c)
  return /\.(ts|vue)$/.test(n) ? [c] : []
})
const tous = sources(racine)
const clients = tous.filter((f) => f.startsWith(dossierApi) && /^[a-z-]+\.ts$/.test(f.slice(dossierApi.length)) && !f.endsWith('transport.ts'))
const horsApi = tous.filter((f) => !f.startsWith(dossierApi))
const lu = (f: string): string => readFileSync(f, 'utf8')
const rel = (f: string): string => f.slice(racine.length)
/** Source sans commentaires (bloc, ligne seule, `<!-- -->`) : un chemin cité dans un commentaire n'est pas un appel. */
const code = (f: string): string => lu(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '')

/** Fichiers (chemins relatifs à `app/`) de domaines migrés : aucun n'appelle `useApi()`. À remplir à chaque étape de migration. */
const FICHIERS_MIGRES: readonly string[] = [
  'components/evaluation/ApercuC4.vue',
  'components/evaluation/BandeauVerdictsAssistant.vue',
  'components/evaluation/ContradictionsGraphe.vue',
  'components/evaluation/CreationsEvaluation.vue',
  'components/evaluation/DialogueGraphe.vue',
  'components/evaluation/DialogueVerdict.vue',
  'components/evaluation/NoteArchitectureEvaluation.vue',
  'components/evaluation/OngletEvaluations.vue',
  'components/evaluation/ReglesEvaluation.vue',
  'components/evaluation/SourcesEvaluation.vue',
  'components/evaluation/TableauGraphe.vue',
  'components/evaluation/VerdictProposeAssistant.vue',
  'components/notation/BandeauAssistant.vue',
  'components/notation/BlocARevoir.vue',
  'components/notation/CarteTime.vue',
  'components/notation/CelluleNote.vue',
  'components/notation/DialogueImportNotation.vue',
  'components/notation/DialogueMotif.vue',
  'components/notation/GestesParc.vue',
  'components/notation/OngletNotation.vue',
  'components/notation/PropositionAssistant.vue',
  'components/notation/SyntheseNotation.vue',
  'components/parametrage/SeuilsNotation.vue',
  'components/technologies/BlocRattachement.vue',
  'components/technologies/DetailTechnologie.vue',
  'components/technologies/DialogueRattachement.vue',
  'components/technologies/DialogueTechnologie.vue',
  'components/technologies/DialogueVersion.vue',
  'components/technologies/RechercheProduit.vue',
  'composables/useNotationBrouillon.ts',
  'pages/evaluations/[id].vue',
  'pages/notation.vue',
  'pages/technologies.vue',
  'components/idees/DialogueDeposerIdee.vue',
  'components/idees/DialogueEcarterIdee.vue',
  'components/idees/DialogueIncorporerIdee.vue',
  'components/idees/DialogueMenageIdee.vue',
  'components/idees/ListeIdees.vue',
  'components/idees/MatcherIdees.vue',
  'components/idees/MesMatchsIdees.vue',
  'components/parametrage/OngletIdees.vue',
  'pages/flash.vue',
  'pages/idees/[id].vue',
  'pages/idees/index.vue',
  // Étape 3 : enjeux, adhérences et dépendances, roadmap et lots.
  'components/enjeux/DialogueOperationnel.vue',
  'components/enjeux/DialogueResultatCle.vue',
  'components/enjeux/DialogueStrategique.vue',
  'components/enjeux/PanneauGap.vue',
  'components/adherences/OrdreConstruction.vue',
  'components/adherences/PanneauAdherence.vue',
  'components/dependances/BlocDependancesNonTenues.vue',
  'components/dependances/ChoixDependance.vue',
  'components/dependances/FormulaireDependance.vue',
  'components/fiches/AjoutDependanceRapide.vue',
  'components/fiches/FormulaireLot.vue',
  'components/socle/ListeLots.vue',
  'pages/adherences.vue',
  'pages/enjeux.vue',
  'pages/matrice-gaps.vue',
  'pages/roadmap.vue',
  // Étape 4 : instances (agenda, transcriptions, décisions) et mep.
  'components/fiches/AgendaInstances.vue',
  'components/fiches/AlertesDecision.vue',
  'components/fiches/BlocJurisprudence.vue',
  'components/fiches/BoutonProposerArbitrage.vue',
  'components/fiches/CarteTranscription.vue',
  'components/fiches/OngletDecisions.vue',
  'components/fiches/PropositionsTranscription.vue',
  'components/mep/ComiteMep.vue',
  'components/mep/DialogueDecision.vue',
  'components/mep/DialogueRelease.vue',
  'components/mep/DocumentsGouvernance.vue',
  'components/mep/OngletMisesEnProduction.vue',
  'pages/decisions.vue',
  'pages/instances.vue',
  // Étape 5 : paramétrage (personnes, équipes, portefeuilles, notifications, licence, extensions) et import.
  'components/budget/FenetreEnveloppe.vue',
  'components/budget/PopinEquipesPortefeuille.vue',
  'components/notifications/PreferencesNotifications.vue',
  'components/notifications/ReglagesNotifications.vue',
  'components/parametrage/ExportReferentiel.vue',
  'components/parametrage/FenetreEquipe.vue',
  'components/parametrage/FenetrePortefeuille.vue',
  'components/parametrage/FenetreRattachement.vue',
  'components/parametrage/LicenceContributeurs.vue',
  'components/parametrage/OngletEquipes.vue',
  'components/parametrage/OngletTags.vue',
  'components/socle/ChoixPersonne.vue',
  'composables/useEcartEquipes.ts',
  'composables/useExtensions.ts',
  'composables/useParametrage.ts',
  'composables/useUtilisateurs.ts',
  'pages/import.vue',
  'pages/lots-ecriture.vue',
  'pages/portefeuilles.vue',
  // Étape 6 : budget (1), exercice, snapshots, passage, clôture, saisies de l'exercice.
  'components/budget/ArbitragesBudgetaires.vue',
  'components/budget/DialogueActer.vue',
  'components/budget/HistoriqueExercice.vue',
  'components/budget/PassageExercice.vue',
  'components/budget/SnapshotsExercice.vue',
  'components/budget/campagne/EtapeCloturer.vue',
  'components/budget/cloture/ClotureActe.vue',
  'components/budget/cloture/ClotureResteAFaire.vue',
  'components/budget/exercice/RecapVoyants.vue',
  'pages/budget.vue',
  // Étape 7 : budget (2), campagnes, grille, fiche d'arbitrage, roadmap de campagne, chiffrage d'une initiative.
  'components/budget/AjusterCout.vue',
  'components/budget/AjustementInitiative.vue',
  'components/budget/EnteteBudgetInitiative.vue',
  'components/budget/campagne/CoutValeurCampagne.vue',
  'components/budget/exercice/ChoixCampagne.vue',
  'components/budget/exercice/DialogueCampagne.vue',
  'components/budget/exercice/DialogueOuvrirCampagne.vue',
  'components/budget/exercice/ExerciceCampagnes.vue',
  'components/budget/fiche/FicheArbitrage.vue',
  'components/budget/fiche/OngletArbitrer.vue',
  'components/budget/roadmap/CampagneBudget.vue',
  'components/budget/roadmap/CampagneCapacitaire.vue',
  'components/budget/roadmap/CampagneSimplifiee.vue',
  'components/budget/roadmap/LissageCampagne.vue',
  'components/fiches/OngletLots.vue',
  'composables/useCampagneCourante.ts',
  'composables/useGrilleGestes.ts',
  'pages/arbitrage.vue',
  // Étape 8 : objets (fiche, liste, liens, historique, références, recherche, commandes génériques), schémas, santé, session.
  'components/budget/OngletBudget.vue',
  'components/capacites/BoutonRattacher.vue',
  'components/capacites/DialogueSuppression.vue',
  'components/enjeux/DialogueRattacherGap.vue',
  'components/fiches/ActionsFiche.vue',
  'components/fiches/AlertesRattachement.vue',
  'components/fiches/ArbreLiens.vue',
  'components/fiches/CarteTags.vue',
  'components/fiches/CarteValeur.vue',
  'components/fiches/CelluleLien.vue',
  'components/fiches/FenetreEnjeuxServis.vue',
  'components/fiches/FormulaireEdition.vue',
  'components/fiches/GenererDossier.vue',
  'components/fiches/OngletCommentaires.vue',
  'components/fiches/OngletDocuments.vue',
  'components/fiches/OngletHistorique.vue',
  'components/fiches/OngletQualification.vue',
  'components/fiches/OngletSchemas.vue',
  'components/fiches/OngletSeance.vue',
  'components/fiches/PastilleChamp.vue',
  'components/fiches/ScoreCardInitiative.vue',
  'components/fiches/SectionLiens.vue',
  'components/notation/AjoutTechnologie.vue',
  'components/notation/TableauParc.vue',
  'components/notation/TechnologiesUtilisees.vue',
  'components/socle/BoutonExportSlide.vue',
  'components/socle/CelluleChamp.vue',
  'components/socle/FormulaireCommande.vue',
  'components/socle/ListeInitiatives.vue',
  'components/socle/ListeObjets.vue',
  'components/socle/MenuStatut.vue',
  'components/socle/RechercheGlobale.vue',
  'components/socle/RechercheObjet.vue',
  'components/socle/ReferenceRecherche.vue',
  'components/socle/TableauPortefeuilles.vue',
  'components/validation/OngletValidation.vue',
  'composables/planning/donnees.ts',
  'composables/useBadges.ts',
  'composables/useChoixCampagne.ts',
  'composables/useSession.ts',
  'composables/useTagsParc.ts',
  'composables/useValeurBrouillon.ts',
  'pages/capacites.vue',
  'pages/fiches/[id].vue',
  'pages/sante.vue',
]

/** Préfixes migrés : chaque client exporte `PREFIXES` (par exemple `['budget/']`). */
const prefixesDe = (f: string): string[] => {
  const m = /export const PREFIXES\s*=\s*\[([^\]]*)\]/.exec(lu(f))
  return m === null ? [] : [...(m[1] ?? '').matchAll(/'([^']+)'/g)].map((x) => x[1] ?? '')
}
/**
 * Motif d'un préfixe de `PREFIXES`, caractères spéciaux échappés. Un préfixe qui finit par `/` ou `?` est pris tel quel ; `$` en fin dit « chemin exact »
 * (`lots$` : `lots` seul, pas `lots-ecriture`) ; sinon le préfixe ne doit pas se continuer par une lettre, un chiffre, un point ni un souligné
 * (une clé i18n `flash.titre` n'est pas le chemin `flash`, alors que `flash-profil` l'est).
 */
const motifPrefixe = (p: string): string => {
  const exact = p.endsWith('$')
  const brut = exact ? p.slice(0, -1) : p
  const echappe = brut.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
  if (exact) return `${echappe}(?=[\`'"])`
  return /[/?]$/.test(brut) ? echappe : `${echappe}(?![A-Za-z0-9_.])`
}
const commandesDe = (f: string): string[] => [...lu(f).matchAll(/'commandes\/([A-Za-z0-9_]+)'/g)].map((x) => x[1] ?? '')

describe('clients d’API par domaine', () => {
  it('hors de app/api/, aucune commande déjà présente dans un client n’est citée', () => {
    const commandes = new Set(clients.flatMap(commandesDe))
    const fautes = horsApi.flatMap((f) => [...commandes].filter((c) => code(f).includes(`commandes/${c}`)).map((c) => `${rel(f)} : commandes/${c}`))
    expect(fautes).toEqual([])
  })

  it('hors de app/api/, aucun appel lire / ecrire / flux ne vise un préfixe migré', () => {
    const prefixes = clients.flatMap(prefixesDe)
    const fautes = horsApi.flatMap((f) => prefixes
      .filter((p) => new RegExp(`\\.(lire|ecrire|flux)(<[^(]*>)?\\(\\s*[\`'"]${motifPrefixe(p)}`).test(code(f)))
      .map((p) => `${rel(f)} : ${p}`))
    expect(fautes).toEqual([])
  })

  it('hors de app/api/, aucun gabarit (template literal) ne commence par un préfixe migré', () => {
    // Attrape aussi le chemin posé dans une variable (`const url = \`budget/…\``) avant d'être passé à lire / ecrire.
    const prefixes = clients.flatMap(prefixesDe)
    const fautes = horsApi.flatMap((f) => prefixes
      .filter((p) => new RegExp(`\`${motifPrefixe(p)}`).test(code(f)))
      .map((p) => `${rel(f)} : \`${p}`))
    expect(fautes).toEqual([])
  })

  it('aucun fichier d’un domaine migré n’appelle useApi()', () => {
    const fautes = FICHIERS_MIGRES.filter((f) => /\buseApi\(/.test(lu(join(racine, f))))
    expect(fautes).toEqual([])
  })

  it('les fichiers migrés existent encore', () => {
    expect(FICHIERS_MIGRES.filter((f) => !tous.includes(join(racine, f)))).toEqual([])
  })

  it('les adaptateurs de la porte respectent le port Porte', () => {
    const porte = { porteFetch, porteBrut } satisfies Porte
    expect(Object.keys(porte)).toEqual(['porteFetch', 'porteBrut'])
  })
})
