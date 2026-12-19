import { ApplicationImpactee, applicationsImpactees, DateIso, detailTechnologie, err, ok, origineVersion, OrigineVersion, TecId, Technologie, DetailTechnologie, type Result } from '@cadre/domaine'
import { z } from 'zod'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsCycleDeVie } from '../commandes/synchroniser-technologies.ts'
import { tous, type DepsRequete } from './commun.ts'
import { Geste } from './notation-ecrans-sorties.ts'
import { geste } from './notation-parc.ts'
import { suiviTechnologie, SuiviTechnologie } from './suivi-technologies.ts'
import { delaiEnClair, niveauEnClair } from './fin-support.ts'

const datesEnAttente = (t: Technologie, v: Technologie['versions'][number]): boolean =>
  t.produitEndoflife !== null && v.synchroniseeLe === null && v.valeurSource === null
  && v.sortie === null && v.finSupportActif === null && v.finSecurite === null && v.supportEtendu === null && !v.sansCalendrier && !v.finAtteinte

export const LectureTechnologie = z.strictObject({
  technologie: Technologie,
  ...DetailTechnologie.shape,
  /** Chaque version porte son niveau en clair (`niveauLibelle`) à côté du code ; sous deux ans il porte le délai (« fin de support dans 3 mois »), comme la liste des applications (rejeu du 16 décembre, Q25). */
  versions: z.array(DetailTechnologie.shape.versions.element.extend({
    niveauLibelle: z.string().nullable(),
    /** Origine des dates, calculée par le serveur (UX-E43) : `source`, `corrigee` ou `manuelle`. */
    origine: OrigineVersion,
    positionAConfirmer: z.boolean(),
    /** Version ajoutée sans date (source injoignable) : le prochain passage la complète (UX-E43 R2). */
    datesEnAttente: z.boolean(),
    /** Version corrigée dont la source a changé une date depuis la correction : date du constat, sinon nulle. */
    sourceChangeeLe: DateIso.nullable(),
    gestes: z.strictObject({ positionner: Geste, revenirALaSource: Geste, garderCorrection: Geste }),
  })),
  /** Suivi de la technologie : « endoflife.date · redis · à jour le … » ou « suivie à la main » (UX-E43). */
  suivi: SuiviTechnologie,
  /** « Mettre à jour depuis endoflife.date » sur cette seule technologie (rattachée et active) ; mêmes droits et même réglage que la mise à jour générale. */
  gesteMettreAJour: Geste,
  /** Dernière synchronisation d'une de ses versions avec la source (UX-E10-F10, détail « Voir la source »), `null` jamais. */
  synchroniseeLe: DateIso.nullable(),
  /** Applications qui utilisent une version hors support, en fin de support sous 2 ans, ou sont à décommissionner (gravité puis criticité). */
  applicationsImpactees: z.array(ApplicationImpactee),
})
export type LectureTechnologie = z.infer<typeof LectureTechnologie>

/** Une technologie et son détail (UX-E10-F04, RG-TEC-10) : versions, fin retenue, applications, produit proposé. Tout rôle reconnu. */
export const lireTechnologie =
  (deps: DepsRequete & DepsCycleDeVie) =>
  async (entree: { id: string }): Promise<Result<LectureTechnologie, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireTechnologie', entree.id)
    if (!acces.ok) return acces
    const id = TecId.safeParse(entree.id)
    if (!id.success) return err({ code: 'validation', chemin: 'id', detail: 'id_invalide' })
    const technologie = await deps.index.lire(id.data)
    if (technologie?.type !== 'technologie') return err({ code: 'objet_introuvable', id: entree.id })
    const applications = await tous(deps.index, 'application')
    const synchroniseeLe = technologie.versions.reduce<DateIso | null>((d, v) => (v.synchroniseeLe !== null && (d === null || v.synchroniseeLe > d) ? v.synchroniseeLe : d), null)
    const detail = detailTechnologie(technologie, applications, deps.horloge.aujourdhui())
    const journal = (await deps.journalSynchronisation?.lire()) ?? { dernier: null, erreur: null }
    // Technologie retirée : aucune écriture n'est permise (le use case la refuse, `etat_incompatible`) ; les gestes le disent.
    const active = technologie.statut === 'active'
    const SANS_OBJET = { permis: false, raison: 'sans_objet' as const }
    const versions = detail.versions.map((v) => {
      const stockee = technologie.versions.find((x) => x.cycle === v.cycle)
      const origine = stockee === undefined ? 'manuelle' : origineVersion(stockee)
      return {
        ...v, niveauLibelle: niveauEnClair(v.niveau, v.finRetenue === null ? null : delaiEnClair(v.finRetenue, deps.horloge.aujourdhui())), origine, datesEnAttente: stockee !== undefined && datesEnAttente(technologie, stockee), positionAConfirmer: stockee?.positionAConfirmer ?? false, sourceChangeeLe: stockee?.sourceChangeeLe ?? null,
        gestes: {
          positionner: active ? geste(acces.valeur, 'positionnerVersion') : SANS_OBJET,
          revenirALaSource: active && origine === 'corrigee' ? geste(acces.valeur, 'enregistrerVersion') : SANS_OBJET,
          garderCorrection: !active || stockee?.sourceChangeeLe == null ? SANS_OBJET : geste(acces.valeur, 'garderCorrection'),
        },
      }
    })
    return ok({
      technologie, ...detail, versions, synchroniseeLe, suivi: suiviTechnologie(technologie, { derniere: journal.dernier }),
      gesteMettreAJour: active && technologie.produitEndoflife !== null ? geste(acces.valeur, 'synchroniserTechnologies') : SANS_OBJET,
      applicationsImpactees: applicationsImpactees(technologie, applications, deps.horloge.aujourdhui()),
    })
  }
