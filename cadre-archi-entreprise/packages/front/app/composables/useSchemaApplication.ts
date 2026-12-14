import { computed, ref, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { AdequationTechniqueApi } from '~/api/adequation.types'
import { useApiNotation } from '~/api/notation'
import type { DemandeMiseEnPage, FaceAEnregistrer, PortEditeurSchema } from '~/composables/useEditeurSchema'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormat } from '~/composables/useFormat'
import { lireErreurApi } from '~/utils/actions'
import { nomAffiche } from '~/utils/personnes'
import { completerSchema, vueDeApplication, type ContenuSchema } from '~/utils/schema-application'
import type { NomsApi } from '~/utils/personnes'
import type { Niveau, VueSchemaApi } from '~/utils/schemas'

/**
 * Schéma C1 / C2 modifiable d'une application (UX-E22-F08). Tant que rien n'est enregistré, la fiche montre le schéma calculé du référentiel ; au premier
 * enregistrement (`enregistrerSchemaApplication`, révision lue, `conflit_version` si elle a changé) le schéma devient celui de l'application, et les flux du
 * référentiel apparus ensuite sont signalés par le serveur (`fluxAbsents`), jamais ajoutés sans clic. Mise en page et import : les commandes de l'application.
 * `apres` : relecture de la fiche après une écriture.
 */
export const useSchemaApplication = (
  id: string, nom: () => string, graphe: () => AdequationTechniqueApi['graphe'], niveau: () => Niveau, noms: () => NomsApi | undefined, apres: () => void,
) => {
  const { t } = useI18n()
  const { date } = useFormat()
  const api = useApiNotation()
  const { traduire } = useEnvoi()
  const calcule = (n: Niveau) => graphe().schemas[n]
  const propre = (n: Niveau) => graphe().propres[n]
  const occupe = ref(false)
  const erreur = ref('')
  const conflit = ref(false)

  /** Ce que la fiche dessine : le schéma enregistré s'il existe, sinon le schéma calculé. */
  const disposition: ComputedRef<AdequationTechniqueApi['graphe']['schemas']['c1']> = computed(() => propre(niveau())?.disposition ?? calcule(niveau()))
  const modifie = computed(() => propre(niveau()) !== null)
  const absents = computed(() => propre(niveau())?.fluxAbsents ?? [])

  const vue = (n: Niveau): VueSchemaApi | null => vueDeApplication(n, nom(), calcule(n), propre(n), t('adequation.schemas.calcule_par'), new Date().toISOString())
  /** « Dernière version » : première version, dernière écriture et auteur (nom de l'annuaire), comme l'éditeur de l'initiative. */
  const version = (n: Niveau): string => {
    const d = vue(n)?.derniereVersion
    if (d === undefined) return ''
    const auteur = propre(n) === null ? d.par : nomAffiche(noms(), d.par)
    const genese = t(`schemas.version.genese.${d.genese.origine}`, { date: date(d.genese.le) })
    if (d.le === d.genese.le && d.origine === d.genese.origine) return t('schemas.version.unique', { genese, auteur })
    return t('schemas.version.complet', { genese, derniere: t(`schemas.version.derniere.${d.origine}`, { date: date(d.le) }), auteur })
  }

  /** Une écriture : révision lue, puis relecture de la fiche ; un `conflit_version` (409) propose de recharger. `true` : enregistré. */
  const ecrire = async (n: Niveau, revision: number, contenu: ContenuSchema): Promise<boolean> => {
    if (occupe.value) return false
    occupe.value = true
    erreur.value = ''
    conflit.value = false
    try {
      await api.enregistrerSchemaApplication({ id, niveau: n, revision, contenu })
      apres()
      return true
    } catch (e) {
      erreur.value = traduire(e)
      conflit.value = lireErreurApi(e).code === 'conflit_version'
      return false
    } finally {
      occupe.value = false
    }
  }
  /** L'architecte enregistre la face « actuel » (l'application n'a pas de cible). */
  const enregistrer = async (n: Niveau, faces: FaceAEnregistrer[]): Promise<boolean> => {
    const f = faces.find((x) => x.face === 'actuel')
    return f === undefined ? true : ecrire(n, f.revision, f.contenu)
  }
  /** Ajoute au schéma enregistré les flux du référentiel absents nommés par le serveur (clic de l'architecte), avec la révision lue. */
  const ajouterAbsents = async (): Promise<void> => {
    const p = propre(niveau())
    if (p !== null) await ecrire(niveau(), p.revision, completerSchema(calcule(niveau()), p))
  }
  /** Erreur et conflit oubliés (éditeur fermé, rechargement demandé). */
  const oublier = (): void => {
    erreur.value = ''
    conflit.value = false
  }
  /** « Recharger » après un conflit : la fiche se relit (le schéma courant du serveur). */
  const recharger = (): void => {
    oublier()
    apres()
  }

  /** Commandes de l'éditeur pour une application : mise en page proposée et import d'un fichier, rien n'est écrit. */
  const port: PortEditeurSchema = {
    proposerMiseEnPage: (d: DemandeMiseEnPage) => api.proposerMiseEnPageSchemaApplication({
      id, niveau: niveau(), contenu: d.contenu, ...(d.consigne === '' ? {} : { consigne: d.consigne }), ...(d.precedente === null ? {} : { precedente: d.precedente }),
    }),
    reconstruire: (e) => api.reconstruireSchemaApplicationDepuisFichier({ id, niveau: niveau(), ...e }),
  }
  return { disposition, modifie, absents, vue, version, enregistrer, ajouterAbsents, oublier, recharger, occupe, erreur, conflit, port }
}
