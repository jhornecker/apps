import { CATALOGUE_SAISIE, Conversation, NoteModification, Proposition, TYPES_SAISIE } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AleatoireFixe, AssistantFactice, composerUseCases, DepotConversationsMemoire } from '../src/index.ts'
import { monde } from './outils.ts'

// UX-E13-L1 : données des tests front (`packages/front/tests/socle/modification-fixtures.ts`, `-u` régénère).
// Au contrat, les vues sont construites par `vueProposition` (via `lireConversation`) sur des `Proposition` validées par zod ;
// à la jonction, elles viennent des use cases réels (le fichier est alors régénéré).

const T = '2026-12-08T10:00:00.000Z'
const EXPIRE = '2026-12-08T10:30:00.000Z'
const CONV = 'CNV-0123456789ab'
const jeton = (n: number): string => String(n).repeat(48).slice(0, 48)

const code = (c: string) => ({ genre: 'code', code: c })
const vide = { genre: 'vide' }
const lignePriorite = { champ: 'priorite', avant: code('p2'), apres: code('p1'), derive: false }

const proposition = (n: number, modification: object, surcharge: object = {}) =>
  Proposition.parse({
    id: `PRO-${String(n)}`, jeton: jeton(n), creeLe: T, expireLe: EXPIRE, statut: 'en_attente', fondeeSurDonnees: false, objets: [], synthese: [], resultat: [], erreur: null,
    modification: { empreinte: `emp-${String(n)}`, bilan: [], alertes: [], infos: [], ...modification }, ...surcharge,
  })

const priorite = (cible: string, titre: string, infos: object[] = [], alertes: object[] = []) => ({
  cible, type: 'initiative', titre, changements: [{ champ: 'priorite', valeur: 'p1' }], lignes: [lignePriorite], infos, alertes,
})
const budget = {
  cible: 'INI-001', type: 'initiative', titre: 'Portail self-service distributeurs',
  changements: [{ champ: 'sousEnveloppes', valeur: { mode: 'remplacer', lignes: [{ montant: 500_000, nature: 'capex', source: 'externe', libelle: null }] } }, { champ: 'run', valeur: { annuel: 50_000, nature: 'autre', debut: 'livraison' } }],
  lignes: [
    { champ: 'sousEnveloppes', avant: vide, apres: { genre: 'sous_enveloppes', lignes: [{ montant: 500_000, nature: 'capex', source: 'externe', libelle: null }], total: 500_000 }, derive: false },
    { champ: 'run', avant: vide, apres: { genre: 'run', annuel: 50_000, nature: 'autre', debut: 'livraison' }, derive: false },
    { champ: 'coutTotalDemande', avant: { genre: 'montant', euros: 0 }, apres: { genre: 'montant', euros: 500_000 }, derive: true },
  ],
  infos: [{ code: 'valeur_par_defaut', parametres: { champ: 'run' } }], alertes: [],
}
const bilan = (...etapes: [string, string, object | null][]) => etapes.map(([commande, statut, erreur]) => ({ commande, statut, erreur }))

const propositions = [
  // Scénario 1 : demande simple sur une fiche, plafond respecté
  proposition(1, priorite('INI-007', 'Entrepôt de données cloud', [{ code: 'plafond_p1_respecte', parametres: { portefeuille: 'finance', nombre: 3, plafond: 3 } }])),
  proposition(2, priorite('INI-007', 'Entrepôt de données cloud', [{ code: 'plafond_p1_respecte', parametres: { portefeuille: 'finance', nombre: 3, plafond: 3 } }]), { statut: 'executee' }),
  // Scénario 2 : chiffrage (capex externe + run), valeurs par défaut dites
  proposition(3, budget),
  proposition(4, { ...budget, bilan: bilan(['definirSousEnveloppes', 'appliquee', null], ['definirRunInitiative', 'appliquee', null]) }, { statut: 'executee' }),
  // Scénario 3 : alerte de plafond, qui ne bloque pas
  proposition(5, priorite('INI-011', 'Observabilité de la plateforme', [{ code: 'alerte_non_bloquante', parametres: {} }], [{ code: 'plafond_p1_depasse', parametres: { portefeuille: 'socle', plafond: 4, nombre: 5 } }])),
  proposition(6, { ...priorite('INI-011', 'Observabilité de la plateforme', [{ code: 'alerte_non_bloquante', parametres: {} }], [{ code: 'plafond_p1_depasse', parametres: { portefeuille: 'socle', plafond: 4, nombre: 5 } }]), bilan: bilan(['definirPriorite', 'appliquee', null]) }, { statut: 'executee' }),
  // Exécution partielle : la deuxième commande est refusée, les suivantes ne sont pas tentées
  proposition(7, {
    cible: 'INI-006', type: 'initiative', titre: 'Référentiel client unique',
    changements: [{ champ: 'priorite', valeur: 'p1' }, { champ: 'statutBudget', valeur: 'engagee' }, { champ: 'statut', valeur: 'en_instruction' }],
    lignes: [lignePriorite, { champ: 'statutBudget', avant: code('qualifiee'), apres: code('engagee'), derive: false }, { champ: 'statut', avant: code('en_qualification'), apres: code('en_instruction'), derive: false }],
    bilan: bilan(['definirPriorite', 'appliquee', null], ['definirStatutBudget', 'echec', { code: 'non_autorise' }], ['changerStatut', 'non_tentee', null]),
  }, { statut: 'echec' }),
  // Conflit : l'objet a changé entre la carte et le « oui » ; rien n'est écrit
  proposition(8, priorite('INI-011', 'Observabilité de la plateforme'), { statut: 'echec', erreur: { code: 'conflit_modification' } }),
  // Expirée
  proposition(9, priorite('INI-007', 'Entrepôt de données cloud'), { statut: 'expiree' }),
  // Lot, texte long et date, pour la mise en forme des valeurs
  proposition(10, {
    cible: 'INI-009-L1', type: 'lot', titre: 'Cadrage', changements: [{ champ: 'livrables', valeur: 'x' }, { champ: 'demarrage', valeur: '2027-T3' }],
    lignes: [
      { champ: 'livrables', avant: { genre: 'texte_long', extrait: 'Note de cadrage', longueur: 15 }, apres: { genre: 'texte_long', extrait: 'Note de cadrage et plan de migration', longueur: 36 }, derive: false },
      { champ: 'demarrage', avant: vide, apres: { genre: 'trimestre', trimestre: '2027-T3' }, derive: false },
    ],
  }),
]

const message = (role: 'utilisateur' | 'assistant', texte: string, plus: object = {}) => ({ role, date: T, texte, ...plus })

const conversation = Conversation.parse({
  id: CONV, proprietaire: 'a.durand', titre: 'La priorité est 1', creeLe: T, modifieLe: T, enCours: null, fichiers: [],
  messages: [
    message('utilisateur', 'la priorité est 1', { contexte: { page: 'fiche', objet: 'INI-007', type: 'initiative', titre: 'Entrepôt de données cloud', statut: 'en_instruction', onglet: 'synthese' } }),
    message('assistant', 'Je passe INI-007 Entrepôt de données cloud en P1 (elle est en P2). Je confirme ?', { blocs: [{ type: 'proposition', proposition: 'PRO-2' }] }),
    message('utilisateur', 'oui'),
    message('assistant', '', { blocs: [{ type: 'resultat', proposition: 'PRO-2' }] }),
  ],
  propositions: propositions.slice(0, 2),
})

describe('données des tests front de la saisie par l\'assistant', () => {
  it('chaque proposition est valide ; une exécutée perd son jeton dans la vue', () => {
    expect(propositions).toHaveLength(10)
    for (const p of propositions) expect(p.modification).not.toBeNull()
  })

  it('génère `front/tests/socle/modification-fixtures.ts` (`-u` régénère)', async () => {
    const m = monde(['architecte'])
    const conversations = new DepotConversationsMemoire()
    const assistant = new AssistantFactice([], true, [])
    const cas = composerUseCases({ ...m.deps, assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe() })
    const vues = []
    for (const p of propositions) {
      const c = await conversations.creer('a.durand', T)
      await conversations.ecrire({ ...c, propositions: [p] })
      const v = await cas.lireConversation({ id: c.id })
      vues.push(v.ok ? v.valeur.propositions[0] : null)
    }
    const c = await conversations.creer('a.durand', T)
    await conversations.ecrire({ ...conversation, id: c.id })
    const lue = await cas.lireConversation({ id: c.id })
    const lecture = lue.ok ? { ...lue.valeur, id: CONV } : null
    const [attente, executee, budgetAttente, budgetExecutee, plafondAttente, plafondExecutee, partielle, conflit, expiree, lot] = vues
    const note = NoteModification.parse({ action: 'definirPriorite', canal: 'assistant', saisie: `${CONV}.PRO-2` })
    const entree = { instant: T, auteur: 'a.durand', horsApplication: false, note, changements: [{ champ: 'priorite', cle: null, avant: 'p2', apres: 'p1' }], corpsModifie: false }
    const champs = Object.fromEntries(TYPES_SAISIE.map((t) => [t, CATALOGUE_SAISIE[t].map((c) => c.champ)]))
    const exporter = (nom: string, type: string, valeur: unknown): string => `export const ${nom}: ${type} = ${JSON.stringify(valeur, null, 2)}\n`
    const module = [
      '// Généré par packages/application/tests/chat-modification-fixtures.test.ts (saisie par l\'assistant, UX-E13-L1) : ne pas modifier à la main.',
      "import type { ConversationVueApi, PropositionVueApi } from '~/utils/chat'",
      "import type { EntreeHistoriqueApi } from '~/utils/historique'",
      '',
      '/** Scénario 1 : « la priorité est 1 » sur INI-007 (maquette assistant-saisie). */',
      exporter('prioriteEnAttente', 'PropositionVueApi', attente),
      exporter('prioriteExecutee', 'PropositionVueApi', executee),
      '/** Scénario 2 : capex externe et run sur INI-001 ; le run prend ses valeurs par défaut. */',
      exporter('budgetEnAttente', 'PropositionVueApi', budgetAttente),
      exporter('budgetExecutee', 'PropositionVueApi', budgetExecutee),
      '/** Scénario 3 : alerte de plafond de P1 sur INI-011, qui ne bloque pas. */',
      exporter('plafondEnAttente', 'PropositionVueApi', plafondAttente),
      exporter('plafondExecutee', 'PropositionVueApi', plafondExecutee),
      '/** Cas limites : exécution partielle (bilan par étape), conflit d\'empreinte, expirée, lot avec texte long et trimestre. */',
      exporter('partielle', 'PropositionVueApi', partielle),
      exporter('conflit', 'PropositionVueApi', conflit),
      exporter('expiree', 'PropositionVueApi', expiree),
      exporter('lot', 'PropositionVueApi', lot),
      '/** Conversation relue : message avec contexte, carte, « oui » tapé, bloc `resultat`. */',
      exporter('conversationAvecResultat', 'ConversationVueApi', lecture),
      '/** Entrée d\'historique d\'une écriture de l\'assistant (`canal`, `saisie`). */',
      exporter('historiqueAssistant', 'EntreeHistoriqueApi', entree),
      '/** Champs du catalogue de saisie, par type : chacun doit avoir son libellé (`chat.champ` ou `fiche.champ`). */',
      exporter('CHAMPS_SAISIE', 'Record<string, readonly string[]>', champs),
    ].join('\n')
    await expect(module).toMatchFileSnapshot('../../front/tests/socle/modification-fixtures.ts')
  })
})
