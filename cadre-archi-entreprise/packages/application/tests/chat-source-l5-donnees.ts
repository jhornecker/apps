import type { Proposition } from '@cadre/domaine'

// UX-E13-L5 : données communes des tests de la vue et des fixtures du front (une source de lignes à arbitrer, une question, un tableau lu).

export const T = '2026-12-08T10:00:00.000Z'
export const ligne = (n: number) => ({
  cible: `INI-${String(100 + n)}`, rang: 10 + n, titre: `Initiative ${String(n)}`, empreinte: 'emp', issue: 'modifiee', raison: null, motif: null, champ: null,
  valeurs: [{ champ: 'coutBuild', avant: { genre: 'montant', euros: 1000 }, apres: { genre: 'montant', euros: 2000 } }], cibles: [{ champ: 'coutBuild', valeur: 2000 }], bilan: null,
})
export const SECRET = 'Passerelle-confidentielle'
export const source = (arbitrage: 'aucun' | 'chat' | 'fichier', surcharge: object = {}) => ({
  lecture: 'TAB-1', genre: 'document', fichier: 'F1', nom: 'suivi.xlsx', feuille: 'Projets', type: 'initiative',
  colonnes: [{ rang: 2, entete: 'Montant', role: 'champ', champ: 'coutBuild', etat: 'sure', raison: null }],
  aProbleme: [{ rang: 200, cible: null, libelle: SECRET, probleme: 'nom_ambigu', champ: null, brut: 'valeur-brute-secrete', candidats: [{ id: 'INI-021', titre: 'Titre-candidat' }], valeurs: [{ champ: 'coutBuild', valeur: 1234 }] },
  { rang: 201, cible: null, libelle: 'Portail inconnu', probleme: null, champ: null, brut: null, candidats: [], valeurs: [] }],
  comptes: { lues: 4, sures: 2, problemes: 1, decisions: arbitrage === 'fichier' ? 6 : 1, nonModifiables: 0, inchangees: 0, sansCorrespondance: 1, ignorees: 0, lignesFichier: arbitrage === 'fichier' ? 2 : 0, colonnesUtilisees: 1, colonnesIncertainesIgnorees: 0 },
  associations: [{ rang: 2, entete: 'Montant', champ: 'coutBuild' }],
  arbitrage, depuisArbitrage: false, ...surcharge,
})
export const proposition = (arbitrage: 'aucun' | 'chat' | 'fichier', statut = 'en_attente'): Proposition => ({
  id: 'PRO-1', jeton: 'a'.repeat(48), creeLe: T, expireLe: T, statut, fondeeSurDonnees: true, objets: [], synthese: [], resultat: [], erreur: null, prealables: [], collecte: null, modification: null, creation: null,
  masse: { origine: { genre: 'source', source: source(arbitrage) }, lignes: [ligne(1), ligne(2)], comptes: { lignes: 2, modifiees: 2, inchangees: 0, refusees: 0 }, alertes: [], infos: [], traitees: 0, bilan: null, progresLe: null, arretDemande: false },
}) as unknown as Proposition

export const tableau = {
  id: 'TAB-1', genre: 'document', fichier: 'F1', message: null, nom: 'suivi.xlsx', feuille: 'Projets', type: 'initiative', empreinte: 'e'.repeat(16), lignes: 3, profils: [], colonnes: [],
  questions: [{ id: 'QST-1', nature: 'colonne', code: 'unite_contradictoire', colonne: 2, entete: 'Montant', ligne: null, champ: 'coutBuild', brut: null, choix: [{ cle: 'euros' }, { cle: 'milliers_euros' }, { cle: 'ne_pas_utiliser' }], reponse: null },
    { id: 'QST-2', nature: 'ligne', code: 'nom_ambigu', colonne: null, entete: null, ligne: 37, champ: null, brut: 'Passerelle API', type: 'initiative', choix: [{ cle: 'INI-021', objet: 'INI-021', titre: 'Passerelle API' }, { cle: 'INI-034', objet: 'INI-034', titre: 'Passerelle API v2' }, { cle: 'ignorer_ligne' }], reponse: null },
    { id: 'QST-3', nature: 'ligne', code: 'double_dans_source', colonne: null, entete: null, ligne: 58, champ: null, brut: 'Facturation électronique', type: 'initiative', choix: [{ cle: 'ligne_58' }, { cle: 'ligne_143' }, { cle: 'ignorer_ligne' }], reponse: null }],
  depuisArbitrage: false, modele: 'm', versionPrompt: '1', creeLe: T,
}
