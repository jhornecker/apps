import {
  AppId, CleElement, Disposition, DmId, ElementSchema, ecartSchemas, err, comptesRoles, applicationsDe, dispositionDe, etatMaitre, maitresDe, MAX_DONNEES_MAITRES, ModeEchange, nomNormalise, ok, objetVisible,
  plafondAtteint, Cardinalite, comptesStructure, RelationSchema, rolesDesFlux, StatutDonneeMaitre, DateIso, type Circulation, type DonneeMaitre, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { exigerArchitecture } from '../commandes/donnees-maitres-commun.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { extensionsActives } from '../extensions.ts'
import { PERMISSIONS, type Action } from '../securite/permissions.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { tous, type DepsRequete } from './commun.ts'

// Lectures des données maîtres (UX-E23, LLD docs/lld/donnees-maitres.md § 3.3) : le front affiche, il ne calcule ni rôle, ni maître, ni état, ni compte.

export const EtatMaitreSortie = z.enum(['aucun', 'unique', 'plusieurs'])
export const RoleFluxSortie = z.enum(['cree', 'modifie', 'lit'])

/** Geste de l'écran : permis, ou refusé avec sa raison (rôle, plafond de données actives, extension inactive, état de la donnée). */
export const GesteDonneeMaitre = z.strictObject({ permis: z.boolean(), raison: z.enum(['role', 'plafond', 'extension_inactive', 'retiree', 'active']).nullable() })
export type GesteDonneeMaitre = z.infer<typeof GesteDonneeMaitre>

/** Maître d'une donnée : l'application de la boîte cochée et son titre (`null` : application illisible ou supprimée, l'ID est gardé). Une boîte sans application porte son propre nom. */
export const MaitreDonnee = z.strictObject({ application: AppId.nullable(), titre: z.string().nullable() })
export type MaitreDonnee = z.infer<typeof MaitreDonnee>

export const LigneDonneeMaitre = z.strictObject({
  id: DmId, titre: z.string(), resume: z.string(), domaine: z.string(), statut: StatutDonneeMaitre, etat: EtatMaitreSortie, maitres: z.array(MaitreDonnee), applications: z.number().int().min(0),
  /** Nombre de Value objects de la structure (UX-E38). */
  valueObjects: z.number().int().min(0),
})
export type LigneDonneeMaitre = z.infer<typeof LigneDonneeMaitre>

/** `total` : les données actives du client (hors filtres), à lire avec `max` ; `lignes` : celles qui répondent aux filtres. */
export const ListeDonneesMaitres = z.strictObject({
  lignes: z.array(LigneDonneeMaitre), total: z.number().int().min(0), max: z.number().int(), domaines: z.array(z.string()), gestes: z.strictObject({ creer: GesteDonneeMaitre }),
})
export type ListeDonneesMaitres = z.infer<typeof ListeDonneesMaitres>

export const VueCirculation = z.strictObject({
  elements: z.array(ElementSchema), relations: z.array(RelationSchema), revision: z.number().int().min(0),
  genese: z.strictObject({ le: DateIso, par: z.string() }).nullable(),
  /** Clés des boîtes cochées « maître » (cases de l'éditeur). */
  maitres: z.array(CleElement),
  disposition: Disposition,
  /** Un rôle par flux, dans l'ordre des relations ; `null` : flux libre. */
  roles: z.array(RoleFluxSortie.nullable()),
})
export type VueCirculation = z.infer<typeof VueCirculation>

const Boite = z.strictObject({ cle: z.string(), nom: z.string() })
const Flux = z.strictObject({ de: z.string(), vers: z.string(), deNom: z.string(), versNom: z.string(), libelle: z.string(), technologie: z.string(), mode: ModeEchange.nullable() })
export const EcartCirculation = z.strictObject({
  boitesAjoutees: z.array(Boite).readonly(), boitesRetirees: z.array(Boite).readonly(),
  boitesModifiees: z.array(Boite.extend({ champs: z.array(z.enum(['nom', 'type', 'application', 'technologies'])).readonly() })).readonly(),
  fluxAjoutes: z.array(Flux).readonly(), fluxRetires: z.array(Flux).readonly(), fluxModifies: z.array(z.strictObject({ avant: Flux, apres: Flux })).readonly(),
})

/** Donnée citée par une structure : titre et statut `null` si la donnée a disparu (jamais une erreur). */
export const RefDonnee = z.strictObject({ id: DmId, titre: z.string().nullable(), statut: StatutDonneeMaitre.nullable() })
export type RefDonnee = z.infer<typeof RefDonnee>

/** Structure d'une donnée (UX-E38, LLD § 3.3) : `references` résolues, `referenceePar` calculé (lecture seule). */
export const VueStructure = z.strictObject({
  revision: z.number().int().min(0), attributs: z.array(z.string()),
  valueObjects: z.array(z.strictObject({ cle: z.string(), nom: z.string(), cardinalite: Cardinalite, attributs: z.array(z.string()) })),
  references: z.array(RefDonnee),
  referenceePar: z.array(z.strictObject({ id: DmId, titre: z.string(), statut: StatutDonneeMaitre })),
})
export type VueStructure = z.infer<typeof VueStructure>

export const FicheDonneeMaitre = z.strictObject({
  id: DmId, titre: z.string(), description: z.string(), resume: z.string(), domaine: z.string(), statut: StatutDonneeMaitre,
  etat: EtatMaitreSortie, maitres: z.array(MaitreDonnee), comptes: z.strictObject({ cree: z.number().int(), modifie: z.number().int(), lit: z.number().int() }), applications: z.number().int().min(0),
  circulation: VueCirculation,
  structure: VueStructure,
  cible: VueCirculation.nullable(),
  ecart: EcartCirculation.nullable(),
  derniereVersion: z.strictObject({ le: DateIso, par: z.string() }),
  gestes: z.strictObject({ modifier: GesteDonneeMaitre, enregistrer: GesteDonneeMaitre, enregistrerStructure: GesteDonneeMaitre, proposerMiseEnPage: GesteDonneeMaitre, retirer: GesteDonneeMaitre, restaurer: GesteDonneeMaitre }),
})
export type FicheDonneeMaitre = z.infer<typeof FicheDonneeMaitre>

const permis = (u: Utilisateur, action: Action): boolean => u.roles.some((r) => (PERMISSIONS[action] as readonly string[]).includes(r))
const refus = (raison: NonNullable<GesteDonneeMaitre['raison']>): GesteDonneeMaitre => ({ permis: false, raison })
const GESTE_OK: GesteDonneeMaitre = { permis: true, raison: null }

/** Maîtres d'une donnée, avec le titre de leur application lu dans l'index (application absente ou illisible : titre `null`, jamais une erreur). */
const maitresAffiches = async (deps: DepsRequete, donnee: DonneeMaitre): Promise<MaitreDonnee[]> => {
  const extensions = extensionsActives(deps)
  const sortie: MaitreDonnee[] = []
  for (const boite of maitresDe(donnee)) {
    if (boite.application === null) {
      sortie.push({ application: null, titre: boite.nom })
      continue
    }
    const app = await deps.index.lire(boite.application)
    const lisible = app?.type === 'application' && objetVisible(app, extensions)
    sortie.push({ application: boite.application, titre: lisible ? app.titre : null })
  }
  return sortie
}

const ligneDe = async (deps: DepsRequete, d: DonneeMaitre): Promise<LigneDonneeMaitre> => ({
  id: d.id, titre: d.titre, resume: d.resume, domaine: d.domaine, statut: d.statut, etat: etatMaitre(d), maitres: await maitresAffiches(deps, d), applications: applicationsDe(d.circulation),
  valueObjects: comptesStructure(d.structure).valueObjects,
})

export const FILTRES_STATUT_DONNEES = ['active', 'retiree', 'toutes'] as const
export type EntreeListerDonneesMaitres = { q?: string | undefined; statut?: (typeof FILTRES_STATUT_DONNEES)[number] | undefined }

/**
 * Liste des données maîtres (UX-E23, § 3.3) : tout rôle reconnu, extension Architecture. Recherche sur le titre et le domaine (sans casse ni accents),
 * statut `active` par défaut. Rend aussi les domaines déjà utilisés (saisie cohérente) et le geste de création (refusé : rôle, plafond).
 */
export const listerDonneesMaitres =
  (deps: DepsRequete) =>
  async (entree: EntreeListerDonneesMaitres = {}): Promise<Result<ListeDonneesMaitres, ErreurCommande>> => {
    const acces = autoriser(deps, 'listerDonneesMaitres')
    if (!acces.ok) return acces
    const extension = exigerArchitecture(deps)
    if (!extension.ok) return extension
    const q = entree.q === undefined ? '' : nomNormalise(entree.q)
    if (q.length > 80) return err(validation('q', 'valeur_invalide'))
    const statut = entree.statut ?? 'active'
    if (!FILTRES_STATUT_DONNEES.includes(statut)) return err(validation('statut', 'valeur_invalide'))
    const donnees = [...(await tous(deps.index, 'donnee_maitre'))].sort((a, b) => a.id.localeCompare(b.id))
    const actives = donnees.filter((d) => d.statut === 'active')
    const retenues = donnees.filter((d) => (statut === 'toutes' || d.statut === statut) && (q === '' || nomNormalise(d.titre).includes(q) || nomNormalise(d.domaine).includes(q)))
    const lignes: LigneDonneeMaitre[] = []
    for (const d of retenues) lignes.push(await ligneDe(deps, d))
    const domaines = new Map<string, string>()
    for (const d of actives) if (!domaines.has(nomNormalise(d.domaine))) domaines.set(nomNormalise(d.domaine), d.domaine)
    const creer = !permis(acces.valeur, 'creerDonneeMaitre') ? refus('role') : plafondAtteint(actives.length) ? refus('plafond') : GESTE_OK
    return ok({
      lignes, total: actives.length, max: MAX_DONNEES_MAITRES, domaines: [...domaines.values()].sort((a, b) => a.localeCompare(b, 'fr')), gestes: { creer },
    })
  }

/** Références résolues (ordre de la structure) et données qui citent celle-ci (actives d'abord, puis retirées, par ID). */
const structureVue = (d: DonneeMaitre, toutes: readonly DonneeMaitre[]): VueStructure => {
  const parId = new Map(toutes.map((x) => [x.id, x]))
  const citent = toutes.filter((x) => x.id !== d.id && x.structure.references.includes(d.id))
    .sort((a, b) => (a.statut === b.statut ? a.id.localeCompare(b.id) : a.statut === 'active' ? -1 : 1))
  return {
    revision: d.structure.revision, attributs: [...d.structure.attributs],
    valueObjects: d.structure.valueObjects.map((v) => ({ ...v, attributs: [...v.attributs] })),
    references: d.structure.references.map((id) => ({ id, titre: parId.get(id)?.titre ?? null, statut: parId.get(id)?.statut ?? null })),
    referenceePar: citent.map((x) => ({ id: x.id, titre: x.titre, statut: x.statut })),
  }
}

const vueDe = (c: Circulation): VueCirculation => ({
  elements: c.elements, relations: c.relations, revision: c.revision, genese: c.genese, maitres: c.maitres,
  disposition: dispositionDe({ niveau: 'c1', elements: c.elements, relations: c.relations }), roles: [...rolesDesFlux(c.relations)],
})

/**
 * Fiche d'une donnée maître (UX-E23, § 3.3) : tout rôle reconnu, extension Architecture. Maîtres, état, comptes et rôles des flux sont calculés ici ;
 * l'écart actuel → cible aussi. Une donnée retirée reste lisible.
 */
export const lireDonneeMaitre =
  (deps: DepsRequete) =>
  async (entree: { id: string }): Promise<Result<FicheDonneeMaitre, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireDonneeMaitre', entree.id)
    if (!acces.ok) return acces
    const extension = exigerArchitecture(deps)
    if (!extension.ok) return extension
    const id = DmId.safeParse(entree.id)
    if (!id.success) return err(validation('id', 'id_invalide'))
    const d = await deps.index.lire(id.data)
    if (d?.type !== 'donnee_maitre') return err({ code: 'objet_introuvable', id: entree.id })
    const u = acces.valeur
    const active = d.statut === 'active'
    const ecriture = (action: Action): GesteDonneeMaitre => (!permis(u, action) ? refus('role') : !active ? refus('retiree') : GESTE_OK)
    const toutes = await tous(deps.index, 'donnee_maitre')
    const nbActives = toutes.filter((x) => x.statut === 'active').length
    const restaurer: GesteDonneeMaitre = !permis(u, 'restaurerDonneeMaitre') ? refus('role') : active ? refus('active') : plafondAtteint(nbActives) ? refus('plafond') : GESTE_OK
    return ok({
      id: d.id, titre: d.titre, description: d.description, resume: d.resume, domaine: d.domaine, statut: d.statut,
      etat: etatMaitre(d), maitres: await maitresAffiches(deps, d), comptes: comptesRoles(d.circulation), applications: applicationsDe(d.circulation),
      circulation: vueDe(d.circulation),
      structure: structureVue(d, toutes),
      cible: d.circulationCible === null ? null : vueDe(d.circulationCible),
      ecart: d.circulationCible === null ? null : ecartSchemas(d.circulation, d.circulationCible),
      derniereVersion: { le: d.modifieLe, par: d.modifiePar },
      gestes: {
        modifier: ecriture('modifierDonneeMaitre'), enregistrer: ecriture('enregistrerCirculation'), enregistrerStructure: ecriture('enregistrerStructure'), proposerMiseEnPage: ecriture('proposerMiseEnPageCirculation'),
        retirer: ecriture('retirerDonneeMaitre'), restaurer,
      },
    })
  }
