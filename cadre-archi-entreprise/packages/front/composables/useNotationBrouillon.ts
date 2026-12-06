import { computed, onBeforeUnmount, reactive, ref, watch, type Ref } from 'vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { NIVEAUX_CRITERE, type ApercuNotation, type Axe, type CritereSaisi, type Criticite, type OngletNotationApi } from '~/utils/notation'

/**
 * Brouillon de l'onglet Notation (UX-E10-F08, LLD N9-7) : la saisie reste locale ; chaque changement relance l'aperçu serveur
 * (`GET applications/:id/notation/apercu`, sans écriture), le dernier appel gagne. « Enregistrer » enchaîne les commandes existantes
 * (criticité, critères, note de l'architecte, avis par famille, notes retenues) dans cet ordre : la note retenue se revalide sur les
 * critères enregistrés. Le front ne calcule rien : notes, options, choix, TIME et priorité viennent de l'aperçu.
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

  const reinitialiser = (): void => {
    const l = lu.value
    if (l === null) return
    Object.assign(brouillon, brouillonDe(l))
    initial.value = JSON.stringify(brouillonDe(l))
    apercu.value = l.apercu
    erreurApercu.value = ''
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
    }
  }
  watch(() => JSON.stringify(brouillon), () => {
    if (!modifie.value) {
      if (lu.value !== null) apercu.value = lu.value.apercu
      numero += 1
      return
    }
    clearTimeout(minuteur)
    minuteur = setTimeout(() => void relancer(), DELAI_APERCU)
  })
  onBeforeUnmount(() => clearTimeout(minuteur))

  /** Enchaîne les commandes de ce qui a changé ; rend `true` si tout est écrit. */
  const enregistrer = async (): Promise<boolean> => {
    const l = lu.value
    const a = apercu.value
    if (l === null || a === null) return false
    const avant = brouillonDe(l)
    const id = l.application.id
    return enregistrement.executer(async () => {
      if (brouillon.criticite !== avant.criticite) await api.ecrire('commandes/mettreAJourApplication', 'POST', { id, criticite: brouillon.criticite })
      const criteres = Object.fromEntries(CRITERES.filter((c) => brouillon.criteres[c] !== avant.criteres[c]).map((c) => [c, brouillon.criteres[c] === '' ? null : brouillon.criteres[c]]))
      const utilisateurs = brouillon.utilisateurs.replace(ESPACES, '')
      const changeUtilisateurs = utilisateurs !== avant.utilisateurs
      if (Object.keys(criteres).length > 0 || changeUtilisateurs) {
        await api.ecrire('commandes/renseignerCriteres', 'POST', { id, ...(Object.keys(criteres).length > 0 ? { criteres } : {}), ...(changeUtilisateurs ? { nombreUtilisateurs: utilisateurs === '' ? null : Number(utilisateurs) } : {}) })
      }
      if (brouillon.architecte !== avant.architecte) {
        await api.ecrire('commandes/noterArchitecture', 'POST', { id, note: brouillon.architecte === '' ? null : Number(brouillon.architecte), commentaire: l.architecture.architecte?.commentaire ?? null })
      }
      const avis = Object.keys(brouillon.familles).filter((c) => brouillon.familles[c] !== avant.familles[c]).map((cible) => ({ cible, avis: brouillon.familles[cible] === '' ? null : brouillon.familles[cible] }))
      if (avis.length > 0) await api.ecrire('commandes/evaluerFamilles', 'POST', { id, avis })
      const retenues: Partial<Record<Axe, unknown>> = {}
      for (const axe of ['sante', 'adequation'] as const) {
        const choix = a[axe].choix
        const lue = l.notation[axe]
        const change = brouillon[axe] !== avant[axe] || brouillon.motifs[axe] !== avant.motifs[axe] || choix?.note !== (lue.retenue ?? undefined) || choix?.mode !== (lue.mode ?? undefined)
        if (!change) continue
        if (choix === null) {
          if (lue.retenue !== null) retenues[axe] = null
          continue
        }
        retenues[axe] = { mode: choix.mode, ...(choix.mode === 'proposee' ? {} : { note: choix.note }), motif: choix.mode === 'forcee' && brouillon.motifs[axe].trim() !== '' ? brouillon.motifs[axe].trim() : null }
      }
      if (Object.keys(retenues).length > 0) await api.ecrire('commandes/retenirNotes', 'POST', { id, ...retenues })
    })
  }

  return { brouillon, apercu, modifie, erreurApercu, enregistrer, annuler: reinitialiser, envoi: enregistrement.envoi, erreur: enregistrement.erreur }
}
