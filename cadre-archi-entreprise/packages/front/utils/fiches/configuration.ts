import type { ChampConfig, ConfigFiche, SectionConfig } from './types'
import type { TypeObjet } from '~/composables/useI18nStatut'

/**
 * Configuration d'affichage par type d'objet : bandeau, attributs, sections de liens. Les écrans n'ont aucune relation
 * codée à la main : ajouter une section, c'est ajouter une ligne ici (et son libellé dans `locales/fr/fiche.json`).
 * Un type absent retombe sur `CONFIGURATION_PAR_DEFAUT`.
 */
const code = (cle: string, espace: string = cle): ChampConfig => ({ cle, format: 'code', code: espace })
const texte = (cle: string): ChampConfig => ({ cle, format: 'texte' })
const date = (cle: string): ChampConfig => ({ cle, format: 'date' })
const nombre = (cle: string): ChampConfig => ({ cle, format: 'nombre' })
const annee = (cle: string): ChampConfig => ({ cle, format: 'annee' })
const lien = (cle: string, espace: string): ChampConfig => ({ cle, format: 'code', code: espace })
const oui = (cle: string): ChampConfig => ({ cle, format: 'oui_non' })

/** `cle` : à préciser quand un même type de lien a des listes distinctes sur un objet (libellés `fiche.section.<cle>`). */
const sortant = (type: string, cibles: readonly TypeObjet[], colonnes: readonly ChampConfig[] = [], cle = `sortant_${type}`): SectionConfig => ({
  cle, sens: 'sortant', type, cibles, colonnes,
})
const entrant = (type: string, cibles: readonly TypeObjet[], colonnes: readonly ChampConfig[] = []): SectionConfig => ({
  cle: `entrant_${type}_${cibles.join('_')}`, sens: 'entrant', type, cibles, colonnes,
})

export const CONFIGURATION_PAR_DEFAUT: ConfigFiche = { bandeau: [], attributs: [], sections: [] }

export const CONFIGURATIONS: Readonly<Record<TypeObjet, ConfigFiche>> = {
  initiative: {
    bandeau: [code('categorie'), code('classement'), { cle: 'completude', format: 'note10' }],
    attributs: [
      code('priorite', 'priorite_initiative'), nombre('rang'), { cle: 'portefeuille', format: 'portefeuille' }, { cle: 'origine', format: 'origine' }, { cle: 'dateSouhaitee', format: 'echeance' }, nombre('dureeTrimestres'),
      texte('sponsor'), texte('porteur'), { cle: 'echeance', format: 'echeance' }, { cle: 'classementEcheance', format: 'echeance' },
      texte('motifAbandon'), date('dateAbandon'),
      // Extension Capacité (L5-E01) : absents de la réponse de l'API tant qu'elle est inactive, donc jamais affichés.
      code('taille'), nombre('chargeJh'), code('confiance'), nombre('accompagnementPct'),
    ],
    sections: [
      sortant('vise', ['gap'], [lien('niveau', 'lien_niveau')]),
      sortant('touche', ['application'], [lien('nature', 'lien_nature')]),
      sortant('evaluee_sur', ['regle'], [lien('evaluation', 'lien_evaluation')]),
      entrant('decide_pour', ['decision'], [oui('bloquant'), texte('requisAvant')]),
      entrant('priorise', ['decision'], [code('priorite', 'priorite_initiative'), nombre('rang')]),
      entrant('concerne', ['nc']),
      entrant('traite', ['instance']),
    ],
  },
  decision: {
    bandeau: [code('typeDecision', 'type_decision')],
    attributs: [texte('decideur'), code('typeInstance', 'type_instance'), { cle: 'portefeuille', format: 'portefeuille' }, date('dateDecision'), texte('validePar')],
    sections: [
      sortant('decide_pour', ['initiative'], [oui('bloquant'), texte('requisAvant')]),
      sortant('inscrit_a', ['instance'], [nombre('ordre'), lien('issue', 'lien_issue')]),
      sortant('agit_sur', ['regle'], [lien('action', 'lien_action')]),
      sortant('modifie', ['application'], [{ cle: 'modification', format: 'modification' }]),
      sortant('accepte', ['nc'], [date('dateRevue')]),
      sortant('priorise', ['initiative'], [code('priorite', 'priorite_initiative'), nombre('rang'), code('prioriteAvant', 'priorite_initiative'), nombre('rangAvant')]),
      sortant('remplace', ['decision']),
      entrant('remplace', ['decision']),
    ],
  },
  exercice: {
    bandeau: [],
    attributs: [],
    sections: [],
  },
  // Référentiel des technologies (UX-E10-L2) : fiche de lecture, ouverte depuis les puces de l'onglet Notation (UX-E10-L4).
  technologie: {
    bandeau: [],
    attributs: [texte('produitEndoflife')],
    sections: [entrant('utilise', ['application'])],
  },
  // Évaluation d'architecture (UX-E10-F11) : son écran est /evaluations/:id (`lienFiche`) ; aucune fiche générique.
  evaluation: { bandeau: [], attributs: [], sections: [] },
  scenario: {
    bandeau: [],
    attributs: [{ cle: 'portefeuille', format: 'portefeuille' }, texte('eluPar')],
    sections: [entrant('elit', ['decision'])],
  },
  regle: {
    bandeau: [code('famille'), code('niveau'), code('force')],
    attributs: [code('verification'), texte('critere'), { cle: 'applicabilite', format: 'liste' }, texte('source'), code('origine'), nombre('version')],
    sections: [
      entrant('evaluee_sur', ['initiative'], [lien('evaluation', 'lien_evaluation')]),
      entrant('viole', ['nc']),
      entrant('agit_sur', ['decision'], [lien('action', 'lien_action')]),
    ],
  },
  enjeu: {
    bandeau: [code('origine')],
    attributs: [texte('porteur'), texte('indicateur'), annee('horizon')],
    sections: [entrant('sert', ['gap']), sortant('vise', ['capacite'], [], 'sortant_vise_capacite')],
  },
  capacite: {
    bandeau: [code('niveau', 'niveau_capacite'), code('criticite')],
    attributs: [texte('responsableMetier'), { cle: 'maturiteActuelle', format: 'note5' }, { cle: 'maturiteCible', format: 'note5' }],
    sections: [
      entrant('sert', ['application'], [lien('couverture', 'lien_couverture')]),
      entrant('vise', ['enjeu']),
      entrant('porte_sur', ['gap']),
    ],
  },
  gap: {
    bandeau: [code('priorite')],
    attributs: [texte('etatActuel'), texte('etatCible')],
    sections: [
      sortant('sert', ['enjeu']),
      sortant('porte_sur', ['application', 'capacite']),
      entrant('vise', ['initiative'], [lien('niveau', 'lien_niveau')]),
      entrant('remediee_par', ['nc']),
    ],
  },
  application: {
    bandeau: [code('nature'), code('hebergement'), code('time'), code('criticite')],
    attributs: [
      texte('domaine'), texte('responsableMetier'), texte('responsableIt'), texte('editeur'), texte('version'),
      { cle: 'stack', format: 'liste' }, annee('finSupport'), { cle: 'adequationFonctionnelle', format: 'note5' }, { cle: 'santeTechnique', format: 'note5' },
    ],
    sections: [
      sortant('sert', ['capacite'], [lien('couverture', 'lien_couverture')], 'sortant_sert_capacite'),
      entrant('touche', ['initiative'], [lien('nature', 'lien_nature')]),
      entrant('porte_sur', ['gap']),
      entrant('concerne', ['nc']),
      entrant('modifie', ['decision'], [{ cle: 'modification', format: 'modification' }]),
    ],
  },
  nc: {
    bandeau: [code('gravite'), code('source')],
    attributs: [texte('responsable'), date('echeance')],
    sections: [
      sortant('viole', ['regle']),
      sortant('concerne', ['initiative', 'application']),
      sortant('remediee_par', ['gap']),
      entrant('accepte', ['decision'], [date('dateRevue')]),
    ],
  },
  instance: {
    bandeau: [code('typeInstance', 'type_instance'), code('organe', 'instance')],
    attributs: [{ cle: 'portefeuille', format: 'portefeuille' }, date('date'), nombre('dureeMin'), { cle: 'membres', format: 'liste' }, date('ordreDuJourValideLe'), date('packEnvoyeLe')],
    sections: [sortant('traite', ['initiative']), entrant('inscrit_a', ['decision'], [nombre('ordre'), lien('issue', 'lien_issue')])],
  },
}

export const configurationDe = (type: string): ConfigFiche => (CONFIGURATIONS as Record<string, ConfigFiche | undefined>)[type] ?? CONFIGURATION_PAR_DEFAUT
