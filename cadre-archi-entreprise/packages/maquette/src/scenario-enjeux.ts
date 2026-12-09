import type { creerRouteur } from './routeur.ts'
import type { HorlogeMaquette } from './horloge.ts'
import type { DefinitionStrategique, ResultatCle } from './enjeux-okr.ts'

/**
 * Enjeux en OKR (jeu « Brico Dépôt » de la maquette 08) : neuf enjeux opérationnels et leurs gaps, créés par les vraies commandes du back ;
 * la hiérarchie (3 enjeux stratégiques) et les résultats clés sont simulés (`enjeux-okr.ts`, À REMONTER CÔTÉ SERVEUR). Les dix enjeux du jeu d'origine
 * restent en place : ils apparaissent « non rattachés », comme après la migration (à rattacher par le client).
 */
type Routeur = ReturnType<typeof creerRouteur>
const rc = (libelle: string, actuel: string, cible: string, progression: number, mode: ResultatCle['mode']): Omit<ResultatCle, 'id'> => ({ libelle, actuel, cible, progression, mode })

type Brouillon = { code: string; titre: string; porteur: string; horizon: number; valide: boolean; indicateur: string; resultatsCles: Omit<ResultatCle, 'id'>[]; gaps: { titre: string; priorite: 'basse' | 'moyenne' | 'haute'; actuel: string; cible: string }[] }
const strategiques: { code: string; titre: string; porteur: string; horizon: number; operationnels: Brouillon[] }[] = [
  { code: 'S1', titre: 'Défendre le leadership prix (discount)', porteur: 'Direction générale', horizon: 2027, operationnels: [
    { code: 'O1.1', titre: 'Réduire le coût du SI par magasin', porteur: 'l.petit', horizon: 2027, valide: true, indicateur: 'Coût du SI par magasin', resultatsCles: [rc('Coût du SI par magasin', '−6 %', 'cible −15 %', 40, 'saisi')], gaps: [
      { titre: 'Postes magasin hétérogènes', priorite: 'moyenne', actuel: 'Trois modèles de poste en parc', cible: 'Un poste standard' },
      { titre: 'Licences applicatives sous-utilisées', priorite: 'haute', actuel: 'Licences payées par magasin sans suivi d\'usage', cible: 'Licences ajustées à l\'usage réel' } ] },
    { code: 'O1.2', titre: 'Mutualiser avec les plateformes du groupe Kingfisher', porteur: 'k.leroy', horizon: 2027, valide: true, indicateur: 'Applications sur socle groupe', resultatsCles: [rc('Applications sur socle groupe', '52 %', '40 % → 70 %', 40, 'calcule')], gaps: [
      { titre: 'Catalogue produit propre à l\'enseigne', priorite: 'haute', actuel: 'Catalogue local distinct du groupe', cible: 'Catalogue groupe adopté' } ] },
    { code: 'O1.3', titre: 'Automatiser la fixation des prix et la veille concurrentielle', porteur: 'm.martin', horizon: 2027, valide: true, indicateur: 'Références repricées automatiquement', resultatsCles: [rc('Références repricées automatiquement', '61 %', 'cible 90 %', 68, 'saisi')], gaps: [
      { titre: 'Relevés de prix concurrents manuels', priorite: 'moyenne', actuel: 'Relevés saisis par les magasins', cible: 'Flux automatique de relevés' } ] },
  ] },
  { code: 'S2', titre: 'Réussir l\'omnicanal', porteur: 'Direction e-commerce et magasins', horizon: 2028, operationnels: [
    { code: 'O2.1', titre: 'Fiabiliser le stock visible en ligne', porteur: 'j.roux', horizon: 2027, valide: true, indicateur: 'Précision du stock magasin', resultatsCles: [rc('Précision du stock magasin', '91 %', '85 % → 97 %', 50, 'saisi'), rc('Un seul référentiel stock', '1 / 3 étapes', 'jalon', 33, 'jalon')], gaps: [
      { titre: 'Stock magasin synchronisé une fois par nuit', priorite: 'haute', actuel: 'Mise à jour du stock en différé', cible: 'Stock mis à jour en continu' },
      { titre: 'Deux référentiels de stock en parallèle', priorite: 'haute', actuel: 'Référentiels magasin et entrepôt séparés', cible: 'Un seul référentiel stock' } ] },
    { code: 'O2.2', titre: 'Développer le retrait en magasin et la livraison', porteur: 'j.roux', horizon: 2027, valide: true, indicateur: 'Délai click & collect', resultatsCles: [rc('Délai click & collect', '1 h 35', '2 h → 1 h', 35, 'saisi')], gaps: [
      { titre: 'Préparation de commande sans outil dédié', priorite: 'moyenne', actuel: 'Préparation sur papier', cible: 'Application de préparation en magasin' } ] },
    { code: 'O2.3', titre: 'Ouvrir le SI par les API', porteur: 'k.leroy', horizon: 2028, valide: false, indicateur: 'Flux produit, prix, stock en API', resultatsCles: [rc('Flux produit, prix, stock en API', '46 %', '30 % → 80 %', 32, 'calcule')], gaps: [] },
  ] },
  { code: 'S3', titre: 'Fiabiliser et sécuriser l\'exploitation', porteur: 'DSI', horizon: 2027, operationnels: [
    { code: 'O3.1', titre: 'Sortir de l\'obsolescence', porteur: 'k.leroy', horizon: 2027, valide: true, indicateur: 'Applis critiques sur techno hors support', resultatsCles: [rc('Applis critiques sur techno hors support', '22 %', '30 % → 5 %', 32, 'calcule')], gaps: [
      { titre: 'Caisses sous système hors support', priorite: 'haute', actuel: 'Système de caisse en fin de support', cible: 'Caisse sur socle supporté' },
      { titre: 'Bases de données en version obsolète', priorite: 'moyenne', actuel: 'Deux bases hors support', cible: 'Bases à jour' } ] },
    { code: 'O3.2', titre: 'Disponibilité caisses et logistique', porteur: 'a.dubois', horizon: 2027, valide: true, indicateur: 'Disponibilité en heures d\'ouverture', resultatsCles: [rc('Disponibilité en heures d\'ouverture', '99,6 %', 'cible 99,9 %', 80, 'saisi')], gaps: [
      { titre: 'Pas de bascule automatique des caisses', priorite: 'moyenne', actuel: 'Reprise manuelle en cas de panne', cible: 'Bascule automatique' } ] },
    { code: 'O3.3', titre: 'Conformité et sécurité', porteur: 'k.leroy', horizon: 2027, valide: true, indicateur: 'Applis critiques derrière le SSO', resultatsCles: [rc('Applis critiques derrière le SSO', '78 %', 'cible 100 %', 78, 'calcule'), rc('Plan de reprise testé', '0 / 1', 'jalon', 0, 'jalon')], gaps: [
      { titre: 'Applications critiques hors SSO', priorite: 'haute', actuel: 'Authentification locale sur plusieurs applications', cible: 'Toutes derrière le SSO' },
      { titre: 'Plan de reprise jamais testé', priorite: 'haute', actuel: 'Plan écrit, sans exercice', cible: 'Exercice annuel réussi' } ] },
  ] },
]

export const jouerScenarioEnjeux = async (routeur: Routeur, horloge: HorlogeMaquette): Promise<DefinitionStrategique[]> => {
  const architecte = { utilisateur: () => ({ id: 'a.durand', roles: ['architecte'] as const }) }
  const commande = async <T>(nom: string, corps: unknown): Promise<T> => {
    const r = await routeur.appeler('POST', `/commandes/${nom}`, corps, architecte)
    if (r === undefined || r.statut >= 400) throw new Error(`scenario_maquette_enjeux: ${nom} ${JSON.stringify(corps)} -> ${JSON.stringify(r?.corps)}`)
    return r.corps as T
  }
  horloge.regler('2026-11-29T08:45:00.000Z')
  const definitions: DefinitionStrategique[] = []
  let numeroResultat = 0
  for (const s of strategiques) {
    const operationnels: DefinitionStrategique['operationnels'] = []
    for (const o of s.operationnels) {
      const { id } = await commande<{ id: string }>('creerEnjeu', { titre: o.titre, origine: o.valide ? 'sdsi' : 'initiative', porteur: o.porteur, indicateur: o.indicateur, horizon: o.horizon })
      for (const g of o.gaps) await commande('creerGap', { titre: g.titre, priorite: g.priorite, etatActuel: g.actuel, etatCible: g.cible, enjeu: id })
      operationnels.push({ code: o.code, enjeu: id, resultatsCles: o.resultatsCles.map((r) => ({ id: `RC-${String(++numeroResultat).padStart(2, '0')}`, ...r })) })
    }
    definitions.push({ code: s.code, titre: s.titre, porteur: s.porteur, horizon: s.horizon, operationnels })
  }
  return definitions
}
