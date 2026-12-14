import type { ElementEdite, EtatSchema, RelationEditee } from '~/utils/editeur-schema'

/**
 * Données maîtres (UX-E23, PNG figés le 14 décembre 2026, dossier projet `donnees-maitres/`) : SIMULÉES dans la maquette.
 * Le serveur n'a pas encore ce type d'objet (F03, LLD Opus à venir) : la liste, les fiches et les flux sont des données fixes du jeu Distrinova,
 * rattachées aux vraies applications du jeu (APP-001 à APP-010). L'état du système maître et les comptes sont calculés ici ; rien n'est écrit.
 */
export type RoleFlux = 'cree' | 'modifie' | 'lit'
export type EtatMaitre = 'unique' | 'plusieurs' | 'aucun'
export type FluxDonnee = { application: string; nom: string; detail: string; role: RoleFlux; maitre: boolean }
export type DonneeMaitre = {
  id: string
  nom: string
  /** Ce que ça décrit (une ou deux phrases), sur la fiche. */
  description: string
  /** Ce que ça décrit en quelques mots, pour la liste (une ligne). */
  resume: string
  /** Domaine de rattachement : simple libellé (D2, aucun lien avec la carte des capacités, D7). */
  domaine: string
  flux: readonly FluxDonnee[]
}

/** Plafond voulu par le porteur (D1) : 8 à 10 données maîtres au plus. */
export const MAX_DONNEES_MAITRES = 10

const app = (application: string, nom: string, detail: string, role: RoleFlux, maitre = false): FluxDonnee => ({ application, nom, detail, role, maitre })
const CRM = (r: RoleFlux, m = false): FluxDonnee => app('APP-003', 'CRM ventes', 'Relation client', r, m)
const ERP = (r: RoleFlux, m = false): FluxDonnee => app('APP-001', 'ERP commercial', 'Commandes, stocks', r, m)
const PORTAIL = (r: RoleFlux, m = false): FluxDonnee => app('APP-002', 'Portail distributeurs', 'Commandes en ligne', r, m)
const EDW = (r: RoleFlux): FluxDonnee => app('APP-005', 'Entrepôt de données', 'Reporting', r)
const FACT = (r: RoleFlux, m = false): FluxDonnee => app('APP-006', 'Facturation clients', 'Factures, relances', r, m)
const CONTRATS = (r: RoleFlux, m = false): FluxDonnee => app('APP-007', 'Gestion des contrats', 'Contrats distributeurs', r, m)
const SSO = (r: RoleFlux, m = false): FluxDonnee => app('APP-008', 'Annuaire et SSO', 'Comptes et accès', r, m)
const MOBILE = (r: RoleFlux): FluxDonnee => app('APP-009', 'Appli mobile terrain', 'Commerciaux', r)
const BUS = (r: RoleFlux): FluxDonnee => app('APP-004', "Bus d'échanges", 'Diffusion', r)
const GED = (r: RoleFlux, m = false): FluxDonnee => app('APP-010', 'GED documentaire', 'Pièces et courriers', r, m)

/** Huit données fictives (Distrinova). Commande a deux maîtres dans le même domaine Ventes : l'exemple orange (D5). */
export const DONNEES_MAITRES: readonly DonneeMaitre[] = [
  { id: 'DM-01', resume: 'Entreprises clientes, tous canaux', nom: 'Client', domaine: 'Ventes', description: 'Toute entreprise qui achète à Distrinova, directement ou par un distributeur. Une seule fiche par client, quel que soit le canal.', flux: [CRM('cree', true), PORTAIL('modifie'), ERP('lit'), FACT('lit'), MOBILE('lit'), EDW('lit')] },
  { id: 'DM-02', resume: 'Lignes, quantités, livraison', nom: 'Commande', domaine: 'Ventes', description: 'Une commande passée par un client ou un distributeur : lignes, quantités, prix et état de livraison.', flux: [ERP('cree', true), PORTAIL('cree', true), MOBILE('modifie'), FACT('lit'), BUS('lit'), EDW('lit')] },
  { id: 'DM-03', resume: 'Références, gammes, tarifs', nom: 'Produit', domaine: 'Ventes', description: 'Les articles vendus : référence, gamme, tarif et disponibilité.', flux: [ERP('cree', true), PORTAIL('lit'), MOBILE('lit'), CRM('lit'), EDW('lit')] },
  { id: 'DM-04', resume: 'Partenaires revendeurs', nom: 'Distributeur', domaine: 'Ventes', description: 'Les partenaires qui revendent les produits : identité, zone, conditions commerciales.', flux: [CONTRATS('cree', true), PORTAIL('modifie'), CRM('lit'), ERP('lit')] },
  { id: 'DM-05', resume: 'Factures et relances', nom: 'Facture', domaine: 'Finance', description: 'Les factures émises aux clients et leurs relances.', flux: [FACT('cree', true), ERP('lit'), CRM('lit'), EDW('lit')] },
  { id: 'DM-06', resume: 'Contrats distributeurs', nom: 'Contrat', domaine: 'Juridique', description: 'Les contrats signés avec les distributeurs : durée, clauses, échéances.', flux: [CONTRATS('cree', true), GED('lit'), CRM('lit')] },
  { id: 'DM-07', resume: "Comptes et droits d'accès", nom: 'Utilisateur', domaine: 'Sécurité', description: 'Les comptes des personnes qui se connectent aux applications, et leurs droits.', flux: [SSO('cree', true), PORTAIL('lit'), CRM('lit'), MOBILE('lit')] },
  { id: 'DM-08', resume: 'Pièces et courriers', nom: 'Document', domaine: 'Support', description: 'Les pièces jointes et courriers rattachés aux clients et aux contrats.', flux: [GED('cree', true), CONTRATS('modifie'), CRM('lit')] },
]

export const trouverDonnee = (id: string): DonneeMaitre | undefined => DONNEES_MAITRES.find((d) => d.id === id)
export const maitresDe = (d: DonneeMaitre): readonly FluxDonnee[] => d.flux.filter((f) => f.maitre)
/** D5 : un maître = vert ; plusieurs dans le même domaine = orange (signal, jamais un blocage). */
export const etatMaitre = (d: DonneeMaitre): EtatMaitre => {
  const n = maitresDe(d).length
  return n === 0 ? 'aucun' : n === 1 ? 'unique' : 'plusieurs'
}
export const applicationsDe = (d: DonneeMaitre): number => new Set(d.flux.map((f) => f.application)).size
export const comptesRoles = (d: DonneeMaitre): Readonly<Record<RoleFlux, number>> => ({
  cree: d.flux.filter((f) => f.role === 'cree').length,
  modifie: d.flux.filter((f) => f.role === 'modifie').length,
  lit: d.flux.filter((f) => f.role === 'lit').length,
})
/** Recherche sans casse ni accents sur le nom et le domaine. */
const cle = (s: string): string => s.normalize('NFD').replaceAll(/[̀-ͯ]/g, '').toLowerCase()
export const filtrerDonnees = (liste: readonly DonneeMaitre[], q: string): readonly DonneeMaitre[] =>
  q.trim() === '' ? liste : liste.filter((d) => cle(`${d.nom} ${d.domaine}`).includes(cle(q.trim())))

/**
 * Graphe de circulation de départ pour l'éditeur C1/C2 : la donnée au centre, les applications qui écrivent (crée, modifie) à gauche,
 * celles qui lisent à droite. Un flux d'écriture va de l'application vers la donnée, un flux de lecture de la donnée vers l'application.
 */
export const CLE_CENTRE = 'donnee'
const X_GAUCHE = 20
const X_CENTRE = 320
const X_DROITE = 620
const PAS_Y = 120
export const grapheDe = (d: DonneeMaitre, libelleRole: (r: RoleFlux) => string, libelleCentre: string): EtatSchema => {
  const ecrivent = d.flux.filter((f) => f.role !== 'lit')
  const lisent = d.flux.filter((f) => f.role === 'lit')
  const hauteur = Math.max(ecrivent.length, lisent.length, 1)
  const yDe = (i: number, n: number): number => 30 + Math.round(((hauteur - n) * PAS_Y) / 2) + i * PAS_Y
  const elements: ElementEdite[] = [
    { cle: CLE_CENTRE, nom: d.nom, type: 'systeme', description: libelleCentre, application: null, x: X_CENTRE, y: yDe(0, 1) },
    ...ecrivent.map((f, i) => ({ cle: f.application, nom: f.nom, type: 'application', description: f.detail, application: f.application, x: X_GAUCHE, y: yDe(i, ecrivent.length) })),
    ...lisent.map((f, i) => ({ cle: f.application, nom: f.nom, type: 'application', description: f.detail, application: f.application, x: X_DROITE, y: yDe(i, lisent.length) })),
  ]
  const relations: RelationEditee[] = d.flux.map((f) => (f.role === 'lit'
    ? { de: CLE_CENTRE, vers: f.application, libelle: libelleRole(f.role), technologie: '', mode: '' }
    : { de: f.application, vers: CLE_CENTRE, libelle: libelleRole(f.role), technologie: '', mode: '' }))
  return { elements, relations }
}
export type HabillageCirculation = {
  marques: Record<string, { ton: 'ok' | 'attente'; libelle: string }>
  flux: string[]
  types: Record<string, string>
  clair: true
  compact: true
}
/**
 * Habillage du graphe (prop `habillage` de la toile), recalculé sur l'état courant de l'éditeur : marque des maîtres (boîtes liées à une
 * application maître), rôle de chaque flux reconnu à son libellé (« Crée », « Modifie », « Lit »), dernière ligne des boîtes (l'identifiant
 * de l'application ; pour la donnée, le nombre d'applications), boîtes claires et hauteur ajustée.
 */
export const habillageEtat = (
  d: DonneeMaitre, etat: EtatSchema, libelles: { role: (r: RoleFlux) => string; maitre: string; applications: (n: number) => string },
): HabillageCirculation => {
  const ton = etatMaitre(d) === 'plusieurs' ? 'attente' : 'ok'
  const maitres = new Set(maitresDe(d).map((f) => f.application))
  const roles = new Map((['cree', 'modifie', 'lit'] as const).map((r) => [libelles.role(r), r]))
  const autres = etat.elements.filter((e) => e.cle !== CLE_CENTRE)
  return {
    marques: Object.fromEntries(autres.flatMap((e) => (e.application !== null && maitres.has(e.application) ? [[e.cle, { ton, libelle: libelles.maitre }]] : []))),
    flux: etat.relations.map((r) => { const role = roles.get(r.libelle.trim()); return role === undefined ? '' : `role-${role}` }),
    types: Object.fromEntries([
      ...etat.elements.filter((e) => e.cle === CLE_CENTRE).map((e) => [e.cle, libelles.applications(autres.length)]),
      ...autres.flatMap((e) => (e.application === null ? [] : [[e.cle, e.application]])),
    ]),
    clair: true,
    compact: true,
  }
}

/** Enregistrement SIMULÉ du graphe (UX-E23-F02) : gardé pour la session du navigateur, jamais envoyé au serveur (F03 à venir). */
const CLE_SESSION = 'cadre_donnees_maitres_graphes'
const lireSession = (): Record<string, EtatSchema> => {
  try {
    const brut = globalThis.sessionStorage?.getItem(CLE_SESSION)
    return brut ? (JSON.parse(brut) as Record<string, EtatSchema>) : {}
  } catch {
    return {}
  }
}
export const grapheEnregistre = (id: string): EtatSchema | null => lireSession()[id] ?? null
export const enregistrerGraphe = (id: string, etat: EtatSchema): void => {
  try {
    globalThis.sessionStorage?.setItem(CLE_SESSION, JSON.stringify({ ...lireSession(), [id]: etat }))
  } catch {
    // Stockage de session indisponible : l'enregistrement simulé est perdu au rechargement, rien d'autre.
  }
}
