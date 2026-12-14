import { computed, ref } from 'vue'
import {
  aimanter, cadreDe, cleDe, contenuDe, copie, depuisVue, ecartDe, emplacementLibre, erreurNouveauFlux, erreursDe, memesObjets, miseEnPage, TYPES_PAR_NIVEAU,
  type ElementEdite, type EtatSchema, type RelationEditee,
} from '~/utils/editeur-schema'
import type { Niveau, RelationApi, VueSchemaApi } from '~/utils/schemas'

export type Selection = { genre: 'boite'; cle: string } | { genre: 'flux'; index: number } | { genre: 'nouveau_flux'; de: string; vers: string } | null
export type Face = 'actuel' | 'cible'

/**
 * État de l'éditeur de schéma (maquette) : schéma actuel (celui qu'on enregistre) et schéma cible (en mémoire seulement),
 * historique annuler / rétablir, sélection, mise en page par l'assistant (aperçu à appliquer ou refuser).
 * Toute règle de cohérence est dans `utils/editeur-schema` ; le serveur revérifie à l'enregistrement.
 */
export const useEditeurSchema = (vue: VueSchemaApi, niveau: Niveau) => {
  const actuel = ref<EtatSchema>(depuisVue(vue))
  const cible = ref<EtatSchema | null>(null)
  const face = ref<Face>('actuel')
  const selection = ref<Selection>(null)
  const passe = ref<{ actuel: EtatSchema; cible: EtatSchema | null }[]>([])
  const futur = ref<{ actuel: EtatSchema; cible: EtatSchema | null }[]>([])
  /** Mise en page proposée par l'assistant : état d'avant (pour refuser) et variante courante. */
  const proposition = ref<{ avant: EtatSchema; variante: 0 | 1; refusee: string | null } | null>(null)
  const modifie = ref(false)
  /** Refus affiché dès le relâcher d'un flux (vers soi, ou déjà tracé dans ce sens) : le formulaire ne s'ouvre pas. */
  const refusDepose = ref<{ code: string; de: string; vers: string } | null>(null)

  const courant = computed<EtatSchema>({
    get: () => (face.value === 'cible' && cible.value !== null ? cible.value : actuel.value),
    set: (v) => { if (face.value === 'cible') cible.value = v; else actuel.value = v },
  })

  const marquer = (): void => {
    passe.value.push({ actuel: copie(actuel.value), cible: cible.value === null ? null : copie(cible.value) })
    if (passe.value.length > 100) passe.value.shift()
    futur.value = []
    modifie.value = true
  }
  const restaurer = (e: { actuel: EtatSchema; cible: EtatSchema | null }): void => { actuel.value = e.actuel; cible.value = e.cible; selection.value = null }
  const annuler = (): void => {
    const e = passe.value.pop()
    if (e === undefined) return
    futur.value.push({ actuel: copie(actuel.value), cible: cible.value === null ? null : copie(cible.value) })
    restaurer(e)
  }
  const retablir = (): void => {
    const e = futur.value.pop()
    if (e === undefined) return
    passe.value.push({ actuel: copie(actuel.value), cible: cible.value === null ? null : copie(cible.value) })
    restaurer(e)
  }

  const basculer = (f: Face): void => {
    refusDepose.value = null
    if (f === 'cible' && cible.value === null) cible.value = copie(actuel.value)
    face.value = f
    selection.value = null
  }

  const ajouterBoite = (type: string, patch: Partial<ElementEdite> = {}): string => {
    marquer()
    const cles = new Set(courant.value.elements.map((e) => e.cle))
    const nom = patch.nom ?? ''
    const cle = cleDe(nom === '' ? type : nom, cles)
    const { x, y } = emplacementLibre(courant.value)
    courant.value.elements.push({ cle, nom, type, description: '', application: null, x, y, ...patch })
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
  const proposerFlux = (de: string, vers: string): void => {
    const code = de === vers ? 'relation_vers_soi' : courant.value.relations.some((r) => r.de === de && r.vers === vers) ? 'flux_existe' : null
    refusDepose.value = code === null ? null : { code, de, vers }
    selection.value = code === null ? { genre: 'nouveau_flux', de, vers } : null
  }
  /** Ajoute le flux si le contrôle immédiat le permet ; sinon rend le code de refus (rien n'est ajouté). */
  const ajouterFlux = (r: RelationApi, mode: string): string | null => {
    const refus = erreurNouveauFlux(courant.value, r)
    if (refus !== null) return refus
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

  const proposerMiseEnPage = (variante: 0 | 1 = 0): void => {
    const avant = proposition.value?.avant ?? copie(courant.value)
    const propose = miseEnPage(niveau, avant, variante, true)
    // Garde-fou : seules les positions changent (mêmes boîtes, mêmes flux).
    if (!memesObjets(avant, propose)) { proposition.value = { avant, variante, refusee: 'objets_modifies' }; return }
    if (proposition.value === null) marquer()
    courant.value = propose
    proposition.value = { avant, variante, refusee: null }
  }
  const appliquerProposition = (): void => { proposition.value = null }
  const refuserProposition = (): void => {
    if (proposition.value === null) return
    courant.value = proposition.value.avant
    passe.value.pop()
    proposition.value = null
  }
  const miseEnPageClassique = (): void => { marquer(); courant.value = miseEnPage(niveau, courant.value, 0) }

  const erreurs = computed(() => erreursDe(niveau, actuel.value))
  const ecart = computed(() => (cible.value === null ? null : ecartDe(actuel.value, cible.value)))
  const cadre = computed(() => cadreDe(niveau, courant.value))
  const typesPermis = TYPES_PAR_NIVEAU[niveau]
  const contenu = (): ReturnType<typeof contenuDe> => contenuDe(actuel.value)

  return {
    actuel, cible, face, courant, selection, proposition, refusDepose, modifie, erreurs, ecart, cadre, typesPermis, contenu,
    peutAnnuler: computed(() => passe.value.length > 0), peutRetablir: computed(() => futur.value.length > 0),
    basculer, annuler, retablir, marquer, ajouterBoite, majBoite, deplacer, supprimerSelection, proposerFlux, ajouterFlux, majFlux,
    proposerMiseEnPage, appliquerProposition, refuserProposition, miseEnPageClassique,
  }
}
export type EditeurSchemaEtat = ReturnType<typeof useEditeurSchema>
