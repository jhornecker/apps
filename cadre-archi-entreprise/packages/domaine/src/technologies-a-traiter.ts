import { z } from 'zod'
import { AppId, TecId } from './id.ts'
import { CycleTechnologie, etatRattachement, type Technologie, type VersionTechnologie } from './objets/technologie.ts'
import { Criticite } from './objets/application.ts'
import { ajouterMois } from './notation.ts'
import { PropositionProduit } from './rattachement.ts'
import { applicationsDeVersion, finRetenue, niveauVersion } from './technologies.ts'

// Bloc « À traiter » de l'écran des technologies (UX-E43 R5, R6 ; LLD docs/lld/technologies-suivi-automatique.md). Fonction pure : la source travaille,
// l'architecte ne traite que les exceptions. Les libellés restent au front (codes neutres), les gestes sont habilités par la couche application.

export const TypeATraiter = z.enum(['erreur_synchronisation', 'hors_support', 'source_changee', 'position_a_confirmer', 'sans_position', 'rattachement', 'relecture'])
export type TypeATraiter = z.infer<typeof TypeATraiter>

/** Gravité : 1 (la plus haute) à 7, dans l'ordre de l'énumération. */
export const graviteATraiter = (type: TypeATraiter): number => TypeATraiter.options.indexOf(type) + 1

/** Nombre maximal d'entrées servies ; `total` donne le nombre réel. */
export const MAX_ENTREES_A_TRAITER = 200

/** Mois sans relecture d'une technologie suivie à la main (UX-E43 R6). */
export const MOIS_RELECTURE = 12

export const GesteATraiter = z.enum(['choisirProduit', 'pasSuivi', 'revenirALaSource', 'garderCorrection', 'positionner', 'marquerRelue', 'ouvrir'])
export type GesteATraiter = z.infer<typeof GesteATraiter>

/** Raison en code neutre et paramètres (dates, valeurs) : le front la met en phrase. */
export const RaisonATraiter = z.strictObject({ code: z.string(), parametres: z.record(z.string(), z.string().nullable()).default({}) })
export type RaisonATraiter = z.infer<typeof RaisonATraiter>

export const ApplicationATraiter = z.strictObject({ id: AppId, titre: z.string(), criticite: Criticite })

export const EntreeATraiter = z.strictObject({
  type: TypeATraiter,
  /** Nulle pour une erreur qui ne vise aucune technologie (journal illisible). */
  technologie: TecId.nullable(),
  titre: z.string(),
  cycle: CycleTechnologie.nullable(),
  raison: RaisonATraiter,
  applications: z.array(ApplicationATraiter),
  proposition: PropositionProduit.nullable(),
  gestes: z.array(GesteATraiter),
})
export type EntreeATraiter = z.infer<typeof EntreeATraiter>

export const ATraiter = z.strictObject({ total: z.number().int().min(0), entrees: z.array(EntreeATraiter).max(MAX_ENTREES_A_TRAITER) })
export type ATraiter = z.infer<typeof ATraiter>

type AppCalcul = {
  readonly id: string
  readonly titre: string
  readonly criticite: z.infer<typeof Criticite>
  readonly statut: string
  readonly liens: Parameters<typeof applicationsDeVersion>[0][number]['liens']
}

export type EntreesATraiter = {
  readonly technologies: readonly Technologie[]
  readonly applications: readonly AppCalcul[]
  readonly aujourdhui: string
  /** Produits en erreur au dernier passage (code de l'erreur) : `produit_inconnu`, `reponse_invalide` ou `indisponible` (déjà réduit au cas « tous en erreur »). */
  readonly erreursProduits: ReadonlyMap<string, string>
  readonly journalInvalide: boolean
  /** Propositions de produit des technologies non rattachées (liste officielle lue au plus une fois par jour). */
  readonly propositions: ReadonlyMap<string, PropositionProduit | null>
  /** Limite du catalogue de versions (`catalogue_versions_plein`). */
  readonly maxVersions: number
}

const RANG_CRITICITE: Record<string, number> = { haute: 0, moyenne: 1, basse: 2 }

const apps = (tech: Technologie, v: VersionTechnologie | null, applications: readonly AppCalcul[]): z.infer<typeof ApplicationATraiter>[] => {
  const ids = new Set(v === null ? [] : applicationsDeVersion(applications, tech.id, v.cycle))
  return applications.filter((a) => ids.has(a.id) && a.statut !== 'decommissionnee').map((a) => ({ id: a.id as AppId, titre: a.titre, criticite: a.criticite }))
}

const rangApps = (e: EntreeATraiter): number => Math.min(3, ...e.applications.map((a) => RANG_CRITICITE[a.criticite] ?? 3))

export const aTraiterTechnologies = (entree: EntreesATraiter): ATraiter => {
  const { aujourdhui } = entree
  const entrees: EntreeATraiter[] = []
  const base = (type: TypeATraiter, t: Technologie | null, v: VersionTechnologie | null, raison: RaisonATraiter, gestes: GesteATraiter[], proposition: PropositionProduit | null = null): EntreeATraiter => ({
    type, technologie: t === null ? null : (t.id as TecId), titre: t?.titre ?? '', cycle: v === null ? null : v.cycle, raison, applications: t === null ? [] : apps(t, v, entree.applications), proposition, gestes,
  })
  if (entree.journalInvalide) entrees.push(base('erreur_synchronisation', null, null, { code: 'journal_invalide', parametres: {} }, []))
  // Source injoignable (tous les produits en erreur) : une seule entrée, pas une par technologie (LLD § 8).
  if ([...entree.erreursProduits.values()].includes('indisponible')) entrees.push(base('erreur_synchronisation', null, null, { code: 'indisponible', parametres: {} }, []))
  for (const t of entree.technologies.filter((x) => x.statut === 'active')) {
    const code = t.produitEndoflife === null ? undefined : entree.erreursProduits.get(t.produitEndoflife)
    if (code !== undefined && code !== 'indisponible') entrees.push(base('erreur_synchronisation', t, null, { code, parametres: { produit: t.produitEndoflife } }, code === 'produit_inconnu' ? ['choisirProduit'] : []))
    if (t.versions.length >= entree.maxVersions) entrees.push(base('erreur_synchronisation', t, null, { code: 'catalogue_versions_plein', parametres: {} }, []))
    for (const v of t.versions) {
      const utilisee = apps(t, v, entree.applications)
      if (utilisee.length > 0 && niveauVersion(v, aujourdhui) === 'hors_support') {
        // Fin atteinte sans date connue (source `eol: true`) : pas de « depuis » vide.
        const fin = finRetenue(v)
        entrees.push(base('hors_support', t, v, fin === null ? { code: 'fin_atteinte', parametres: {} } : { code: 'hors_support', parametres: { fin } }, ['ouvrir']))
      }
      if (v.source === 'manuelle' && v.valeurSource !== null && v.sourceChangeeLe !== null) {
        // La fin retenue des deux côtés quand elles diffèrent ; sinon (la source a changé une autre date, ou une fin manque) la date du constat.
        const fin = finRetenue(v)
        const finSource = finRetenue(v.valeurSource)
        const raison: RaisonATraiter = fin !== null && finSource !== null && fin !== finSource
          ? { code: 'source_changee', parametres: { fin, finSource, depuis: v.sourceChangeeLe } }
          : { code: 'source_changee_autre', parametres: { depuis: v.sourceChangeeLe } }
        entrees.push(base('source_changee', t, v, raison, ['revenirALaSource', 'garderCorrection']))
      }
      if (utilisee.length > 0 && v.position !== null && v.positionAConfirmer) {
        entrees.push(base('position_a_confirmer', t, v, { code: 'position_a_confirmer', parametres: { position: v.position } }, ['positionner']))
      } else if (utilisee.length > 0 && v.position === null) {
        entrees.push(base('sans_position', t, v, { code: 'sans_position', parametres: {} }, ['positionner']))
      }
    }
    if (etatRattachement(t) === 'non_rattachee') {
      const proposition = entree.propositions.get(t.id) ?? null
      entrees.push(base('rattachement', t, null, { code: proposition === null ? 'sans_proposition' : 'proposition_approchee', parametres: { produit: proposition?.produit ?? null } }, ['choisirProduit', 'pasSuivi'], proposition))
    }
    if (t.suiviEndoflife === 'manuel' && t.versions.some((v) => apps(t, v, entree.applications).length > 0)) {
      const depuis = t.relueLe ?? t.creeLe
      if (ajouterMois(depuis, MOIS_RELECTURE) <= aujourdhui) entrees.push(base('relecture', t, null, { code: 'relecture', parametres: { depuis } }, ['marquerRelue']))
    }
  }
  const tri = entrees.toSorted((a, b) =>
    graviteATraiter(a.type) - graviteATraiter(b.type) || rangApps(a) - rangApps(b) || a.titre.localeCompare(b.titre, 'fr') || (a.cycle ?? '').localeCompare(b.cycle ?? '', 'fr', { numeric: true }))
  return { total: tri.length, entrees: tri.slice(0, MAX_ENTREES_A_TRAITER) }
}
