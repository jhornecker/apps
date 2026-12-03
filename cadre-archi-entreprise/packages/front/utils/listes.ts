import type { ChampConfig } from '~/utils/fiches/types'
import type { TypeObjet } from '~/composables/useI18nStatut'

/** Une liste de rubrique : le type, les colonnes de l'extrait de l'API (`COLONNES_LISTE`) et les filtres. */
export type FiltreListe =
  /** `reservees` : options de l'extension Architecture, retirées tant qu'elle est inactive. */
  | { cle: string; kind: 'code'; espace: string; options: readonly string[]; reservees?: readonly string[] }
  | { cle: string; kind: 'texte' }
  /** Options tirées du paramétrage (`GET /portefeuilles`) : les portefeuilles ou les origines. */
  | { cle: string; kind: 'parametre'; source: 'portefeuilles' | 'origines' }
/** `groupePar` : champ (et sa liste de valeurs, tirée du filtre du même nom) qui range la liste en colonnes de cartes ; le tableau reste disponible. */
export type ListeConfig = { type: TypeObjet; colonnes: readonly ColonneConfig[]; filtres: readonly FiltreListe[]; groupePar?: string; /** Cases à cocher et barre d'action « Démarrer à… » (UX-E03-F08). */ selection?: boolean }

/**
 * Une colonne de liste : un champ de l'extrait, plus (UX-E03-F08) la clé de traduction de son en-tête, l'extension qui l'active (sans elle, aucune
 * trace), le genre de cellule (`jh`, `budget` : affichés, jamais modifiables, avec lien vers la fiche ; `lecture` : jamais modifiable) et le tri.
 */
export type ColonneConfig = ChampConfig & {
  libelle?: string
  extension?: 'capacite' | 'budget'
  cellule?: 'priorite' | 'demarrage' | 'charge' | 'budget' | 'lecture'
}

const code = (cle: string, espace: string = cle): ChampConfig => ({ cle, format: 'code', code: espace })
const texte = (cle: string): ChampConfig => ({ cle, format: 'texte' })

export const LISTES: Readonly<Record<string, ListeConfig>> = {
  initiatives: {
    type: 'initiative',
    selection: true,
    colonnes: [
      { cle: 'portefeuille', format: 'portefeuille' }, { cle: 'origine', format: 'origine' }, texte('sponsor'), code('categorie'),
      { cle: 'completude', format: 'note10' }, code('classement'),
      { cle: 'priorite', format: 'code', code: 'priorite_initiative', libelle: 'liste.initiatives.col.priorite', cellule: 'priorite' },
      { cle: 'chargeJh', format: 'nombre', libelle: 'liste.initiatives.col.charge', extension: 'capacite', cellule: 'charge' },
      { cle: 'budget', format: 'nombre', libelle: 'liste.initiatives.col.budget', extension: 'budget', cellule: 'budget' },
      { cle: 'demarrage', format: 'demarrage', libelle: 'liste.initiatives.col.demarrage', cellule: 'demarrage' },
      { cle: 'dateSouhaitee', format: 'echeance', libelle: 'liste.initiatives.col.date_souhaitee', cellule: 'lecture' },
      { cle: 'echeanceSouhaitee', format: 'echeance', libelle: 'liste.initiatives.col.echeance_souhaitee', cellule: 'lecture' },
      { cle: 'echeance', format: 'echeance', libelle: 'liste.initiatives.col.echeance' },
    ],
    filtres: [
      { cle: 'portefeuille', kind: 'parametre', source: 'portefeuilles' }, { cle: 'origine', kind: 'parametre', source: 'origines' },
      { cle: 'categorie', kind: 'code', espace: 'categorie', options: ['nouveau_produit', 'evolution', 'remplacement', 'tactique'] },
    ],
  },
  decisions: {
    type: 'decision',
    groupePar: 'typeDecision',
    colonnes: [code('typeDecision', 'type_decision'), texte('decideur'), code('typeInstance', 'type_instance'), { cle: 'portefeuille', format: 'portefeuille' }, { cle: 'dateDecision', format: 'date' }],
    filtres: [
      { cle: 'typeDecision', kind: 'code', espace: 'type_decision', options: ['priorisation', 'arbitrage', 'derogation', 'planification', 'porte', 'avis_architecture', 'adr'], reservees: ['adr'] },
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
    colonnes: [code('famille'), code('niveau'), code('force'), code('verification')],
    filtres: [{ cle: 'famille', kind: 'code', espace: 'famille', options: ['donnees', 'integration', 'build', 'saas', 'code', 'securite'] }],
  },
  enjeux: { type: 'enjeu', colonnes: [code('origine'), texte('porteur'), texte('indicateur'), { cle: 'horizon', format: 'annee' }], filtres: [] },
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
      { cle: 'typeInstance', kind: 'code', espace: 'type_instance', options: ['comite_portefeuille', 'comite_dsi', 'revue_architecture'], reservees: ['revue_architecture'] },
      { cle: 'portefeuille', kind: 'parametre', source: 'portefeuilles' },
    ],
  },
}

/** Rubrique (clé de `LISTES`) → type pour la création ; les clés de rubrique et de type diffèrent (`regles` / `regle`). */
export const typeDeListe = (rubrique: string): TypeObjet | undefined => LISTES[rubrique]?.type
