import { computed, ref } from 'vue'
import {
  aimanter, cadreDe, cleDe, contenuDe, copie, depuisSource, ecartApercu, emplacementLibre, erreursDe, miseEnPage, sansPositions, TYPES_PAR_NIVEAU,
  type ElementEdite, type EtatSchema, type RelationEditee,
} from '~/utils/editeur-schema'
import type { EcartApi, ModeEchangeApi, Niveau, PositionApi, PropositionImportApi, PropositionMiseEnPageApi, RelationApi, VueSchemaApi } from '~/utils/schemas'

export type Selection = { genre: 'boite'; cle: string } | { genre: 'flux'; index: number } | { genre: 'nouveau_flux'; de: string; vers: string } | null
export type Face = 'actuel' | 'cible'
/** Une face à enregistrer : sa révision est celle que l'éditeur a lue (le serveur refuse `conflit_version` si elle a changé depuis). */
export type FaceAEnregistrer = { face: Face; revision: number; contenu: ReturnType<typeof contenuDe> }
/** Demande de mise en page : le contenu courant, la consigne de l'architecte et la proposition précédente (« Autre proposition »). */
export type DemandeMiseEnPage = { contenu: ReturnType<typeof contenuDe>; consigne: string; precedente: PositionApi[] | null }
/**
 * Ce que l'éditeur demande à l'objet qu'il édite (initiative : commandes de l'initiative ; application : celles de l'application, `useSchemaApplication`).
 * L'enregistrement, lui, sort de l'éditeur par l'événement `enregistrer` : chaque écran l'écrit à sa façon.
 */
export type PortEditeurSchema = {
  proposerMiseEnPage: (d: DemandeMiseEnPage) => Promise<PropositionMiseEnPageApi>
  reconstruire: (e: { fichier: string; diapositive?: number; consigne?: string }) => Promise<PropositionImportApi>
}
type Instantane = { actuel: EtatSchema; cible: EtatSchema | null }

/**
 * État de l'éditeur de schéma : face actuelle et face cible (lues du serveur, enregistrables chacune avec sa révision), historique
 * annuler / rétablir, sélection, proposition de mise en page de l'assistant (aperçu à appliquer ou refuser, localement).
 * Les règles de cohérence immédiates sont dans `utils/editeur-schema` ; le serveur revérifie, calcule l'écart et propose les mises en page.
 */
export const useEditeurSchema = (vue: VueSchemaApi, niveau: Niveau, proposer?: (d: DemandeMiseEnPage) => Promise<PropositionMiseEnPageApi>) => {
  const actuel = ref<EtatSchema>(depuisSource(vue.source, vue.disposition))
  const cible = ref<EtatSchema | null>(vue.cible === null ? null : depuisSource(vue.cible.source, vue.cible.disposition))
  const face = ref<Face>('actuel')
  const selection = ref<Selection>(null)
  const passe = ref<Instantane[]>([])
  const futur = ref<Instantane[]>([])
  /** Ce que le serveur sert (ou, une fois la mise en page par défaut posée, ce qui est affiché à l'ouverture) : référence des modifications. */
  const signature = (e: EtatSchema): string => JSON.stringify(contenuDe(e))
  const initial = ref({ actuel: signature(actuel.value), cible: cible.value === null ? null : signature(cible.value) })
  const sansPosition = sansPositions(vue.source)
  /** Mise en page proposée par l'assistant (ou, en mode dégradé, par la mise en page classique du serveur) : état d'avant, pour refuser. */
  const proposition = ref<{ avant: EtatSchema; positions: PositionApi[]; degrade: boolean; explication: string } | null>(null)
  const enCours = ref(false)

  const courant = computed<EtatSchema>({
    get: () => (face.value === 'cible' && cible.value !== null ? cible.value : actuel.value),
    set: (v) => { if (face.value === 'cible') cible.value = v; else actuel.value = v },
  })

  const modifieActuel = computed(() => signature(actuel.value) !== initial.value.actuel)
  /** Une cible jamais enregistrée n'est modifiée que si elle s'écarte de la copie de l'actuel dont elle est partie. */
  const modifieCible = computed(() => cible.value !== null && signature(cible.value) !== initial.value.cible)
  const modifie = computed(() => modifieActuel.value || modifieCible.value)

  const instantane = (): Instantane => ({ actuel: copie(actuel.value), cible: cible.value === null ? null : copie(cible.value) })
  const marquer = (): void => {
    passe.value.push(instantane())
    if (passe.value.length > 100) passe.value.shift()
    futur.value = []
  }
  const restaurer = (e: Instantane): void => { actuel.value = e.actuel; cible.value = e.cible; selection.value = null }
  const annuler = (): void => {
    const e = passe.value.pop()
    if (e === undefined) return
    futur.value.push(instantane())
    restaurer(e)
  }
  const retablir = (): void => {
    const e = futur.value.pop()
    if (e === undefined) return
    passe.value.push(instantane())
    restaurer(e)
  }

  const basculer = (f: Face): void => {
    if (f === 'cible' && cible.value === null) {
      cible.value = copie(actuel.value)
      initial.value = { ...initial.value, cible: signature(cible.value) }
    }
    face.value = f
    selection.value = null
  }

  /** Pose une mise en page par défaut (schéma servi sans position, trop large pour la fenêtre) : ce n'est pas une modification de l'architecte. */
  const placerParDefaut = (etat: EtatSchema): void => {
    actuel.value = etat
    initial.value = { ...initial.value, actuel: signature(etat) }
  }

  const ajouterBoite = (type: string, patch: Partial<ElementEdite> = {}): string => {
    marquer()
    const cles = new Set(courant.value.elements.map((e) => e.cle))
    const nom = patch.nom ?? ''
    const cle = cleDe(nom === '' ? type : nom, cles)
    const { x, y } = emplacementLibre(courant.value)
    courant.value.elements.push({ cle, nom, type, description: '', application: null, technologies: '', x, y, ...patch })
    selection.value = { genre: 'boite', cle }
    return cle
  }
  const majBoite = (cle: string, patch: Partial<ElementEdite>): void => {
    const e = courant.value.elements.find((x) => x.cle === cle)
    if (e === undefined) return
    marquer()
    Object.assign(e, patch)
  }
  const deplacer = (cle: string, x: number, y: number): void => {
    const e = courant.value.elements.find((v) => v.cle === cle)
    if (e !== undefined) { e.x = Math.max(0, aimanter(x)); e.y = Math.max(0, aimanter(y)) }
  }
  const supprimerSelection = (): void => {
    const s = selection.value
    if (s === null) return
    marquer()
    if (s.genre === 'boite') {
      courant.value.elements = courant.value.elements.filter((e) => e.cle !== s.cle)
      courant.value.relations = courant.value.relations.filter((r) => r.de !== s.cle && r.vers !== s.cle)
    } else if (s.genre === 'flux') courant.value.relations.splice(s.index, 1)
    selection.value = null
  }
  /** Schéma libre : tout flux peut être tracé (vers soi, en double) ; le formulaire du nouveau flux s'ouvre toujours. */
  const proposerFlux = (de: string, vers: string): void => { selection.value = { genre: 'nouveau_flux', de, vers } }
  /** Ajoute le flux ; seul un libellé vide est refusé tout de suite (le serveur l'exige). Rend le code du refus, sinon `null`. */
  const ajouterFlux = (r: Omit<RelationApi, 'mode'>, mode: ModeEchangeApi | null): string | null => {
    if (r.libelle.trim() === '') return 'libelle_vide'
    marquer()
    courant.value.relations.push({ ...r, mode })
    selection.value = { genre: 'flux', index: courant.value.relations.length - 1 }
    return null
  }
  const majFlux = (index: number, patch: Partial<RelationEditee>): void => {
    const r = courant.value.relations[index]
    if (r === undefined) return
    marquer()
    Object.assign(r, patch)
  }

  /**
   * Demande une mise en page au serveur (l'assistant propose des positions, le code les vérifie, rien n'est écrit) et l'affiche en aperçu.
   * `precedente` : les positions de la proposition en cours (« Autre proposition »). Rend l'erreur de l'appel, sinon `null` : l'aperçu
   * reste alors celui d'avant.
   */
  const proposerMiseEnPage = async (consigne: string): Promise<unknown> => {
    if (proposer === undefined || enCours.value) return null
    const avant = proposition.value?.avant ?? copie(courant.value)
    enCours.value = true
    try {
      const r = await proposer({ contenu: contenuDe(avant), consigne: consigne.trim(), precedente: proposition.value?.positions ?? null })
      const place = new Map(r.positions.map((p) => [p.cle, p]))
      if (proposition.value === null) marquer()
      const propose = copie(avant)
      for (const el of propose.elements) {
        const p = place.get(el.cle)
        if (p !== undefined) { el.x = p.x; el.y = p.y }
      }
      courant.value = propose
      proposition.value = { avant, positions: r.positions, degrade: r.degrade, explication: r.explication }
      return null
    } catch (e) {
      return e
    } finally {
      enCours.value = false
    }
  }
  const appliquerProposition = (): void => { proposition.value = null }
  const refuserProposition = (): void => {
    if (proposition.value === null) return
    courant.value = proposition.value.avant
    passe.value.pop()
    proposition.value = null
  }
  /** Remplace la face courante par `etat` (import d'un fichier) et rend l'état d'avant ; un seul pas d'historique, donc « Annuler » le défait. */
  const remplacer = (etat: EtatSchema): EtatSchema => {
    const avant = copie(courant.value)
    marquer()
    courant.value = etat
    selection.value = null
    return avant
  }
  /** Annule un remplacement refusé : l'état d'avant revient sans laisser de pas d'historique. */
  const retirerRemplacement = (avant: EtatSchema): void => {
    courant.value = avant
    passe.value.pop()
    selection.value = null
  }
  const miseEnPageClassique = (): void => { marquer(); courant.value = miseEnPage(niveau, courant.value, 0) }

  /** Contrôles immédiats des faces à enregistrer (l'actuel, et la cible si elle est modifiée). */
  const erreurs = computed(() => [...new Set([
    ...(modifieActuel.value || face.value === 'actuel' ? erreursDe(niveau, actuel.value) : []),
    ...(cible.value !== null && (modifieCible.value || face.value === 'cible') ? erreursDe(niveau, cible.value) : []),
  ])])
  /**
   * Écart actuel → cible : celui du serveur tant que rien n'est modifié (aperçu local, `ecartApercu`, sinon : ce que l'architecte
   * édite n'est pas encore enregistré, le serveur ne peut pas le calculer).
   */
  const ecart = computed<EcartApi | null>(() => {
    if (cible.value === null) return null
    if (!modifie.value && vue.ecart !== null) return vue.ecart
    return ecartApercu(actuel.value, cible.value)
  })
  const cadre = computed(() => cadreDe(niveau, courant.value))
  const typesPermis = TYPES_PAR_NIVEAU[niveau]
  /** Faces modifiées, l'actuel d'abord (une cible n'existe que sur un actuel enregistré). */
  const aEnregistrer = (): FaceAEnregistrer[] => [
    ...(modifieActuel.value ? [{ face: 'actuel' as const, revision: vue.revision, contenu: contenuDe(actuel.value) }] : []),
    ...(modifieCible.value && cible.value !== null ? [{ face: 'cible' as const, revision: vue.cible?.revision ?? 0, contenu: contenuDe(cible.value) }] : []),
  ]

  return {
    actuel, cible, face, courant, selection, proposition, enCours, modifie, modifieActuel, modifieCible, erreurs, ecart, cadre, typesPermis, aEnregistrer, sansPosition,
    peutAnnuler: computed(() => passe.value.length > 0), peutRetablir: computed(() => futur.value.length > 0),
    basculer, annuler, retablir, marquer, ajouterBoite, majBoite, deplacer, supprimerSelection, proposerFlux, ajouterFlux, majFlux, placerParDefaut,
    proposerMiseEnPage, appliquerProposition, refuserProposition, miseEnPageClassique, remplacer, retirerRemplacement,
  }
}
export type EditeurSchemaEtat = ReturnType<typeof useEditeurSchema>
