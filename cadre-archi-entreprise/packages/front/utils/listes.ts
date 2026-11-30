import type { ChampConfig } from '~/utils/fiches/types'
import type { TypeObjet } from '~/composables/useI18nStatut'

/** Une liste de rubrique : le type, les colonnes de l'extrait de l'API (`COLONNES_LISTE`) et les filtres. */
export type FiltreListe =
  | { cle: string; kind: 'code'; espace: string; options: readonly string[] }
  | { cle: string; kind: 'texte' }
  /** Options tirées du paramétrage (`GET /portefeuilles`) : les portefeuilles ou les origines. */
  | { cle: string; kind: 'parametre'; source: 'portefeuilles' | 'origines' }
export type ListeConfig = { type: TypeObjet; colonnes: readonly ChampConfig[]; filtres: readonly FiltreListe[] }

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
  adr: { type: 'adr', colonnes: [texte('decideur'), { cle: 'dateDecision', format: 'date' }], filtres: [] },
  nc: {
    type: 'nc',
    colonnes: [texte('regle'), texte('concerne'), code('source'), code('gravite'), texte('responsable'), { cle: 'echeance', format: 'date' }],
    filtres: [{ cle: 'gravite', kind: 'code', espace: 'gravite', options: ['mineure', 'moyenne', 'majeure'] }],
  },
  regles: {
    type: 'regle',
    colonnes: [code('famille'), code('niveau'), code('force'), code('verification')],
    filtres: [{ cle: 'famille', kind: 'code', espace: 'famille', options: ['donnees', 'integration', 'build', 'saas', 'code', 'securite'] }],
  },
  enjeux: { type: 'enjeu', colonnes: [code('origine'), texte('porteur'), texte('indicateur'), { cle: 'horizon', format: 'annee' }], filtres: [] },
  applications: {
    type: 'application',
    colonnes: [texte('domaine'), code('time'), code('criticite')],
    filtres: [{ cle: 'time', kind: 'code', espace: 'time', options: ['tolerate', 'invest', 'migrate', 'eliminate'] }],
  },
  revues: { type: 'revue', colonnes: [code('instance'), { cle: 'date', format: 'date' }], filtres: [] },
}

/** Rubrique (clé de `LISTES`) → type pour la création ; les clés de rubrique et de type diffèrent (`regles` / `regle`). */
export const typeDeListe = (rubrique: string): TypeObjet | undefined => LISTES[rubrique]?.type
