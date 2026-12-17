import type { ChampConfig } from '~/utils/fiches/types'
import type { TypeObjet } from '~/composables/useI18nStatut'

/** Une liste de rubrique : le type, les colonnes de l'extrait de l'API (`COLONNES_LISTE`) et les filtres. */
export type FiltreListe =
  /** `reservees` : options de l'extension Architecture, retirées tant qu'elle est inactive ; `reserveesBudget` : celles de l'extension Budget. */
  | { cle: string; kind: 'code'; espace: string; options: readonly string[]; reservees?: readonly string[]; reserveesBudget?: readonly string[] }
  | { cle: string; kind: 'texte' }
  /** Options tirées du paramétrage (`GET /portefeuilles`) : les portefeuilles ou les origines. */
  | { cle: string; kind: 'parametre'; source: 'portefeuilles' | 'origines' }
/** `groupePar` : champ (et sa liste de valeurs, tirée du filtre du même nom) qui range la liste en colonnes de cartes ; le tableau reste disponible. */
export type ListeConfig = { type: TypeObjet; colonnes: readonly ChampConfig[]; filtres: readonly FiltreListe[]; groupePar?: string; /** Tri par défaut (champ brut de l'extrait ; les dates ISO se trient telles quelles). */ triInitial?: { cle: string; sens: 'asc' | 'desc' }; /** Filtres à cases à cocher (statut et filtres), appliqués côté page sur la liste reçue. */ casesCochables?: boolean }

const code = (cle: string, espace: string = cle): ChampConfig => ({ cle, format: 'code', code: espace })
const texte = (cle: string): ChampConfig => ({ cle, format: 'texte' })

export const LISTES: Readonly<Record<string, ListeConfig>> = {
  initiatives: {
    type: 'initiative',
    colonnes: [
      { cle: 'portefeuille', format: 'portefeuille' }, { cle: 'origine', format: 'origine' }, texte('sponsor'), code('categorie'),
      { cle: 'completude', format: 'note10' }, code('classement'), { cle: 'dateSouhaitee', format: 'echeance' }, { cle: 'echeance', format: 'echeance' },
    ],
    filtres: [
      { cle: 'portefeuille', kind: 'parametre', source: 'portefeuilles' }, { cle: 'origine', kind: 'parametre', source: 'origines' },
      { cle: 'categorie', kind: 'code', espace: 'categorie', options: ['nouveau_produit', 'evolution', 'remplacement', 'tactique'] },
    ],
  },
  decisions: {
    type: 'decision',
    groupePar: 'typeDecision',
    triInitial: { cle: 'dateDecision', sens: 'desc' },
    casesCochables: true,
    colonnes: [code('typeDecision', 'type_decision'), texte('decideur'), code('typeInstance', 'type_instance'), { cle: 'portefeuille', format: 'portefeuille' }, { cle: 'dateDecision', format: 'date' }],
    filtres: [
      { cle: 'typeDecision', kind: 'code', espace: 'type_decision', options: ['arbitrage', 'porte', 'avis_architecture', 'adr', 'arbitrage_budgetaire'], reservees: ['adr'], reserveesBudget: ['arbitrage_budgetaire'] },
      { cle: 'portefeuille', kind: 'parametre', source: 'portefeuilles' },
    ],
  },
  nc: {
    type: 'nc',
    colonnes: [texte('regle'), texte('concerne'), code('source'), code('gravite'), texte('responsable'), { cle: 'echeance', format: 'date' }],
    filtres: [{ cle: 'gravite', kind: 'code', espace: 'gravite', options: ['mineure', 'moyenne', 'majeure'] }],
  },
  regles: {
    type: 'regle',
    colonnes: [{ cle: 'ncOuvertes', format: 'nombre' }, code('famille'), code('niveau'), code('force'), code('verification')],
    filtres: [{ cle: 'famille', kind: 'code', espace: 'famille', options: ['donnees', 'integration', 'build', 'saas', 'code', 'securite'] }],
  },
  enjeux: { type: 'enjeu', colonnes: [code('niveau', 'niveau_enjeu'), code('origine'), texte('porteur'), { cle: 'horizon', format: 'annee' }], filtres: [] },
  applications: {
    type: 'application',
    colonnes: [texte('domaine'), code('time'), code('criticite')],
    filtres: [{ cle: 'time', kind: 'code', espace: 'time', options: ['tolerate', 'invest', 'migrate', 'eliminate'] }],
  },
  instances: {
    type: 'instance',
    groupePar: 'typeInstance',
    colonnes: [code('typeInstance', 'type_instance'), code('organe', 'instance'), { cle: 'portefeuille', format: 'portefeuille' }, { cle: 'date', format: 'date' }],
    filtres: [
      { cle: 'typeInstance', kind: 'code', espace: 'type_instance', options: ['comite_portefeuille', 'comite_dsi', 'revue_architecture', 'comite_mep', 'comite_investissement'], reservees: ['revue_architecture'] },
      { cle: 'portefeuille', kind: 'parametre', source: 'portefeuilles' },
    ],
  },
}
