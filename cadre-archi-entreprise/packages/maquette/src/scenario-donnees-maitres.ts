import type { creerRouteur } from './routeur.ts'
import type { HorlogeMaquette } from './horloge.ts'

/**
 * Données maîtres (UX-E23, LLD docs/lld/donnees-maitres.md § 5) : les huit données fictives de Distrinova (celles de la maquette validée par le porteur),
 * créées puis dessinées par les VRAIES commandes du back (`creerDonneeMaitre`, `enregistrerCirculation` : mêmes validations, mêmes droits, mêmes notes
 * d'écriture). Rien n'est écrit à la main dans les données. Elles citent les applications du jeu (APP-001 à APP-010) ; le maître est la case cochée à la
 * main sur la boîte (Commande en a deux, ERP et Portail : le cas orange ; les sept autres en ont un).
 */
type Routeur = ReturnType<typeof creerRouteur>
type Role = 'cree' | 'modifie' | 'lit'
type Flux = { application: string; nom: string; detail: string; role: Role; maitre?: boolean }

const APPLICATIONS = {
  crm: ['APP-003', 'CRM ventes', 'Relation client'],
  erp: ['APP-001', 'ERP gestion commerciale', 'Commandes, stocks'],
  portail: ['APP-002', 'Portail distributeurs', 'Commandes en ligne'],
  edw: ['APP-005', 'Entrepôt de données', 'Reporting'],
  facturation: ['APP-006', 'Facturation clients', 'Factures, relances'],
  contrats: ['APP-007', 'Gestion des contrats', 'Contrats distributeurs'],
  sso: ['APP-008', 'Annuaire et SSO', 'Comptes et accès'],
  mobile: ['APP-009', 'Application mobile terrain', 'Commerciaux'],
  bus: ['APP-004', 'Plateforme d\'échanges (bus)', 'Diffusion'],
  ged: ['APP-010', 'GED documentaire', 'Pièces et courriers'],
} as const
const f = (cle: keyof typeof APPLICATIONS, role: Role, maitre = false): Flux => {
  const [application, nom, detail] = APPLICATIONS[cle]
  return { application, nom, detail, role, ...(maitre ? { maitre: true } : {}) }
}

type Donnee = { titre: string; domaine: string; resume: string; description: string; flux: readonly Flux[] }
const DONNEES: readonly Donnee[] = [
  { titre: 'Client', domaine: 'Ventes', resume: 'Entreprises clientes, tous canaux', description: 'Toute entreprise qui achète à Distrinova, directement ou par un distributeur. Une seule fiche par client, quel que soit le canal.', flux: [f('crm', 'cree', true), f('portail', 'modifie'), f('erp', 'lit'), f('facturation', 'lit'), f('mobile', 'lit'), f('edw', 'lit')] },
  { titre: 'Commande', domaine: 'Ventes', resume: 'Lignes, quantités, livraison', description: 'Une commande passée par un client ou un distributeur : lignes, quantités, prix et état de livraison.', flux: [f('erp', 'cree', true), f('portail', 'cree', true), f('mobile', 'modifie'), f('facturation', 'lit'), f('bus', 'lit'), f('edw', 'lit')] },
  { titre: 'Produit', domaine: 'Ventes', resume: 'Références, gammes, tarifs', description: 'Les articles vendus : référence, gamme, tarif et disponibilité.', flux: [f('erp', 'cree', true), f('portail', 'lit'), f('mobile', 'lit'), f('crm', 'lit'), f('edw', 'lit')] },
  { titre: 'Distributeur', domaine: 'Ventes', resume: 'Partenaires revendeurs', description: 'Les partenaires qui revendent les produits : identité, zone, conditions commerciales.', flux: [f('contrats', 'cree', true), f('portail', 'modifie'), f('crm', 'lit'), f('erp', 'lit')] },
  { titre: 'Facture', domaine: 'Finance', resume: 'Factures et relances', description: 'Les factures émises aux clients et leurs relances.', flux: [f('facturation', 'cree', true), f('erp', 'lit'), f('crm', 'lit'), f('edw', 'lit')] },
  { titre: 'Contrat', domaine: 'Juridique', resume: 'Contrats distributeurs', description: 'Les contrats signés avec les distributeurs : durée, clauses, échéances.', flux: [f('contrats', 'cree', true), f('ged', 'lit'), f('crm', 'lit')] },
  { titre: 'Utilisateur', domaine: 'Sécurité', resume: 'Comptes et droits d\'accès', description: 'Les comptes des personnes qui se connectent aux applications, et leurs droits.', flux: [f('sso', 'cree', true), f('portail', 'lit'), f('crm', 'lit'), f('mobile', 'lit')] },
  { titre: 'Document', domaine: 'Support', resume: 'Pièces et courriers', description: 'Les pièces jointes et courriers rattachés aux clients et aux contrats.', flux: [f('ged', 'cree', true), f('contrats', 'modifie'), f('crm', 'lit')] },
]

// Structure de chaque donnée (UX-E38) : ce qui était simulé côté front (CATALOGUE du 17 déc.) est maintenant écrit par la vraie commande
// `enregistrerStructure`. Les références se donnent par titre ici et sont converties en ID une fois les données créées.
type Cardinalite = 'un' | 'un_n' | 'zero_n'
const vo = (nom: string, cardinalite: Cardinalite, attributs: string[]) => ({ cle: nom.toLowerCase().normalize('NFD').replaceAll(/[̀-ͯ]/g, '').replaceAll(/\W+/g, '_'), nom, cardinalite, attributs })
const adresse = vo('Adresse', 'un_n', ['Rue, complément', 'Code postal, ville', 'Pays', 'Usage : postale, facturation'])
const contact = vo('Contact', 'zero_n', ['Email', 'Téléphone', 'Canal préféré'])
type StructureTitres = { attributs: string[]; valueObjects: ReturnType<typeof vo>[]; references: string[] }
const STRUCTURES: Record<string, StructureTitres> = {
  Client: { attributs: ['Identifiant client (clé)', 'Type : entreprise ou particulier', 'Statut : actif, inactif', 'Date de création'], valueObjects: [vo('Identité', 'un', ['Raison sociale', 'SIRET', 'Secteur']), adresse, contact, vo('Consentement', 'zero_n', ['Finalité', 'Date', 'Statut : accordé, retiré'])], references: ['Commande', 'Contrat'] },
  Commande: { attributs: ['Numéro de commande (clé)', 'Date de commande', 'Statut : en cours, livrée'], valueObjects: [vo('Ligne de commande', 'un_n', ['Produit', 'Quantité', 'Prix unitaire']), vo('Livraison', 'un', ['Adresse de livraison', 'Date prévue', 'Transporteur']), vo('Conditions de paiement', 'un', ['Échéance', 'Mode de règlement'])], references: ['Client', 'Produit'] },
  Produit: { attributs: ['Référence (clé)', 'Libellé', 'Statut : actif, retiré'], valueObjects: [vo('Gamme', 'un', ['Famille', 'Sous-famille']), vo('Tarif', 'un_n', ['Prix', 'Devise', 'Début de validité']), vo('Disponibilité', 'un', ['Stock', 'Délai de réappro.'])], references: [] },
  Distributeur: { attributs: ['Identifiant distributeur (clé)', 'Statut : actif, suspendu'], valueObjects: [vo('Identité', 'un', ['Raison sociale', 'SIRET']), vo('Zone', 'un_n', ['Région', 'Pays']), vo('Conditions commerciales', 'un', ['Remise', 'Franco de port'])], references: ['Contrat'] },
  Facture: { attributs: ['Numéro de facture (clé)', 'Date d\u2019émission', 'Statut : émise, payée, relancée'], valueObjects: [vo('Montant', 'un', ['Hors taxe', 'TVA', 'Devise']), vo('Relance', 'zero_n', ['Date', 'Niveau'])], references: ['Client', 'Commande'] },
  Contrat: { attributs: ['Numéro de contrat (clé)', 'Statut : en cours, échu'], valueObjects: [vo('Durée', 'un', ['Début', 'Fin', 'Reconduction']), vo('Clause', 'un_n', ['Type', 'Texte résumé']), vo('Échéance', 'zero_n', ['Date', 'Objet'])], references: ['Distributeur'] },
  Utilisateur: { attributs: ['Identifiant (clé)', 'Statut : actif, bloqué'], valueObjects: [vo('Identité', 'un', ['Nom, prénom', 'Email professionnel']), vo('Droit d\u2019accès', 'un_n', ['Application', 'Profil'])], references: [] },
  Document: { attributs: ['Identifiant du document (clé)', 'Type', 'Date de dépôt'], valueObjects: [vo('Fichier', 'un', ['Nom', 'Format', 'Taille']), vo('Classement', 'un_n', ['Dossier', 'Mots-clés'])], references: ['Client', 'Contrat'] },
}

const LIBELLES: Record<Role, string> = { cree: 'Crée', modifie: 'Modifie', lit: 'Lit' }
const X_GAUCHE = 20
const X_CENTRE = 320
const X_DROITE = 620
const PAS_Y = 120
const cleDe = (application: string): string => application.toLowerCase().replaceAll('-', '_')

/** La donnée au centre, les applications qui écrivent (crée, modifie) à gauche, celles qui lisent à droite ; un flux d'écriture va vers la donnée, un flux de lecture en vient. */
const grapheDe = (d: Donnee) => {
  const ecrivent = d.flux.filter((x) => x.role !== 'lit')
  const lisent = d.flux.filter((x) => x.role === 'lit')
  const hauteur = Math.max(ecrivent.length, lisent.length, 1)
  const y = (i: number, n: number): number => 30 + Math.round(((hauteur - n) * PAS_Y) / 2) + i * PAS_Y
  const boite = (x: Flux, abscisse: number, i: number, n: number) => ({ cle: cleDe(x.application), nom: x.nom, type: 'application', description: x.detail, application: x.application, technologies: '', x: abscisse, y: y(i, n) })
  return {
    elements: [
      { cle: 'donnee', nom: d.titre, type: 'systeme', description: 'Donnée maître', application: null, technologies: '', x: X_CENTRE, y: y(0, 1) },
      ...ecrivent.map((x, i) => boite(x, X_GAUCHE, i, ecrivent.length)),
      ...lisent.map((x, i) => boite(x, X_DROITE, i, lisent.length)),
    ],
    relations: d.flux.map((x) => ({
      de: x.role === 'lit' ? 'donnee' : cleDe(x.application), vers: x.role === 'lit' ? cleDe(x.application) : 'donnee', libelle: LIBELLES[x.role], technologie: '', mode: null,
    })),
    maitres: d.flux.filter((x) => x.maitre === true).map((x) => cleDe(x.application)),
  }
}

export const jouerScenarioDonneesMaitres = async (routeur: Routeur, horloge: HorlogeMaquette): Promise<void> => {
  const architecte = { utilisateur: () => ({ id: 'a.durand', roles: ['architecte'] as const }) }
  const appeler = async (methode: string, url: string, corps: unknown): Promise<unknown> => {
    const r = await routeur.appeler(methode, url, corps, architecte)
    if (r === undefined || r.statut >= 400) throw new Error(`scenario_maquette_donnees_maitres: ${methode} ${url} ${JSON.stringify(corps)} -> ${JSON.stringify(r?.corps)}`)
    return r.corps
  }
  horloge.regler('2026-12-02T09:00:00.000Z')
  const ids = new Map<string, string>()
  for (const d of DONNEES) {
    const { id } = (await appeler('POST', '/commandes/creerDonneeMaitre', { titre: d.titre, domaine: d.domaine, resume: d.resume, description: d.description })) as { id: string }
    ids.set(d.titre, id)
    const { elements, relations, maitres } = grapheDe(d)
    await appeler('POST', '/commandes/enregistrerCirculation', { id, face: 'actuel', revision: 0, contenu: { elements, relations }, maitres })
  }
  // Les structures, une fois toutes les données créées (les références visent des ID).
  for (const d of DONNEES) {
    const st = STRUCTURES[d.titre]
    const id = ids.get(d.titre)
    if (st === undefined || id === undefined) continue
    await appeler('POST', '/commandes/enregistrerStructure', { id, revision: 0, attributs: st.attributs, valueObjects: st.valueObjects, references: st.references.map((r) => ids.get(r)).filter((x): x is string => x !== undefined) })
  }
}
