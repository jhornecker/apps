import type { creerRouteur } from './routeur.ts'
import type { HorlogeMaquette } from './horloge.ts'
import { designeeMaquette } from './donnees-utilisateurs.ts'

/**
 * Enjeux en OKR (jeu « Brico Dépôt » de la maquette 08) : trois enjeux stratégiques, neuf enjeux opérationnels, leurs résultats clés et leurs gaps,
 * créés par les vraies commandes du serveur (`creerEnjeu`, `ajouterResultatCle`, `creerGap`). Plus rien n'est simulé : plafond, codes, progression
 * et valeurs « calculées par Cadre » viennent de `lireArbreEnjeux`. Les dix enjeux du jeu d'origine restent « non rattachés », comme après la
 * migration (à rattacher par le client) : `generer-jeu.ts` retire du jeu les stratégiques des seeds.
 */
type Routeur = ReturnType<typeof creerRouteur>
type Calcul = { code: 'part_applications_etiquette'; etiquette: string } | { code: 'part_applications_hors_support'; critiques: boolean } | { code: 'part_applications_conformes'; regle: string }
type Resultat = { libelle: string; mode: 'saisi' | 'jalon' | 'calcule'; unite: 'pourcentage' | 'nombre' | 'minutes'; depart?: number; actuel?: number; cible: number; calcul?: Calcul }
const mesure = (libelle: string, depart: number, actuel: number, cible: number, unite: Resultat['unite'] = 'pourcentage'): Resultat => ({ libelle, mode: 'saisi', unite, depart, actuel, cible })
const calcule = (libelle: string, depart: number, cible: number, calcul: Calcul): Resultat => ({ libelle, mode: 'calcule', unite: 'pourcentage', depart, cible, calcul })
const jalon = (libelle: string, actuel: number, cible: number): Resultat => ({ libelle, mode: 'jalon', unite: 'nombre', actuel, cible })

type Brouillon = { titre: string; porteur: string; horizon: number; valide: boolean; resultatsCles: Resultat[]; gaps: { titre: string; priorite: 'basse' | 'moyenne' | 'haute'; actuel: string; cible: string }[] }
const strategiques: { titre: string; porteur: string; horizon: number; operationnels: Brouillon[] }[] = [
  { titre: 'Défendre le leadership prix (discount)', porteur: 'Direction générale', horizon: 2027, operationnels: [
    { titre: 'Réduire le coût du SI par magasin', porteur: 'l.petit', horizon: 2027, valide: true, resultatsCles: [mesure('Évolution du coût du SI par magasin', 0, -6, -15)], gaps: [
      { titre: 'Postes magasin hétérogènes', priorite: 'moyenne', actuel: 'Trois modèles de poste en parc', cible: 'Un poste standard' },
      { titre: 'Licences applicatives sous-utilisées', priorite: 'haute', actuel: 'Licences payées par magasin sans suivi d\'usage', cible: 'Licences ajustées à l\'usage réel' } ] },
    { titre: 'Mutualiser avec les plateformes du groupe Kingfisher', porteur: 'k.leroy', horizon: 2027, valide: true, resultatsCles: [calcule('Applications sur socle groupe', 40, 70, { code: 'part_applications_etiquette', etiquette: 'socle groupe' })], gaps: [
      { titre: 'Catalogue produit propre à l\'enseigne', priorite: 'haute', actuel: 'Catalogue local distinct du groupe', cible: 'Catalogue groupe adopté' } ] },
    { titre: 'Automatiser la fixation des prix et la veille concurrentielle', porteur: 'm.martin', horizon: 2027, valide: true, resultatsCles: [mesure('Références repricées automatiquement', 0, 61, 90)], gaps: [
      { titre: 'Relevés de prix concurrents manuels', priorite: 'moyenne', actuel: 'Relevés saisis par les magasins', cible: 'Flux automatique de relevés' } ] },
  ] },
  { titre: 'Réussir l\'omnicanal', porteur: 'Direction e-commerce et magasins', horizon: 2028, operationnels: [
    { titre: 'Fiabiliser le stock visible en ligne', porteur: 'j.roux', horizon: 2027, valide: true, resultatsCles: [mesure('Précision du stock magasin', 85, 91, 97), jalon('Un seul référentiel stock (étapes)', 1, 3)], gaps: [
      { titre: 'Stock magasin synchronisé une fois par nuit', priorite: 'haute', actuel: 'Mise à jour du stock en différé', cible: 'Stock mis à jour en continu' },
      { titre: 'Deux référentiels de stock en parallèle', priorite: 'haute', actuel: 'Référentiels magasin et entrepôt séparés', cible: 'Un seul référentiel stock' } ] },
    { titre: 'Développer le retrait en magasin et la livraison', porteur: 'j.roux', horizon: 2027, valide: true, resultatsCles: [mesure('Délai click & collect', 120, 99, 60, 'minutes')], gaps: [
      { titre: 'Préparation de commande sans outil dédié', priorite: 'moyenne', actuel: 'Préparation sur papier', cible: 'Application de préparation en magasin' } ] },
    { titre: 'Ouvrir le SI par les API', porteur: 'k.leroy', horizon: 2028, valide: false, resultatsCles: [calcule('Applications exposées en API', 30, 80, { code: 'part_applications_etiquette', etiquette: 'api' })], gaps: [] },
  ] },
  { titre: 'Fiabiliser et sécuriser l\'exploitation', porteur: 'DSI', horizon: 2027, operationnels: [
    { titre: 'Sortir de l\'obsolescence', porteur: 'k.leroy', horizon: 2027, valide: true, resultatsCles: [calcule('Applications critiques sur techno hors support', 30, 5, { code: 'part_applications_hors_support', critiques: true })], gaps: [
      { titre: 'Caisses sous système hors support', priorite: 'haute', actuel: 'Système de caisse en fin de support', cible: 'Caisse sur socle supporté' },
      { titre: 'Bases de données en version obsolète', priorite: 'moyenne', actuel: 'Deux bases hors support', cible: 'Bases à jour' } ] },
    { titre: 'Disponibilité caisses et logistique', porteur: 'a.dubois', horizon: 2027, valide: true, resultatsCles: [mesure('Disponibilité en heures d\'ouverture', 98.4, 99.6, 99.9)], gaps: [
      { titre: 'Pas de bascule automatique des caisses', priorite: 'moyenne', actuel: 'Reprise manuelle en cas de panne', cible: 'Bascule automatique' } ] },
    { titre: 'Conformité et sécurité', porteur: 'k.leroy', horizon: 2027, valide: true, resultatsCles: [calcule('Applications conformes à la règle de sécurité', 50, 100, { code: 'part_applications_conformes', regle: 'REG-SEC-01' }), jalon('Plan de reprise testé', 0, 1)], gaps: [
      { titre: 'Applications critiques hors SSO', priorite: 'haute', actuel: 'Authentification locale sur plusieurs applications', cible: 'Toutes derrière le SSO' },
      { titre: 'Plan de reprise jamais testé', priorite: 'haute', actuel: 'Plan écrit, sans exercice', cible: 'Exercice annuel réussi' } ] },
  ] },
]

export const jouerScenarioEnjeux = async (routeur: Routeur, horloge: HorlogeMaquette): Promise<void> => {
  const architecte = { utilisateur: () => ({ id: 'a.durand', roles: ['architecte'] as const }) }
  const commande = async <T>(nom: string, corps: unknown): Promise<T> => {
    const r = await routeur.appeler('POST', `/commandes/${nom}`, corps, architecte)
    if (r === undefined || r.statut >= 400) throw new Error(`scenario_maquette_enjeux: ${nom} ${JSON.stringify(corps)} -> ${JSON.stringify(r?.corps)}`)
    return r.corps as T
  }
  horloge.regler('2026-11-29T08:45:00.000Z')
  for (const s of strategiques) {
    const strategique = await commande<{ id: string }>('creerEnjeu', { titre: s.titre, niveau: 'strategique', porteur: designeeMaquette(s.porteur), horizon: s.horizon })
    for (const o of s.operationnels) {
      const { id } = await commande<{ id: string }>('creerEnjeu', { titre: o.titre, origine: o.valide ? 'sdsi' : 'initiative', strategique: strategique.id, porteur: designeeMaquette(o.porteur), horizon: o.horizon })
      for (const r of o.resultatsCles) await commande('ajouterResultatCle', { enjeu: id, ...r })
      for (const g of o.gaps) await commande('creerGap', { titre: g.titre, priorite: g.priorite, etatActuel: g.actuel, etatCible: g.cible, echeance: `${String(o.horizon)}-12-31`, enjeu: id })
    }
  }
}
