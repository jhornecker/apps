/**
 * Mise à jour en masse par segment (UX-E13-L4, F08) : mise en forme de ce que le serveur rend (`MasseVueApi`). Logique pure, testée sans navigateur.
 * Le front ne calcule jamais une règle, un total, un effectif, une alerte ni un droit : il traduit les codes neutres (segment, consigne, issue, raison,
 * état) et choisit la pastille d'une ligne depuis ce que le serveur en dit.
 */
import type { ClasseLigneMasseApi, ConsigneChampApi, LigneMasseApi, MasseVueApi, PropositionVueApi, SignalSaisieApi, ValeurAfficheeApi, ValeurNormaliseeApi } from '~/utils/chat'
import { libelleChampSaisie, lignesValeur, raisonEchec, texteCode, type FormateurSaisie } from '~/utils/saisie'
import type { CouleurStatut } from '~/utils/statuts'

/** `FormateurSaisie` et la traduction avec pluriel (`tp`) : les clés de la masse ont un singulier et un pluriel. */
export type FormateurMasse = FormateurSaisie & { readonly tp: (cle: string, parametres: Record<string, unknown>, nombre: number) => string }

/** Où en est la proposition : l'aperçu attend le « oui », l'application tourne, elle s'est arrêtée (interrompue ou arrêtée par l'utilisateur), elle est finie, ou elle est close (annulée, remplacée, expirée). */
export type PhaseMasse = 'apercu' | 'application' | 'interrompue' | 'bilan' | 'close'

type EtatProposition = Pick<PropositionVueApi, 'statut' | 'erreur'>

/** « Interrompue » : état `echec` avec l'erreur `masse_interrompue` (une panne ; le serveur ne pose pas d'état propre). */
export const estInterrompue = (p: EtatProposition): boolean => p.statut === 'echec' && p.erreur?.code === 'masse_interrompue'

/** « Arrêtée » : état `echec` avec l'erreur `masse_arretee` (l'utilisateur a demandé l'arrêt ; les lignes faites restent faites). */
export const estArretee = (p: EtatProposition): boolean => p.statut === 'echec' && p.erreur?.code === 'masse_arretee'

export const phaseMasse = (p: EtatProposition): PhaseMasse => {
  if (p.statut === 'en_attente') return 'apercu'
  if (p.statut === 'en_cours') return 'application'
  if (estInterrompue(p) || estArretee(p)) return 'interrompue'
  return p.statut === 'executee' || p.statut === 'echec' ? 'bilan' : 'close'
}

/** Clé du libellé d'état (`chat.masse.etat.<x>`) : « Interrompue » ou « Arrêtée » pour une application qui s'est arrêtée, sinon l'état de la proposition. */
export const cleEtatMasse = (p: EtatProposition): string => `chat.masse.etat.${estInterrompue(p) ? 'interrompue' : estArretee(p) ? 'arretee' : p.statut}`

type SousEnveloppesAffichees = Extract<ValeurAfficheeApi, { genre: 'sous_enveloppes' }>
type RunAffiche = Extract<ValeurAfficheeApi, { genre: 'run' }>
const TRIMESTRE = /^\d{4}-T[1-4]$/
const estTexte = (v: unknown): v is string => typeof v === 'string'

const sousEnveloppes = (l: readonly unknown[]): SousEnveloppesAffichees['lignes'] => l.map((x) => x as SousEnveloppesAffichees['lignes'][number])

/** Une valeur normalisée de la consigne, rendue comme une valeur « affichée » du serveur (codes, euros, trimestres) pour réutiliser `lignesValeur`. */
const valeurAffichee = (v: ValeurNormaliseeApi): ValeurAfficheeApi => {
  if (v === null) return { genre: 'vide' }
  if (typeof v === 'string') return TRIMESTRE.test(v) ? { genre: 'trimestre', trimestre: v } : { genre: 'code', code: v }
  if (typeof v === 'number') return { genre: 'nombre', nombre: v }
  if (typeof v === 'boolean') return { genre: 'code', code: String(v) }
  if (Array.isArray(v)) {
    const liste: readonly unknown[] = v
    return liste.every(estTexte) ? { genre: 'codes', codes: liste } : { genre: 'sous_enveloppes', lignes: sousEnveloppes(liste), total: 0 }
  }
  const o = v as Readonly<Record<string, unknown>>
  if ('annuel' in o) return { genre: 'run', annuel: Number(o['annuel']), nature: o['nature'] as RunAffiche['nature'], debut: o['debut'] as RunAffiche['debut'] }
  return { genre: 'sous_enveloppes', lignes: sousEnveloppes(Array.isArray(o['lignes']) ? (o['lignes'] as readonly unknown[]) : []), total: 0 }
}

/** Valeur fixe de la consigne en texte (une ou plusieurs lignes jointes par la virgule de l'i18n). */
export const texteValeurConsigne = (v: ValeurNormaliseeApi, champ: string, type: string, f: FormateurSaisie): string =>
  lignesValeur(valeurAffichee(v), champ, type, f).join(f.t('chat.masse.filtres_separateur'))

/** La consigne en clair : « Priorité → P2 », « Sous-enveloppes (capex) : +10 % », « Démarrage : décalé de 1 trimestre ». */
export const texteConsigne = (c: ConsigneChampApi, type: string, f: FormateurMasse): string => {
  const champ = libelleChampSaisie(c.champ, f)
  const r = c.regle
  if (r.genre === 'valeur') return f.t('chat.masse.consigne.valeur', { champ, valeur: texteValeurConsigne(c.valeur, c.champ, type, f) })
  if (r.genre === 'decalage') return f.tp('chat.masse.consigne.decalage', { champ, n: f.n(r.trimestres, 'entier') }, Math.abs(r.trimestres))
  const pct = f.n(r.pct / 100, 'variation_pourcent')
  const nature = r.nature !== null && r.nature !== 'toutes' && f.te(`budget.nature.${r.nature}`) ? f.t(`budget.nature.${r.nature}`) : null
  return nature === null ? f.t('chat.masse.consigne.pourcentage', { champ, pct }) : f.t('chat.masse.consigne.pourcentage_nature', { champ, nature, pct })
}

/** L'origine d'un segment (UX-E13-L4) ; nulle pour une masse depuis une source (UX-E13-L5), que la branche front de L5 rend par son propre résumé. */
export const segmentDeMasse = (m: MasseVueApi): Extract<MasseVueApi['origine'], { genre: 'segment' }> | null => (m.origine.genre === 'segment' ? m.origine : null)

/** Le segment dit en clair : « Initiatives · portefeuille Omnicanal, statut En instruction · 37 lignes ». */
export const texteSegment = (m: MasseVueApi, f: FormateurMasse): string => {
  const s = segmentDeMasse(m)?.segment
  if (s === undefined) return ''
  const type = f.te(`fiche.type_pluriel.${s.type}`) ? f.t(`fiche.type_pluriel.${s.type}`) : f.t(`fiche.type.${s.type}`)
  const dits: readonly (readonly [string, string])[] = [...Object.entries(s.filtres), ...(s.statut === null ? [] : [['statut', s.statut] as const])]
  const filtres = dits.map(([k, v]) => f.t('chat.masse.filtre_segment', { champ: libelleChampSaisie(k, f).toLocaleLowerCase('fr'), valeur: texteCode(k, s.type, v, f) })).join(f.t('chat.masse.filtres_separateur'))
  const n = m.comptes.lignes
  if (dits.length > 0) return f.tp('chat.masse.segment', { type, filtres, n: f.n(n, 'entier') }, n)
  return s.origine === 'liste' ? f.tp('chat.masse.segment_liste', { type, n: f.n(n, 'entier') }, n) : f.t('chat.masse.segment_tous', { type, n: f.n(n, 'entier') })
}

/** Le total de l'aperçu : « 37 lignes · 25 modifiées · 8 inchangées · 4 refusées » (nombres du serveur). */
export const texteTotal = (m: MasseVueApi, f: FormateurSaisie): string =>
  f.t('chat.masse.total', { lignes: f.n(m.comptes.lignes, 'entier'), modifiees: f.n(m.comptes.modifiees, 'entier'), inchangees: f.n(m.comptes.inchangees, 'entier'), refusees: f.n(m.comptes.refusees, 'entier') })

/** Le bilan d'après le « oui » : « 24 modifiées · 8 inchangées · 1 en conflit · 0 en échec · 4 refusées à l'aperçu ». */
export const texteBilan = (m: MasseVueApi, f: FormateurSaisie): string | null => {
  const b = m.bilan
  if (b === null) return null
  return f.t('chat.masse.bilan', { appliquees: f.n(b.appliquees, 'entier'), inchangees: f.n(b.inchangees, 'entier'), conflits: f.n(b.conflits, 'entier'), echecs: f.n(b.echecs, 'entier'), refusees: f.n(b.refusees, 'entier') })
}

/** Les informations de la carte hors celles qui redisent la consigne (elle est déjà écrite en clair sous le segment). */
export const infosMasse = (m: MasseVueApi): readonly SignalSaisieApi[] => m.infos.filter((s) => !s.code.startsWith('consigne_'))

export type ChoixFiltre = { cle: 'toutes' | ClasseLigneMasseApi; libelle: string }

/** Les boutons du filtre, avec les effectifs du serveur : toutes, modifiées, inchangées, refusées ; après le « oui », aussi « en échec ou en conflit » (et « non tentées » s'il y en a). */
export const choixFiltre = (m: MasseVueApi, phase: PhaseMasse, f: FormateurSaisie): readonly ChoixFiltre[] => {
  const cles: ('toutes' | ClasseLigneMasseApi)[] = ['toutes', 'modifiee', 'inchangee', 'refusee']
  if (phase !== 'apercu') cles.push('echec')
  if (m.effectifs.non_tentee > 0) cles.push('non_tentee')
  return cles.map((cle) => ({ cle, libelle: f.t('chat.masse.filtre_effectif', { libelle: f.t(`chat.masse.filtre.${cle}`), n: f.n(m.effectifs[cle], 'entier') }) }))
}

/** Pastille et raison d'une ligne : ce qu'elle est devenue à la confirmation (`bilan`), sinon son issue à l'aperçu. */
export type PastilleLigne = { libelle: string; couleur: CouleurStatut; raison: string }

export const pastilleLigne = (l: LigneMasseApi, f: FormateurSaisie): PastilleLigne => {
  const b = l.bilan
  if (b !== null) {
    switch (b.statut) {
      case 'appliquee': return { libelle: f.t('chat.masse.bilan_ligne.appliquee'), couleur: 'conforme', raison: '' }
      case 'inchangee': return { libelle: f.t('chat.masse.issue.inchangee'), couleur: 'brouillon', raison: l.motif === null ? f.t('chat.masse.bilan_ligne.inchangee') : f.t(`chat.masse.motif.${l.motif}`) }
      case 'conflit': return { libelle: f.t('chat.masse.statut_ligne.conflit'), couleur: 'attente', raison: f.t('chat.masse.bilan_ligne.conflit') }
      case 'echec': return { libelle: f.t('chat.masse.statut_ligne.echec'), couleur: 'ecart', raison: f.t('chat.masse.bilan_ligne.echec', { raison: raisonEchec(b.erreur, f) }) }
      case 'non_tentee': return { libelle: f.t('chat.masse.bilan_ligne.non_tentee'), couleur: 'brouillon', raison: '' }
    }
  }
  if (l.issue === 'refusee') return { libelle: f.t('chat.masse.issue.refusee'), couleur: 'ecart', raison: l.raison === null ? '' : f.t(`chat.masse.raison.${l.raison}`) }
  if (l.issue === 'inchangee') return { libelle: f.t('chat.masse.issue.inchangee'), couleur: 'brouillon', raison: l.motif === null ? '' : f.t(`chat.masse.motif.${l.motif}`) }
  return { libelle: f.t('chat.masse.issue.modifiee'), couleur: 'conforme', raison: '' }
}

/** Montrer « avant → après » (ligne à écrire ou non appliquée), « avant » seul (refusée) ou « avant » discret (déjà à la valeur). */
export const modeValeur = (l: LigneMasseApi): 'avant_apres' | 'avant' | 'discret' => {
  if (l.issue === 'refusee') return 'avant'
  return l.issue === 'inchangee' || l.bilan?.statut === 'inchangee' ? 'discret' : 'avant_apres'
}

/** « Terminé : 24 modifiées, 8 inchangées, 1 non appliquée » : les non appliquées sont le total servi par le serveur (`nonAppliquees`), jamais une somme faite ici. */
export const texteResultatMasse = (m: MasseVueApi, f: FormateurSaisie): string | null => {
  const b = m.bilan
  if (b === null) return null
  return f.t('chat.resultat.masse', { appliquees: f.n(b.appliquees, 'entier'), inchangees: f.n(b.inchangees, 'entier'), nonAppliquees: f.n(b.nonAppliquees, 'entier') })
}
