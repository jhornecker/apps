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
  /** « Pourquoi ce niveau ? » d'une règle (facultatif), écrit à la sortie du champ. */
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
const CHAMPS_CONFORMITE = ['verdicts', 'raisons', 'explications', 'familles', 'globale'] as const
const VIDE_CONFORMITE = { verdicts: {}, raisons: {}, explications: {}, familles: {}, globale: { note: '', motif: '' } }
export type EtatLigne = { etat: 'enregistre' | 'erreur'; message: string }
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

/** Saisie à envoyer par « Enregistrer » : les critères (tous, une valeur égale à l'enregistrée garde sa trace côté serveur). */
export const saisieAdequationDe = (b: BrouillonAdequation, _avant: BrouillonAdequation, volet: Volet): SaisieFonctionnelleApi & SaisieTechniqueApi => {
  const criteres = Object.fromEntries(CRITERES[volet].map((c) => [c, nul(b.criteres[c] ?? '')]))
  if (volet === 'fonctionnelle') {
    const utilisateurs = b.utilisateurs.replace(ESPACES, '')
    return { criticite: b.criticite, nombreUtilisateurs: utilisateurs === '' ? null : Number(utilisateurs), criteres }
  }
  // Verdicts, niveaux de famille et note globale s'écrivent au clic (`useAdequationBrouillon().ecrire*`) : ils ne passent plus par « Enregistrer ».
  const saisie: SaisieTechniqueApi = { criteres }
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

  /** Relecture après une écriture au clic : seule la conformité est reprise du serveur, la saisie en cours (critères, avis, retenue) est gardée. */
  let fusion = false
  const reinitialiser = (): void => {
    const l = lu.value
    if (l === null) return
    const b = brouillonAdequationDe(l, volet.value)
    if (fusion) {
      fusion = false
      for (const k of CHAMPS_CONFORMITE) {
        ;(brouillon as Record<string, unknown>)[k] = JSON.parse(JSON.stringify(b[k])) as unknown
        ;(initial.value as Record<string, unknown>)[k] = JSON.parse(JSON.stringify(b[k])) as unknown
      }
      apercu.value = l
      erreurApercu.value = ''
      attendu.value = false
      if (calculModifie.value) void relancer()
      return
    }
    Object.assign(brouillon, JSON.parse(JSON.stringify(b)) as BrouillonAdequation)
    initial.value = b
    apercu.value = l
    erreurApercu.value = ''
    attendu.value = false
  }
  watch(lu, reinitialiser, { immediate: true })
  /** Ce qui change l'aperçu et l'écriture ; ni l'avis (aucun calcul) ni la conformité (écrite au clic) n'y entrent. */
  const sansAvis = (b: BrouillonAdequation): string => JSON.stringify({ ...b, avis: '', ...VIDE_CONFORMITE })
  const modifie = computed(() => JSON.stringify({ ...brouillon, ...VIDE_CONFORMITE }) !== JSON.stringify({ ...initial.value, ...VIDE_CONFORMITE }))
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

  /**
   * Écriture au clic (UX-E19, 18 déc.) : une commande par geste, sans avis général, jamais deux en même temps (les clics rapides s'enchaînent dans l'ordre, le dernier gagne).
   * La ligne montre le geste tout de suite ; si le serveur refuse, elle revient à sa valeur d'avant et porte l'erreur. La cascade (familles, note globale, dates) est relue du serveur.
   */
  const lignes = reactive<Record<string, EtatLigne>>({})
  const ecriture = useEnvoi()
  let file: Promise<unknown> = Promise.resolve()
  let enAttente = 0
  let minuteurLigne: Record<string, ReturnType<typeof setTimeout>> = {}
  const noter = (cle: string, etat: EtatLigne | null): void => {
    clearTimeout(minuteurLigne[cle])
    if (etat === null) { Reflect.deleteProperty(lignes, cle); return }
    lignes[cle] = etat
    if (etat.etat === 'enregistre') minuteurLigne[cle] = setTimeout(() => { Reflect.deleteProperty(lignes, cle) }, 2500)
  }
  const ecrireAuClic = (cle: string, saisie: Pick<SaisieTechniqueApi, 'verdicts' | 'familles' | 'globale'>, poser: () => void, restaurer: () => void, acquitter: () => void): Promise<boolean> => {
    if (lu.value === null) return Promise.resolve(false)
    poser()
    noter(cle, null)
    enAttente += 1
    const tour = file.then(async (): Promise<boolean> => {
      try {
        await api.noterAdequationTechnique({ id: id.value, ...saisie })
        acquitter()
        noter(cle, { etat: 'enregistre', message: '' })
        return true
      } catch (e) {
        restaurer()
        noter(cle, { etat: 'erreur', message: ecriture.traduire(e) })
        return false
      }
    })
    file = tour
    return tour.then(async (ok) => {
      enAttente -= 1
      // Relecture une fois la file vide : la cascade et la date de l'onglet viennent du serveur.
      if (enAttente === 0 && ok) {
        try {
          const frais = await api.lireAdequationTechnique({ id: id.value })
          if (enAttente === 0) { fusion = true; lu.value = frais }
        } catch { /* la ligne reste écrite ; la relecture se refera au prochain geste */ }
      }
      return ok
    })
  }
  const copie = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T
  /** Verdict d'une règle (`''` : retiré) ; `raison` pour un N/A. */
  const ecrireVerdict = (regle: string, niveau: NiveauConformiteApi | '', raison = ''): Promise<boolean> => {
    const avant = { niveau: brouillon.verdicts[regle] ?? '', raison: brouillon.raisons[regle] ?? '' }
    const apres = { niveau, raison: niveau === 'non_applicable' ? raison.trim() : '' }
    return ecrireAuClic(`regle:${regle}`,
      { verdicts: [{ regle, niveau: niveau === '' ? null : niveau, ...(niveau === 'non_applicable' ? { raison: texteOuNul(raison) } : {}) }] },
      () => { brouillon.verdicts[regle] = niveau; brouillon.raisons[regle] = apres.raison },
      () => { brouillon.verdicts[regle] = avant.niveau; brouillon.raisons[regle] = avant.raison },
      () => { initial.value.verdicts[regle] = niveau; initial.value.raisons[regle] = apres.raison })
  }
  /** « Pourquoi ce niveau ? » : écrit à la sortie du champ, seulement s'il a changé et que la règle porte un niveau. */
  const ecrireExplication = (regle: string): Promise<boolean> => {
    const niveau = brouillon.verdicts[regle] ?? ''
    const texte = brouillon.explications[regle] ?? ''
    const avant = initial.value.explications[regle] ?? ''
    if (niveau === '' || texte.trim() === avant.trim()) return Promise.resolve(true)
    return ecrireAuClic(`regle:${regle}`,
      { verdicts: [{ regle, niveau, explication: texteOuNul(texte) }] },
      () => {},
      () => { brouillon.explications[regle] = avant },
      () => { initial.value.explications[regle] = texte.trim() })
  }
  /** Niveau forcé d'une famille (`''` : on suit le calcul) et son motif. */
  const ecrireFamille = (famille: string, niveau: NiveauConformiteApi | '', motif = ''): Promise<boolean> => {
    const avant: { niveau: NiveauConformiteApi | ''; motif: string } = copie(brouillon.familles[famille] ?? { niveau: '', motif: '' })
    const apres: { niveau: NiveauConformiteApi | ''; motif: string } = { niveau, motif: niveau === '' ? '' : motif.trim() }
    return ecrireAuClic(`famille:${famille}`,
      { familles: [{ famille, niveau: niveau === '' ? null : niveau, motif: texteOuNul(apres.motif) }] },
      () => { brouillon.familles[famille] = copie(apres) },
      () => { brouillon.familles[famille] = avant },
      () => { initial.value.familles[famille] = copie(apres) })
  }
  /** Note globale forcée (`''` : on suit le calcul) et son motif. */
  const ecrireGlobale = (note: string, motif = ''): Promise<boolean> => {
    const avant = copie(brouillon.globale)
    const apres = { note, motif: note === '' ? '' : motif.trim() }
    return ecrireAuClic('globale',
      { globale: { note: note === '' ? null : Number(note), motif: texteOuNul(apres.motif) } },
      () => { brouillon.globale = copie(apres) },
      () => { brouillon.globale = avant },
      () => { initial.value.globale = copie(apres) })
  }
  onBeforeUnmount(() => { for (const m of Object.values(minuteurLigne)) clearTimeout(m); minuteurLigne = {} })

  return {
    brouillon, apercu, apercuAJour, modifie, erreurApercu, enregistrer, annuler: reinitialiser, envoi: enregistrement.envoi, erreur: enregistrement.erreur,
    conformite: { lignes, ecrireVerdict, ecrireExplication, ecrireFamille, ecrireGlobale },
  }
}
