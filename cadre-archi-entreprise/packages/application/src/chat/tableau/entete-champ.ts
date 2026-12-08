import { comparable } from '../modification/comparable.ts'

/**
 * Accord entre l'en-tête d'une colonne et le champ que le modèle lui associe (UX-E13-L5, § 5, résistance à un modèle faible). Le modèle **propose**, le code **contrôle** : une colonne
 * « Coût par personne (€) » associée à un champ de budget, ou « Build » associée au run, ne passe pas sans question. Pure : aucun accès aux cellules, aucun appel.
 *
 * L'en-tête s'accorde avec le champ si l'un de ses mots (sans accents, sans pluriel) est un mot du **libellé** du champ (sans ce qui est entre parenthèses) ou l'un des mots
 * d'un **synonyme** de la table ci-dessous. Un en-tête sans mot commun n'est jamais rejeté : il devient une question oui ou non (`entete_incertain`).
 */

const MOTS_VIDES: ReadonlySet<string> = new Set([
  'de', 'du', 'des', 'la', 'le', 'les', 'en', 'et', 'au', 'aux', 'par', 'pour', 'sur', 'dans', 'un', 'une', 'd', 'l', 'a', 'ou',
  // Trop généraux pour dire un champ : ils s'accordent avec tout (« note », « date », « liste »…).
  'note', 'liste', 'texte', 'libre', 'apres', 'avant', 'date', 'nombre', 'type', 'code',
])

const racine = (mot: string): string => (mot.length > 3 && /[sx]$/.test(mot) ? mot.slice(0, -1) : mot)
const motsDe = (texte: string): string[] => comparable(texte).split(' ').filter((m) => m.length >= 2 && !MOTS_VIDES.has(m)).map(racine)

/** Ce que l'on écrit dans un tableau pour dire un champ, au-delà de son libellé (vocabulaire de Cadre, jamais une donnée d'utilisateur). */
const SYNONYMES: Readonly<Record<string, readonly string[]>> = {
  priorite: ['prio', 'priorite', 'p1 p2 p3'],
  valeurMetier: ['valeur', 'vm', 'apport', 'benefice'],
  urgence: ['urgent', 'urgence'],
  reductionRisque: ['risque'],
  effetLevier: ['levier'],
  taille: ['taille', 'wsjf', 'effort', 'complexite', 'sizing'],
  natureValeur: ['nature', 'type de valeur'],
  valeurAttendue: ['valeur attendue', 'benefices attendus'],
  statut: ['statut', 'etat', 'status', 'avancement'],
  statutBudget: ['budget', 'statut budgetaire'],
  portefeuille: ['pf', 'perimetre', 'famille', 'domaine'],
  origine: ['provenance', 'source', 'demandeur'],
  demarrage: ['debut', 'start', 'lancement', 'demarrage'],
  dateSouhaitee: ['souhaitee', 'souhaite', 'livraison', 'echeance'],
  dureeTrimestres: ['duree', 'trimestres'],
  chargeJh: ['charge', 'jh', 'jours', 'homme', 'effort'],
  confiance: ['confiance', 'fiabilite'],
  accompagnementPct: ['accompagnement'],
  run: ['run', 'recurrent', 'exploitation', 'fonctionnement', 'maintenance'],
  sousEnveloppes: ['capex', 'opex', 'enveloppe', 'chiffrage', 'investissement', 'build', 'interne', 'externe', 'regie', 'forfait'],
  porteur: ['porteur', 'owner', 'proprietaire', 'chef de projet'],
  sponsor: ['sponsor', 'commanditaire'],
  responsableMetier: ['metier', 'maitrise ouvrage', 'moa'],
  responsableIt: ['it', 'dsi', 'maitrise oeuvre', 'moe'],
  responsable: ['responsable', 'owner'],
  decideur: ['decideur', 'decision'],
  editeur: ['editeur', 'fournisseur', 'vendor'],
  finSupport: ['support', 'fin de vie', 'eol'],
  time: ['time', 'tolerer', 'investir', 'migrer', 'eliminer'],
  hebergement: ['hebergement', 'hosting', 'cloud'],
  criticite: ['criticite', 'critique', 'criticality'],
  gravite: ['gravite', 'severite'],
  maturiteActuelle: ['actuelle', 'actuel', 'as is'],
  maturiteCible: ['cible', 'target', 'to be'],
  horizon: ['horizon', 'annee'],
  organe: ['organe', 'instance', 'comite'],
  dureeMin: ['duree', 'minutes'],
  equipe: ['equipe', 'team', 'squad'],
  tags: ['tags', 'etiquettes', 'mots cles'],
  corps: ['description', 'commentaire', 'detail', 'details'],
  titre: ['titre', 'nom', 'libelle', 'intitule'],
}

/**
 * Une ressource, un agent, un jour-homme : « coût par personne », « par agent », « par jour » ne disent jamais un montant de projet. Le montant d'un projet n'est jamais « par personne ».
 */
const PAR_PERSONNE = /\b(par|a la|a l|chaque) (personne|agent|collaborateur|salarie|ressource|etp|jh|jour|homme|individu|tete|utilisateur)s?\b|\bunitaire\b/

const vocabulaire = (cle: string, libelle: string): ReadonlySet<string> =>
  new Set([...motsDe(libelle.replaceAll(/\([^)]*\)/g, ' ')), ...(SYNONYMES[cle] ?? []).flatMap(motsDe)])

/**
 * `true` si l'en-tête dit bien ce champ. `libelle` est celui que Cadre donne au champ (le même que celui du modèle, `libelleChamp`). Un en-tête sans lettre ni chiffre ne dit rien :
 * `false` (la règle des en-têtes trop courts reste celle de `verifierColonnes`).
 */
export const enteteAccordee = (entete: string, cle: string, libelle: string, genre: string): boolean => {
  const t = comparable(entete)
  if (t === '') return false
  if (PAR_PERSONNE.test(t) && cle !== 'chargeJh') return false
  const vocab = vocabulaire(cle, libelle)
  const mots = motsDe(entete)
  // Un champ de montant ne s'accorde qu'avec un en-tête de budget : « Capex », « Opex », « Run », « Chiffrage »…, jamais avec un simple mot proche (« Coût par personne »).
  void genre
  return mots.some((m) => vocab.has(m))
}
