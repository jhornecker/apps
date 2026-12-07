import {
  AppId, catalogueTechnologies, CatalogueTechnologies, CategorieTechnologie, ChampVersion, ChangementVersion, CycleTechnologie, DateIso, EtatSynchronisation,
  LigneCatalogue, ok, PositionTechnologie, ProduitEndoflife, proposerProduit, TecId,
  type Result, type Technologie,
} from '@cadre/domaine'
import { z } from 'zod'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { DepsCycleDeVie } from '../commandes/synchroniser-technologies.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'
import { Geste } from './notation-ecrans-sorties.ts'
import { geste } from './notation-parc.ts'
import type { DepsSeuilsNotation } from './notation.ts'
import { lireSynchronisationTechnologies } from './synchronisation-technologies.ts'

// Écran du référentiel des technologies (UX-E10-F10, maquette 07) : une requête pour l'écran. Le serveur filtre, trie, groupe, regroupe
// les changements de la dernière synchronisation et annonce les gestes ; le front affiche.

export const CleTriCatalogue = z.enum(['technologie', 'version', 'position', 'fin', 'source', 'applications'])
export type CleTriCatalogue = z.infer<typeof CleTriCatalogue>
export const FiltreFinCatalogue = z.enum(['hors_support', 'moins_de_2_ans', 'supportee', 'sans_date'])
export type FiltreFinCatalogue = z.infer<typeof FiltreFinCatalogue>

/** Une version saisie à la main, ou une technologie sans version (« à saisir ») : encadré « Dates saisies à la main » (RG-VTE-08). */
export const LigneManuelle = z.strictObject({
  technologie: TecId,
  titre: z.string(),
  cycle: CycleTechnologie.nullable(),
  etat: z.enum(['saisie', 'sans_calendrier', 'a_saisir']),
  finRetenue: DateIso.nullable(),
  motif: z.string().nullable(),
  produitEndoflife: ProduitEndoflife.nullable(),
  /** Produit de la source proposé pour « Chercher dans la source » (F05), quand aucun n'est posé. */
  produitPropose: ProduitEndoflife.nullable(),
})
export type LigneManuelle = z.infer<typeof LigneManuelle>

/** Changements de la dernière synchronisation, regroupés par version (RG-VTE-04) : champs changés et applications à revoir. */
export const ChangementEcran = z.strictObject({
  technologie: TecId,
  titre: z.string(),
  cycle: CycleTechnologie,
  champs: z.array(z.strictObject({ champ: ChampVersion, avant: ChangementVersion.shape.avant, apres: ChangementVersion.shape.apres, surValeurSource: z.boolean() })),
  /** Applications qui passent « à revoir », avec leur titre ; vide : aucun effet sur les notes. */
  aRevoir: z.array(z.strictObject({ id: AppId, titre: z.string() })),
})
export type ChangementEcran = z.infer<typeof ChangementEcran>

export const EcranTechnologies = z.strictObject({
  filtres: z.strictObject({
    categorie: CategorieTechnologie.nullable(), position: z.union([PositionTechnologie, z.literal('aucune')]).nullable(), fin: FiltreFinCatalogue.nullable(), q: z.string(),
  }),
  tri: z.strictObject({ cle: CleTriCatalogue, sens: z.enum(['asc', 'desc']) }).nullable(),
  /** Lignes filtrées et triées, groupées par catégorie (ordre du domaine) ; un groupe vide n'est pas rendu. */
  groupes: z.array(z.strictObject({ categorie: CategorieTechnologie, lignes: z.array(LigneCatalogue) })),
  lignesFiltrees: z.number().int(),
  compteurs: CatalogueTechnologies.shape.compteurs,
  alerte: CatalogueTechnologies.shape.alerte,
  synchronisation: EtatSynchronisation,
  changements: z.array(ChangementEcran),
  nouvellesVersions: z.array(z.strictObject({ technologie: TecId, titre: z.string(), cycle: CycleTechnologie })),
  manuelles: z.array(LigneManuelle),
  gestes: z.strictObject({ creer: Geste, modifier: Geste, synchroniser: Geste }),
})
export type EcranTechnologies = z.infer<typeof EcranTechnologies>

export type EntreeEcranTechnologies = { categorie?: string | undefined; position?: string | undefined; fin?: string | undefined; q?: string | undefined; tri?: string | undefined; sens?: string | undefined }

const normaliser = (t: string): string => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()

const filtreFin = (l: LigneCatalogue): FiltreFinCatalogue => l.niveau ?? 'sans_date'

const RANG_POSITION: Record<string, number> = { invest: 0, strategic: 1, tolerate: 2, decommission: 3 }

const valeurTri = (l: LigneCatalogue, cle: CleTriCatalogue): string | number => {
  switch (cle) {
    case 'technologie': return normaliser(l.titre)
    case 'version': return l.cycle ?? ''
    case 'position': return l.position === null ? 9 : (RANG_POSITION[l.position] ?? 9)
    case 'fin': return l.finAtteinte ? '0000' : (l.finRetenue ?? '9999')
    case 'source': return l.source ?? 'zz'
    case 'applications': return l.applications
  }
}

const comparer = (cle: CleTriCatalogue, sens: 'asc' | 'desc') => (a: LigneCatalogue, b: LigneCatalogue): number => {
  const va = valeurTri(a, cle)
  const vb = valeurTri(b, cle)
  const c = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'fr', { numeric: true })
  return sens === 'asc' ? c : -c
}

/** Encadré « Dates saisies à la main » : versions manuelles et technologies actives sans version. */
export const lignesManuelles = (technologies: readonly Technologie[], lignes: readonly LigneCatalogue[]): LigneManuelle[] =>
  technologies.filter((t) => t.statut === 'active').toSorted((a, b) => a.titre.localeCompare(b.titre, 'fr')).flatMap((t): LigneManuelle[] => {
    const base = { technologie: t.id, titre: t.titre, produitEndoflife: t.produitEndoflife, produitPropose: t.produitEndoflife === null ? proposerProduit(t.titre) : null }
    if (t.versions.length === 0) return [{ ...base, cycle: null, etat: 'a_saisir' as const, finRetenue: null, motif: null }]
    return t.versions.filter((v) => v.source === 'manuelle' || v.sansCalendrier).map((v) => ({
      ...base, cycle: v.cycle, etat: v.sansCalendrier ? ('sans_calendrier' as const) : ('saisie' as const), motif: v.motif,
      finRetenue: lignes.find((l) => l.technologie === t.id && l.cycle === v.cycle)?.finRetenue ?? null,
    }))
  })

/** Changements du dernier passage regroupés par version, dans l'ordre du journal. */
export const changementsEcran = (
  synchro: EtatSynchronisation, technologies: readonly Technologie[], applications: readonly { id: string; titre: string }[] = [],
): Pick<EcranTechnologies, 'changements' | 'nouvellesVersions'> => {
  const titre = (id: string): string => technologies.find((t) => t.id === id)?.titre ?? id
  const changements: ChangementEcran[] = []
  for (const c of synchro.derniere?.changements ?? []) {
    let g = changements.find((x) => x.technologie === c.technologie && x.cycle === c.cycle)
    if (g === undefined) {
      g = { technologie: c.technologie, titre: titre(c.technologie), cycle: c.cycle, champs: [], aRevoir: [] }
      changements.push(g)
    }
    g.champs.push({ champ: c.champ, avant: c.avant, apres: c.apres, surValeurSource: c.surValeurSource })
    if (c.signal) for (const a of c.applications) if (!g.aRevoir.some((x) => x.id === a)) g.aRevoir.push({ id: a, titre: applications.find((x) => x.id === a)?.titre ?? a })
  }
  for (const g of changements) g.aRevoir.sort((a, b) => a.id.localeCompare(b.id))
  const nouvellesVersions = (synchro.derniere?.nouvellesVersions ?? []).map((n) => ({ technologie: n.technologie, titre: titre(n.technologie), cycle: n.cycle }))
  return { changements, nouvellesVersions }
}

/** Écran du référentiel des technologies (UX-E10-F10). Tout rôle reconnu ; hors architecte, les gestes d'écriture sont refusés (`role`). */
export const lireEcranTechnologies =
  (deps: DepsRequete & DepsCycleDeVie & DepsSeuilsNotation) =>
  async (entree: EntreeEcranTechnologies = {}): Promise<Result<EcranTechnologies, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireEcranTechnologies')
    if (!acces.ok) return acces
    const synchro = await lireSynchronisationTechnologies(deps)()
    if (!synchro.ok) return synchro
    const [technologies, applications] = await Promise.all([tous(deps.index, 'technologie'), tous(deps.index, 'application')])
    const catalogue = catalogueTechnologies(technologies, applications, deps.horloge.aujourdhui())
    const categorie = CategorieTechnologie.safeParse(entree.categorie)
    const position = z.union([PositionTechnologie, z.literal('aucune')]).safeParse(entree.position)
    const fin = FiltreFinCatalogue.safeParse(entree.fin)
    const q = (entree.q ?? '').slice(0, 80)
    const cle = CleTriCatalogue.safeParse(entree.tri)
    const tri = cle.success ? { cle: cle.data, sens: entree.sens === 'desc' ? ('desc' as const) : ('asc' as const) } : null
    const recherche = normaliser(q)
    const retenues = catalogue.lignes.filter((l) =>
      (!categorie.success || l.categorie === categorie.data)
      && (!position.success || (position.data === 'aucune' ? l.position === null : l.position === position.data))
      && (!fin.success || filtreFin(l) === fin.data)
      && (recherche === '' || normaliser(`${l.titre} ${l.cycle ?? ''} ${l.produitEndoflife ?? ''}`).includes(recherche)))
    const groupes = CategorieTechnologie.options.flatMap((c) => {
      const lignes = retenues.filter((l) => l.categorie === c)
      return lignes.length === 0 ? [] : [{ categorie: c, lignes: tri === null ? lignes : lignes.toSorted(comparer(tri.cle, tri.sens)) }]
    })
    const modifier = geste(acces.valeur, 'enregistrerVersion', 'positionnerVersion', 'modifierTechnologie')
    const parRole = geste(acces.valeur, 'synchroniserTechnologies')
    return ok({
      filtres: { categorie: categorie.success ? categorie.data : null, position: position.success ? position.data : null, fin: fin.success ? fin.data : null, q },
      tri,
      groupes,
      lignesFiltrees: retenues.length,
      compteurs: catalogue.compteurs,
      alerte: catalogue.alerte,
      synchronisation: synchro.valeur,
      ...changementsEcran(synchro.valeur, technologies, applications),
      manuelles: lignesManuelles(technologies, catalogue.lignes),
      gestes: {
        creer: geste(acces.valeur, 'creerTechnologie', 'enregistrerVersion'),
        modifier,
        // Désactivée (réglage ou déploiement) : aucun appel ne part, le bouton est masqué (RG-VTE-02).
        synchroniser: !parRole.permis || synchro.valeur.etat === 'actif' ? parRole : { permis: false, raison: 'desactivee' },
      },
    })
  }
