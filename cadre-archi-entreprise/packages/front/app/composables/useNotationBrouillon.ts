import { computed, onBeforeUnmount, reactive, ref, watch, type Ref } from 'vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { NIVEAUX_CRITERE, type ApercuNotation, type Axe, type CritereSaisi, type Criticite, type OngletNotationApi } from '~/utils/notation'

/**
 * Brouillon de l'onglet Notation (UX-E10-F08, LLD N9-7) : la saisie reste locale ; chaque changement relance l'aperçu serveur
 * (`GET applications/:id/notation/apercu`, sans écriture), le dernier appel gagne. « Enregistrer » envoie toute la saisie en une seule
 * commande (`noterApplication`, audit L4 M2) : le serveur revalide tout, calcule la proposée sur les critères envoyés et écrit une fois,
 * ou rien. Tant qu'un aperçu est attendu ou en erreur, `apercuAJour` est faux (le bouton reste désactivé) ; un clic qui arrive avant
 * l'aperçu l'attend d'abord (M1). Le front ne calcule rien : notes, options, choix, TIME et priorité viennent du serveur.
 */
export type Brouillon = {
  criticite: Criticite
  utilisateurs: string
  criteres: Record<CritereSaisi, string>
  architecte: string
  familles: Record<string, string>
  sante: string
  adequation: string
  motifs: Record<Axe, string>
}

const CRITERES = Object.keys(NIVEAUX_CRITERE) as CritereSaisi[]
const DELAI_APERCU = 250
/** Espaces de groupement (insécables compris) retirés d'un nombre saisi : « 1 400 » se lit 1400. */
const ESPACES = new RegExp('[\\s\\u00a0\\u202f]', 'g')

export const brouillonDe = (lu: OngletNotationApi): Brouillon => ({
  criticite: lu.application.criticite,
  utilisateurs: lu.notation.nombreUtilisateurs === null ? '' : String(lu.notation.nombreUtilisateurs.valeur),
  criteres: Object.fromEntries(CRITERES.map((c) => [c, lu.notation.criteres[c]?.valeur ?? ''])) as Record<CritereSaisi, string>,
  architecte: lu.architecture.architecte === null ? '' : String(lu.architecture.architecte.note),
  familles: Object.fromEntries(lu.architecture.cibles.map((c) => [c, lu.architecture.familles?.avis.find((a) => a.cible === c)?.avis ?? ''])),
  sante: lu.choix.sante ?? '',
  adequation: lu.choix.adequation ?? '',
  motifs: { sante: lu.notation.sante.motif ?? '', adequation: lu.notation.adequation.motif ?? '' },
})

/** Paramètres de l'aperçu : la saisie entière (une valeur égale à l'enregistrée garde sa trace côté serveur). */
export const parametresApercu = (b: Brouillon): string => {
  const p = new URLSearchParams()
  for (const c of CRITERES) p.set(c, b.criteres[c])
  p.set('utilisateurs', b.utilisateurs.replace(ESPACES, ''))
  p.set('architecte', b.architecte)
  const familles = Object.entries(b.familles).map(([cible, avis]) => `${cible}:${avis}`).join(',')
  if (familles !== '') p.set('familles', familles)
  p.set('sante', b.sante)
  p.set('adequation', b.adequation)
  return p.toString()
}

export const useNotationBrouillon = (lu: Ref<OngletNotationApi | null>) => {
  const api = useApi()
  const brouillon = reactive<Brouillon>({ criticite: 'basse', utilisateurs: '', criteres: { dette: '', stabilite: '', completude: '', satisfaction: '', contournements: '' }, architecte: '', familles: {}, sante: '', adequation: '', motifs: { sante: '', adequation: '' } })
  const initial = ref<string>('')
  const apercu = ref<ApercuNotation | null>(null)
  const { erreur: erreurApercu, dire: direApercu } = useEnvoi()
  const enregistrement = useEnvoi()
  let numero = 0
  let minuteur: ReturnType<typeof setTimeout> | undefined
  /** Un aperçu est programmé ou en cours : l'affiché ne suit pas encore la saisie. */
  const attendu = ref(false)
  const apercuAJour = computed(() => !attendu.value && erreurApercu.value === '')

  const reinitialiser = (): void => {
    const l = lu.value
    if (l === null) return
    Object.assign(brouillon, brouillonDe(l))
    initial.value = JSON.stringify(brouillonDe(l))
    apercu.value = l.apercu
    erreurApercu.value = ''
    attendu.value = false
  }
  watch(lu, reinitialiser, { immediate: true })
  const modifie = computed(() => initial.value !== '' && JSON.stringify(brouillon) !== initial.value)

  const relancer = async (): Promise<void> => {
    const l = lu.value
    if (l === null) return
    numero += 1
    const moi = numero
    try {
      const r = await api.lire<ApercuNotation>(`applications/${encodeURIComponent(l.application.id)}/notation/apercu?${parametresApercu(brouillon)}`)
      if (moi !== numero) return
      apercu.value = r
      erreurApercu.value = ''
    } catch (e) {
      if (moi === numero) direApercu(e)
    } finally {
      if (moi === numero) attendu.value = false
    }
  }
  watch(() => JSON.stringify(brouillon), () => {
    if (!modifie.value) {
      if (lu.value !== null) apercu.value = lu.value.apercu
      clearTimeout(minuteur)
      numero += 1
      attendu.value = false
      erreurApercu.value = ''
      return
    }
    clearTimeout(minuteur)
    attendu.value = true
    minuteur = setTimeout(() => void relancer(), DELAI_APERCU)
  })
  onBeforeUnmount(() => clearTimeout(minuteur))

  /** Corps de `noterApplication` : toute la saisie ; le serveur ne réécrit que ce qui change et garde la trace du reste. */
  const corps = (id: string) => {
    const utilisateurs = brouillon.utilisateurs.replace(ESPACES, '')
    const familles = Object.entries(brouillon.familles).map(([cible, avis]) => ({ cible, avis: avis === '' ? null : avis }))
    const axe = (a: Axe) => ({ choix: brouillon[a] === '' ? null : brouillon[a], motif: brouillon.motifs[a].trim() === '' ? null : brouillon.motifs[a].trim() })
    return {
      id,
      criticite: brouillon.criticite,
      nombreUtilisateurs: utilisateurs === '' ? null : Number(utilisateurs),
      criteres: Object.fromEntries(CRITERES.map((c) => [c, brouillon.criteres[c] === '' ? null : brouillon.criteres[c]])),
      architecte: brouillon.architecte === '' ? null : Number(brouillon.architecte),
      ...(familles.length > 0 ? { familles } : {}),
      sante: axe('sante'),
      adequation: axe('adequation'),
    }
  }

  /** Attend l'aperçu de la saisie en cours (M1), puis envoie une seule commande ; rend `true` si elle est écrite. */
  const enregistrer = async (): Promise<boolean> => {
    const l = lu.value
    if (l === null) return false
    if (attendu.value) {
      clearTimeout(minuteur)
      await relancer()
    }
    if (!apercuAJour.value) return false
    return enregistrement.executer(() => api.ecrire('commandes/noterApplication', 'POST', corps(l.application.id)))
  }

  return { brouillon, apercu, apercuAJour, modifie, erreurApercu, enregistrer, annuler: reinitialiser, envoi: enregistrement.envoi, erreur: enregistrement.erreur }
}
