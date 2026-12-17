import { useApiNotation } from '~/api/notation'
import { computed, onBeforeUnmount, reactive, ref, watch, type Ref } from 'vue'
import type {
  AdequationFonctionnelleApi, AdequationTechniqueApi, NiveauConformiteApi, SaisieFonctionnelleApi, SaisieTechniqueApi,
} from '~/api/adequation.types'
import { useEnvoi } from '~/composables/useEnvoi'
import type { Criticite } from '~/utils/notation'

/**
 * Brouillon d'un onglet d'adéquation (UX-E19) : la saisie reste locale ; chaque changement relance l'aperçu du serveur
 * (`apercuAdequation*`, sans écriture, le dernier appel gagne) qui rend la note proposée, la cascade de conformité et les refus éventuels.
 * « Enregistrer » envoie une seule commande (`noterAdequation*`) : seuls les champs changés partent, le serveur revalide tout, écrit une fois ou rien.
 * Le front ne calcule rien : notes, niveaux de famille, note globale et état viennent du serveur.
 */
export type Volet = 'fonctionnelle' | 'technique'
export type LuAdequation = AdequationFonctionnelleApi | AdequationTechniqueApi
export type BrouillonAdequation = {
  criticite: Criticite
  utilisateurs: string
  criteres: Record<string, string>
  /** Niveau par règle, `''` : non notée. */
  verdicts: Record<string, NiveauConformiteApi | ''>
  /** Raison d'un « non applicable » (obligatoire pour ce niveau). */
  raisons: Record<string, string>
  /** Phrase d'explication d'un « moyennement conforme » ou « non conforme » (facultative). */
  explications: Record<string, string>
  /** Niveau saisi par famille, `''` : on suit le calcul. */
  familles: Record<string, { niveau: NiveauConformiteApi | ''; motif: string }>
  /** Note globale saisie, `''` : on suit le calcul. */
  globale: { note: string; motif: string }
  retenue: string
  motifRetenue: string
  avis: string
}

const DELAI_APERCU = 250
const CRITERES: Record<Volet, readonly string[]> = { fonctionnelle: ['completude', 'satisfaction', 'contournements'], technique: ['dette', 'stabilite'] }
/** Espaces de groupement (insécables compris) retirés d'un nombre saisi : « 1 400 » se lit 1400. */
const ESPACES = new RegExp('[\\s\\u00a0\\u202f]', 'g')

const estTechnique = (lu: LuAdequation): lu is AdequationTechniqueApi => 'conformite' in lu

/** Valeur du sélecteur « Retenue » : une note saisie égale à la proposée se range sous l'option « = proposée ». */
const retenueCourante = (lu: LuAdequation): string => {
  if (lu.choix === null || lu.choix === undefined) return ''
  const options = lu.apercu.options
  if (options.some((o) => o.valeur === lu.choix)) return lu.choix
  return options.find((o) => String(o.note) === lu.choix)?.valeur ?? lu.choix
}

export const brouillonAdequationDe = (lu: LuAdequation, volet: Volet): BrouillonAdequation => {
  const b: BrouillonAdequation = {
    criticite: lu.application.criticite,
    utilisateurs: !estTechnique(lu) && lu.utilisateurs !== null ? String(lu.utilisateurs) : '',
    criteres: Object.fromEntries(CRITERES[volet].map((c) => [c, (lu.criteres as Record<string, { valeur: string } | null>)[c]?.valeur ?? ''])),
    verdicts: {}, raisons: {}, explications: {}, familles: {}, globale: { note: '', motif: '' },
    retenue: retenueCourante(lu), motifRetenue: '', avis: lu.avis?.texte ?? '',
  }
  if (estTechnique(lu)) {
    for (const f of lu.conformite.familles) {
      b.familles[f.famille] = { niveau: f.saisie?.niveau ?? '', motif: f.saisie?.motif ?? '' }
      for (const r of f.regles) {
        b.verdicts[r.id] = r.verdict?.niveau ?? ''
        b.raisons[r.id] = r.verdict?.raison ?? ''
        b.explications[r.id] = r.verdict?.explication ?? ''
      }
    }
    b.globale = { note: lu.conformite.globale === null ? '' : String(lu.conformite.globale.note), motif: lu.conformite.globale?.motif ?? '' }
  }
  return b
}

const nul = (v: string): string | null => (v === '' ? null : v)
const texteOuNul = (v: string): string | null => (v.trim() === '' ? null : v.trim())

/** Saisie à envoyer : les champs changés seulement (critères : tous, une valeur égale à l'enregistrée garde sa trace côté serveur). */
export const saisieAdequationDe = (b: BrouillonAdequation, avant: BrouillonAdequation, volet: Volet): SaisieFonctionnelleApi & SaisieTechniqueApi => {
  const criteres = Object.fromEntries(CRITERES[volet].map((c) => [c, nul(b.criteres[c] ?? '')]))
  if (volet === 'fonctionnelle') {
    const utilisateurs = b.utilisateurs.replace(ESPACES, '')
    return { criticite: b.criticite, nombreUtilisateurs: utilisateurs === '' ? null : Number(utilisateurs), criteres }
  }
  const saisie: SaisieTechniqueApi = { criteres }
  const explicable = (r: string): boolean => b.verdicts[r] === 'moyennement_conforme' || b.verdicts[r] === 'non_conforme'
  const verdicts = Object.keys(b.verdicts)
    .filter((r) => b.verdicts[r] !== avant.verdicts[r] || (b.verdicts[r] === 'non_applicable' && b.raisons[r] !== avant.raisons[r]) || (explicable(r) && b.explications[r] !== avant.explications[r]))
    .map((regle) => ({
      regle, niveau: nul(b.verdicts[regle] ?? ''),
      ...(b.verdicts[regle] === 'non_applicable' ? { raison: texteOuNul(b.raisons[regle] ?? '') } : {}),
      ...(explicable(regle) ? { explication: texteOuNul(b.explications[regle] ?? '') } : {}),
    }))
  if (verdicts.length > 0) saisie.verdicts = verdicts as NonNullable<SaisieTechniqueApi['verdicts']>
  const familles = Object.keys(b.familles)
    .filter((f) => JSON.stringify(b.familles[f]) !== JSON.stringify(avant.familles[f]))
    .map((famille) => ({ famille, niveau: nul(b.familles[famille]?.niveau ?? ''), motif: texteOuNul(b.familles[famille]?.motif ?? '') }))
  if (familles.length > 0) saisie.familles = familles as NonNullable<SaisieTechniqueApi['familles']>
  if (JSON.stringify(b.globale) !== JSON.stringify(avant.globale)) saisie.globale = { note: b.globale.note === '' ? null : Number(b.globale.note), motif: texteOuNul(b.globale.motif) }
  return saisie
}

export const useAdequationBrouillon = (id: Ref<string>, volet: Ref<Volet>, lu: Ref<LuAdequation | null>) => {
  const api = useApiNotation()
  const vide = (): BrouillonAdequation => ({ criticite: 'basse', utilisateurs: '', criteres: {}, verdicts: {}, raisons: {}, explications: {}, familles: {}, globale: { note: '', motif: '' }, retenue: '', motifRetenue: '', avis: '' })
  const brouillon = reactive<BrouillonAdequation>(vide())
  const initial = ref<BrouillonAdequation>(vide())
  const apercu = ref<LuAdequation | null>(null)
  const { erreur: erreurApercu, dire: direApercu } = useEnvoi()
  const enregistrement = useEnvoi()
  let numero = 0
  let minuteur: ReturnType<typeof setTimeout> | undefined
  const attendu = ref(false)
  const apercuAJour = computed(() => !attendu.value && erreurApercu.value === '')

  const reinitialiser = (): void => {
    const l = lu.value
    if (l === null) return
    const b = brouillonAdequationDe(l, volet.value)
    Object.assign(brouillon, JSON.parse(JSON.stringify(b)) as BrouillonAdequation)
    initial.value = b
    apercu.value = l
    erreurApercu.value = ''
    attendu.value = false
  }
  watch(lu, reinitialiser, { immediate: true })
  /** Ce qui change l'aperçu et l'écriture ; l'avis n'y entre pas (il ne change aucun calcul). */
  const sansAvis = (b: BrouillonAdequation): string => JSON.stringify({ ...b, avis: '' })
  const modifie = computed(() => JSON.stringify(brouillon) !== JSON.stringify(initial.value))
  const calculModifie = computed(() => sansAvis(brouillon) !== sansAvis(initial.value))

  const relancer = async (): Promise<void> => {
    const l = lu.value
    if (l === null) return
    numero += 1
    const moi = numero
    try {
      const saisie = saisieAdequationDe(brouillon, initial.value, volet.value)
      const r = volet.value === 'fonctionnelle'
        ? await api.apercuAdequationFonctionnelle({ id: id.value, ...saisie })
        : await api.apercuAdequationTechnique({ id: id.value, ...saisie })
      if (moi !== numero) return
      apercu.value = r
      erreurApercu.value = ''
    } catch (e) {
      if (moi === numero) direApercu(e)
    } finally {
      if (moi === numero) attendu.value = false
    }
  }
  watch(() => sansAvis(brouillon), () => {
    clearTimeout(minuteur)
    if (!calculModifie.value) {
      if (lu.value !== null) apercu.value = lu.value
      numero += 1
      attendu.value = false
      erreurApercu.value = ''
      return
    }
    attendu.value = true
    minuteur = setTimeout(() => void relancer(), DELAI_APERCU)
  })
  onBeforeUnmount(() => clearTimeout(minuteur))

  /** Attend l'aperçu de la saisie en cours, puis envoie une seule commande ; rend `true` si elle est écrite. L'avis général est obligatoire (le serveur le refuse vide). */
  const enregistrer = async (): Promise<boolean> => {
    if (lu.value === null) return false
    if (attendu.value) {
      clearTimeout(minuteur)
      await relancer()
    }
    if (!apercuAJour.value) return false
    const saisie = saisieAdequationDe(brouillon, initial.value, volet.value)
    // La retenue n'est envoyée que si on y a touché : le motif enregistré d'une note forcée n'est pas relu par l'onglet et ne doit pas être effacé.
    const touche = brouillon.retenue !== initial.value.retenue || brouillon.motifRetenue !== initial.value.motifRetenue
    const retenue = touche ? { retenue: { choix: nul(brouillon.retenue), motif: texteOuNul(brouillon.motifRetenue) } } : {}
    return enregistrement.executer(() => volet.value === 'fonctionnelle'
      ? api.noterAdequationFonctionnelle({ id: id.value, avis: brouillon.avis, ...retenue, ...saisie })
      : api.noterAdequationTechnique({ id: id.value, avis: brouillon.avis, ...retenue, ...saisie }))
  }

  return { brouillon, apercu, apercuAJour, modifie, erreurApercu, enregistrer, annuler: reinitialiser, envoi: enregistrement.envoi, erreur: enregistrement.erreur }
}
