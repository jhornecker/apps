import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { AdequationTechniqueApi } from '~/api/adequation.types'
import type { DemandeMiseEnPage, FaceAEnregistrer, PortEditeurSchema } from '~/composables/useEditeurSchema'
import { useFormat } from '~/composables/useFormat'
import { useSession } from '~/composables/useSession'
import { miseEnPage } from '~/utils/editeur-schema'
import {
  completerSchema, dispositionDepuisContenu, enregistrerSchemaApplication, fluxAbsents, fluxDuReferentiel, lireSchemaApplication, vueDeApplication,
} from '~/utils/schema-application'
import type { Niveau, PropositionMiseEnPageApi, VueSchemaApi } from '~/utils/schemas'

/**
 * Schéma C1 / C2 modifiable d'une application (UX-E22), au-dessus de `utils/schema-application` (SIMULÉ : enregistrement en mémoire de session,
 * pas de serveur). Tant que rien n'est enregistré, la fiche montre le schéma calculé du référentiel ; au premier enregistrement le schéma
 * devient celui de l'application, et les flux du référentiel apparus ensuite sont proposés (jamais ajoutés sans clic).
 */
export const useSchemaApplication = (id: string, nom: () => string, graphe: () => AdequationTechniqueApi['graphe'], niveau: () => Niveau) => {
  const { t } = useI18n()
  const { date } = useFormat()
  // Nom de la personne connectée, pour « Dernière version » (SIMULÉ avec le reste) ; absent hors Nuxt (tests de composants), l'auteur reste alors vide.
  const session = typeof useState === 'function' ? useSession() : null
  const calcule = (n: Niveau) => graphe().schemas[n]
  const enregistre = (n: Niveau) => lireSchemaApplication(id, n)
  const auteur = (): string => session?.etat.value.nom ?? ''

  /** Ce que la fiche dessine : le schéma enregistré s'il existe, sinon le schéma calculé. */
  const disposition: ComputedRef<AdequationTechniqueApi['graphe']['schemas']['c1']> = computed(() => {
    const e = enregistre(niveau())
    return e === undefined ? calcule(niveau()) : dispositionDepuisContenu(niveau(), e.contenu)
  })
  const modifie = computed(() => enregistre(niveau()) !== undefined)
  const absents = computed(() => fluxAbsents(calcule(niveau()), enregistre(niveau())))

  const vue = (n: Niveau): VueSchemaApi | null => {
    const c = calcule(n)
    return c === null ? null : vueDeApplication(n, nom(), c, enregistre(n), t('adequation.schemas.calcule_par'), new Date().toISOString())
  }
  /** « Dernière version » : première version, dernière écriture et auteur, comme l'éditeur de l'initiative. */
  const version = (n: Niveau): string => {
    const d = vue(n)?.derniereVersion
    if (d === undefined) return ''
    const genese = t(`schemas.version.genese.${d.genese.origine}`, { date: date(d.genese.le) })
    if (d.le === d.genese.le && d.origine === d.genese.origine) return t('schemas.version.unique', { genese, auteur: d.par })
    return t('schemas.version.complet', { genese, derniere: t(`schemas.version.derniere.${d.origine}`, { date: date(d.le) }), auteur: d.par })
  }

  /** SIMULÉ : l'architecte enregistre la face « actuel » (l'application n'a pas de cible) ; rien ne part au serveur. */
  const enregistrer = (n: Niveau, faces: FaceAEnregistrer[]): void => {
    const f = faces.find((x) => x.face === 'actuel')
    if (f !== undefined) enregistrerSchemaApplication(id, n, f.contenu, fluxDuReferentiel(calcule(n)), auteur())
  }
  /** Ajoute au schéma enregistré les flux du référentiel absents (clic de l'architecte). SIMULÉ comme `enregistrer`. */
  const ajouterAbsents = (): void => {
    const c = calcule(niveau())
    const e = enregistre(niveau())
    if (c !== null && e !== undefined) enregistrerSchemaApplication(id, niveau(), completerSchema(c, e), fluxDuReferentiel(c), auteur())
  }

  /** Commandes de l'éditeur pour une application (SIMULÉ) : mise en page classique à la place de l'assistant, import d'un fichier pas branché. */
  const port: PortEditeurSchema = {
    proposerMiseEnPage: (d: DemandeMiseEnPage): Promise<PropositionMiseEnPageApi> => {
      const etatAvant = { elements: d.contenu.elements.map((x) => ({ ...x, x: x.x ?? 40, y: x.y ?? 40 })), relations: d.contenu.relations }
      const place = miseEnPage(niveau(), etatAvant, d.precedente === null ? 0 : 1)
      return Promise.resolve({ degrade: true, positions: place.elements.map((x) => ({ cle: x.cle, x: x.x, y: x.y })), explication: t('adequation.schemas.simule_ia') })
    },
    reconstruire: () => Promise.reject(new Error(t('adequation.schemas.simule_import'))),
  }
  return { disposition, modifie, absents, vue, version, enregistrer, ajouterAbsents, port }
}
