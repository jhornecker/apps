import type { ChampVue } from './types'

/** Dépendances d'affichage (vue-i18n et Intl), injectées pour que le formatage reste testable sans composant. */
export type OutilsFormat = {
  t: (cle: string, params?: Record<string, unknown>) => string
  te: (cle: string) => boolean
  date: (iso: string) => string
  echeance: (v: string | number) => string
  nombre: (n: number) => string
  /** Libellé d'un portefeuille paramétré (le code lui-même s'il n'y figure pas) ; absent : le code. */
  portefeuille?: (code: string) => string
}

/** Texte affiché d'un champ : codes neutres traduits (code inconnu : le code lui-même), dates et nombres formatés. */
export const formaterChamp = (c: ChampVue, o: OutilsFormat): string => {
  const v = c.valeur
  if (v === undefined || v === null || v === '') return ''
  const code = (x: string): string => {
    const cle = `code.${c.code ?? c.cle}.${x}`
    return o.te(cle) ? o.t(cle) : x
  }
  switch (c.format) {
    case 'liste':
      return Array.isArray(v) ? v.join(', ') : String(v)
    case 'code':
      return code(String(v))
    case 'portefeuille':
      return o.portefeuille?.(String(v)) ?? String(v)
    case 'origine':
      return code(String(v))
    case 'date':
      return o.date(String(v))
    case 'echeance':
      return typeof v === 'string' || typeof v === 'number' ? o.echeance(v) : ''
    case 'nombre':
      return typeof v === 'number' ? o.nombre(v) : String(v)
    case 'demarrage':
      // Démarrage décidé : un trimestre absolu (« T2 2026 ») ou « année suivante » (à affiner).
      return v === 'annee_suivante' ? o.t('liste.initiatives.demarrage_annee_suivante') : typeof v === 'string' || typeof v === 'number' ? o.echeance(v) : ''
    case 'annee':
      return String(v) // une année n'est pas un nombre : pas de séparateur de milliers (« 2027 », jamais « 2 027 »)
    case 'note5':
      return o.t('fiche.note', { n: String(v), max: 5 })
    case 'note10':
      return o.t('fiche.note', { n: String(v), max: 10 })
    case 'oui_non':
      return o.t(v === true ? 'fiche.oui' : 'fiche.non')
    case 'modification': {
      // « Classement TIME : Migrer » : ce que l'ADR change et la valeur qu'il fixe (une valeur absente, fichier ancien, est dite).
      const [champ = '', valeur = ''] = String(v).split('|')
      const nom = o.te(`code.lien_champ.${champ}`) ? o.t(`code.lien_champ.${champ}`) : champ
      const cle = `code.lien_valeur.${valeur}`
      let val = valeur
      if (valeur === '') val = o.t('fiche.valeur_manquante')
      else if (o.te(cle)) val = o.t(cle)
      return `${nom} : ${val}`
    }
    case 'texte':
      return String(v)
  }
}
