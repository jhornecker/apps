import type { creerRouteur } from './routeur.ts'
import type { HorlogeMaquette } from './horloge.ts'

/**
 * Idéation (UX-E17) : dix-huit idées fictives de Distrinova, déposées, soutenues, commentées, incorporées ou écartées par les VRAIES commandes du back
 * (mêmes validations, mêmes droits, mêmes notifications). Rien n'est écrit à la main dans les données. Les personnes sont sans rôle (sauf la gouvernance) :
 * l'idéation est ouverte à toute personne connectée.
 */
type Routeur = ReturnType<typeof creerRouteur>
type Identite = { utilisateur: () => { id: string; roles: readonly ('architecte' | 'decideur' | 'porteur' | 'lecteur')[] } }

const sansRole = (id: string): Identite => ({ utilisateur: () => ({ id, roles: [] }) })
const CHLOE = sansRole('c.lefevre')
const MARC = sansRole('m.pinel')
const SONIA = sansRole('s.benali')
const ARCHITECTE: Identite = { utilisateur: () => ({ id: 'a.durand', roles: ['architecte'] }) }
const PORTEUR: Identite = { utilisateur: () => ({ id: 'm.martin', roles: ['porteur'] }) }
const GOUVERNANCE: Identite = { utilisateur: () => ({ id: 'c.bernard', roles: ['decideur'] }) }

type Idee = {
  titre: string; corps: string; par: Identite; jour: string; enjeux: string[]; gains?: { texte: string | null; montantAnnuel: number | null }; portefeuille?: string
  /** Nombre de collègues (sans rôle) qui soutiennent l'idée, en plus des personnes nommées de `soutiens`. */
  votes: number; soutiens?: Identite[]; commentaires?: [Identite, string][]
  /** Ménage (I5) : archivée à la main par l'architecte, ou laissée à l'expiration (la durée de vie est dépassée, le passage quotidien l'archive). */
  archivee?: 'manuel' | 'expiration'
  issue?: { type: 'incorporee'; portefeuille: string; categorie: string; jour: string; titre?: string } | { type: 'ecartee'; motif: string; explication: string; jour: string; rattacheeA?: string }
}

/** Les dix-huit idées, dans l'ordre de dépôt (IDE-001 à IDE-018). */
const IDEES: readonly Idee[] = [
  { titre: 'Prévision des ventes par magasin', corps: 'Prévoir les ventes de chaque magasin à la semaine pour ajuster les commandes.', par: MARC, jour: '2026-10-05', enjeux: ['ENJ-01'], votes: 6, issue: { type: 'ecartee', motif: 'deja_couvert', explication: 'Déjà couvert par l\'entrepôt de données et ses modèles de prévision (INI-007).', jour: '2026-10-19', rattacheeA: 'INI-007' } },
  { titre: 'Regrouper les trois outils de planning', corps: 'Les équipes utilisent trois outils de planning différents : un seul outil partagé éviterait les doubles saisies.', par: SONIA, jour: '2026-10-07', enjeux: ['ENJ-05', 'ENJ-07'], gains: { texte: 'Moins de doubles saisies', montantAnnuel: 30000 }, votes: 8, commentaires: [[MARC, 'On y gagnerait aussi sur les licences.']] },
  { titre: 'Application mobile de scan en rayon', corps: 'Scanner les produits en rayon depuis le téléphone pour vérifier prix et stock sans retourner en réserve.', par: MARC, jour: '2026-10-08', enjeux: ['ENJ-09'], gains: { texte: 'Gain de temps en rayon', montantAnnuel: 120000 }, votes: 18, commentaires: [[SONIA, 'Utile aussi en entrepôt pour les inventaires tournants.']] },
  { titre: 'Application de covoiturage des salariés', corps: 'Proposer aux salariés de partager leurs trajets domicile-travail.', par: SONIA, jour: '2026-10-09', enjeux: [], votes: 2, issue: { type: 'ecartee', motif: 'hors_perimetre', explication: 'Hors du périmètre du système d\'information.', jour: '2026-10-20' } },
  { titre: 'Chatbot de réponse aux fournisseurs', corps: 'Un assistant qui répond aux questions courantes des fournisseurs (délais de paiement, état des commandes).', par: CHLOE, jour: '2026-10-12', enjeux: ['ENJ-10', 'ENJ-01'], gains: { texte: 'Moins d\'appels au service achats', montantAnnuel: 45000 }, votes: 11, commentaires: [[ARCHITECTE, 'À cadrer avec la politique IA générative avant tout choix d\'outil.']] },
  { titre: 'Refaire le site intranet', corps: 'Le site intranet est ancien.', par: MARC, jour: '2026-10-13', enjeux: [], votes: 1, issue: { type: 'ecartee', motif: 'trop_flou', explication: 'Besoin trop flou : précisez les usages visés puis redéposez.', jour: '2026-10-22' } },
  { titre: 'Prévenir les ruptures en magasin par prévision IA', corps: 'Anticiper les ruptures de stock en magasin grâce à un modèle de prévision alimenté par les ventes et les livraisons.\n\nLe modèle alerterait les équipes avant la rupture, magasin par magasin.', par: CHLOE, jour: '2026-10-14', enjeux: ['ENJ-01', 'ENJ-10'], gains: { texte: 'Moins de ventes perdues par rupture', montantAnnuel: 850000 }, portefeuille: 'data', votes: 27, soutiens: [], commentaires: [[MARC, 'Les chefs de rayon seraient preneurs, surtout sur les produits frais.'], [ARCHITECTE, 'Cohérent avec la trajectoire data ; les données de ventes sont déjà disponibles dans le socle.']] },
  { titre: 'Affichage dynamique des prix en caisse', corps: 'Afficher en temps réel les prix et promotions sur les écrans de caisse.', par: SONIA, jour: '2026-06-12', enjeux: ['ENJ-09'], votes: 4 },
  { titre: 'Tableau de bord commun des livraisons', corps: 'Un seul tableau de bord pour suivre les livraisons attendues, en retard et reçues, partagé entre logistique et magasins.', par: SONIA, jour: '2026-10-16', enjeux: ['ENJ-01', 'ENJ-07'], gains: { texte: 'Moins de relances entre équipes', montantAnnuel: 60000 }, portefeuille: 'digital', votes: 13, commentaires: [[MARC, 'Aujourd\'hui chacun suit les livraisons dans son coin.']] },
  { titre: 'Alertes de stock par SMS aux chefs de rayon', corps: 'Prévenir par SMS les chefs de rayon quand un produit passe sous le seuil de réapprovisionnement.', par: MARC, jour: '2026-10-19', enjeux: ['ENJ-01'], votes: 4 },
  { titre: 'Étiquettes électroniques en rayon', corps: 'Remplacer les étiquettes papier par des étiquettes électroniques mises à jour depuis le système de prix.', par: MARC, jour: '2026-10-21', enjeux: ['ENJ-05'], votes: 3 },
  { titre: 'Rapprochement automatique des factures fournisseurs', corps: 'Rapprocher automatiquement factures, bons de commande et bons de livraison pour réduire la saisie.', par: CHLOE, jour: '2026-10-23', enjeux: ['ENJ-08', 'ENJ-05'], gains: { texte: null, montantAnnuel: 90000 }, votes: 8 },
  { titre: 'Portail de suivi des commandes distributeurs', corps: 'Permettre aux distributeurs de suivre leurs commandes en ligne.', par: SONIA, jour: '2026-10-26', enjeux: ['ENJ-03'], votes: 16, issue: { type: 'incorporee', portefeuille: 'digital', categorie: 'evolution', jour: '2026-11-09', titre: 'Suivi en ligne des commandes distributeurs' } },
  { titre: 'Signature électronique des bons de livraison', corps: 'Faire signer les bons de livraison sur tablette pour supprimer le papier.', par: MARC, jour: '2026-10-27', enjeux: ['ENJ-01', 'ENJ-07'], votes: 12, issue: { type: 'incorporee', portefeuille: 'socle', categorie: 'nouveau_produit', jour: '2026-11-12' } },
  { titre: 'Annuaire unique des fournisseurs', corps: 'Un seul référentiel des fournisseurs, partagé entre achats, finance et logistique.', par: CHLOE, jour: '2026-10-28', enjeux: ['ENJ-04'], votes: 10, issue: { type: 'incorporee', portefeuille: 'data', categorie: 'nouveau_produit', jour: '2026-11-17' } },
  { titre: 'Connexion unique aux outils des magasins', corps: 'Se connecter une seule fois à tous les outils des magasins.', par: SONIA, jour: '2026-10-29', enjeux: ['ENJ-06'], votes: 7, issue: { type: 'incorporee', portefeuille: 'socle', categorie: 'evolution', jour: '2026-11-20' } },
  { titre: 'Bornes d\'information clients en magasin', corps: 'Installer des bornes pour consulter le stock et localiser un produit sans solliciter un vendeur.', par: CHLOE, jour: '2026-04-20', enjeux: ['ENJ-09'], votes: 3, archivee: 'expiration' },
  { titre: 'Doublon : portail des commandes distributeurs', corps: 'Même besoin que le suivi en ligne des commandes distributeurs, déposé par erreur une seconde fois.', par: SONIA, jour: '2026-11-03', enjeux: ['ENJ-03'], votes: 1, archivee: 'manuel' },
  // Rapprochement des doublons (idées proches de IDE-007) : deux idées à l'étude, l'une très proche, l'autre un peu proche.
  { titre: 'Prévoir les ruptures de rayon par prévision des ventes', corps: 'Anticiper les ventes pour commander plus tôt et éviter les rayons vides, par magasin et par famille de produits.', par: MARC, jour: '2026-11-30', enjeux: ['ENJ-01'], votes: 4, commentaires: [[SONIA, 'À rapprocher de l\'idée sur la prévision IA des ruptures ?']] },
  { titre: 'Réassort automatique des rayons en magasin', corps: 'Déclencher le réassort des rayons dès que le stock passe sous un seuil, magasin par magasin.', par: SONIA, jour: '2026-11-30', enjeux: ['ENJ-01'], votes: 6 },
]

type Commande = (identite: Identite, nom: string, corps: unknown) => Promise<unknown>
type Jour = (iso: string) => void

/** Dépôt des idées : retourne l'identifiant rendu pour chacune, dans l'ordre du jeu. */
const deposerIdees = async (commande: Commande, jour: Jour): Promise<string[]> => {
  const ids: string[] = []
  for (const idee of IDEES) {
    jour(idee.jour)
    const { id } = (await commande(idee.par, 'deposerIdee', { titre: idee.titre, corps: idee.corps, enjeux: idee.enjeux, ...(idee.gains === undefined ? {} : { gains: idee.gains }), ...(idee.portefeuille === undefined ? {} : { portefeuille: idee.portefeuille }) })) as { id: string }
    ids.push(id)
  }
  return ids
}

/** Décisions de la gouvernance : écarter ou incorporer, selon l'idée. */
const decider = async (commande: Commande, jour: Jour, ids: readonly string[]): Promise<void> => {
  for (const [i, idee] of IDEES.entries()) {
    const id = ids[i] as string
    const issue = idee.issue
    if (issue === undefined) continue
    jour(issue.jour)
    if (issue.type === 'ecartee') await commande(ARCHITECTE, 'ecarterIdee', { id, motif: issue.motif, explication: issue.explication, ...(issue.rattacheeA === undefined ? {} : { rattacheeA: issue.rattacheeA }) })
    else await commande(i % 2 === 0 ? ARCHITECTE : GOUVERNANCE, 'incorporerIdee', { id, portefeuille: issue.portefeuille, categorie: issue.categorie, ...(issue.titre === undefined ? {} : { titre: issue.titre }) })
  }
}

export const jouerScenarioIdeation = async (routeur: Routeur, horloge: HorlogeMaquette): Promise<void> => {
  const commande: Commande = async (identite, nom, corps) => {
    const r = await routeur.appeler('POST', `/commandes/${nom}`, corps, identite)
    if (r === undefined || r.statut >= 400) throw new Error(`scenario_maquette_ideation: ${nom} ${JSON.stringify(corps)} -> ${JSON.stringify(r?.corps)}`)
    return r.corps
  }
  const jour: Jour = (iso) => horloge.regler(`${iso}T09:00:00.000Z`)
  const collegue = (n: number): Identite => sansRole(`collegue-${String(n).padStart(2, '0')}`)

  const ids = await deposerIdees(commande, jour)
  // Soutiens (un par collègue, jamais le demandeur) : le nombre de votes de chaque idée est celui du jeu.
  for (const [i, idee] of IDEES.entries()) {
    const id = ids[i] as string
    jour(idee.jour)
    for (let n = 1; n <= idee.votes; n += 1) await commande(collegue(n), 'soutenirIdee', { id })
    for (const p of idee.soutiens ?? []) await commande(p, 'soutenirIdee', { id })
  }
  // Chloé soutient quelques idées (elles forment « Mes matchs »), en laisse d'autres au matcher.
  jour('2026-11-23')
  for (const i of [2, 8, 7, 11]) await commande(CHLOE, 'soutenirIdee', { id: ids[i] as string })
  await commande(CHLOE, 'passerIdee', { id: ids[9] as string, passee: true })
  jour('2026-11-24')
  for (const [i, idee] of IDEES.entries()) {
    for (const [auteur, texte] of idee.commentaires ?? []) await commande(auteur, 'commenterIdee', { id: ids[i] as string, texte })
  }
  await decider(commande, jour, ids)
  // Ménage (I5) : l'architecte archive un doublon ; le passage du planificateur (identité `systeme`, joué par la composition) archive ensuite l'idée dont la durée de vie est dépassée.
  jour('2026-11-25')
  for (const [i, idee] of IDEES.entries()) {
    if (idee.archivee === 'manuel') await commande(ARCHITECTE, 'archiverIdees', { ids: [ids[i] as string], motif: 'Doublon avec le suivi en ligne des commandes distributeurs' })
  }
  void PORTEUR
}
