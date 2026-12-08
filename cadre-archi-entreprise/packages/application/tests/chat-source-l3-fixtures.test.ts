import { Conversation, NoteModification, Proposition } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AleatoireFixe, ApercuValeur, apercuValeur, AssistantFactice, composerUseCases, DepotConversationsMemoire } from '../src/index.ts'
import { monde } from './outils.ts'
import { mondeValeur } from './valeur-fictive.ts'

// UX-E13-L3 : données des tests front (`packages/front/tests/socle/source-l3-fixtures.ts`, `-u` régénère).
// Au contrat, les vues sont construites par `vueProposition` (via `lireConversation`) sur des objets validés par zod ; à la jonction, elles
// viennent des use cases réels (le fichier est alors régénéré).

const T = '2026-12-08T10:00:00.000Z'
const EXPIRE = '2026-12-08T10:30:00.000Z'
const CONV = 'CNV-0123456789ab'
const jeton = (n: number): string => String(n % 10).repeat(48)

const vide = { genre: 'vide' }
const texte = (t: string) => ({ genre: 'texte', texte: t })
const nombre = (n: number) => ({ genre: 'nombre', nombre: n })
const trimestre = (t: string) => ({ genre: 'trimestre', trimestre: t })
const codes = (...c: string[]) => ({ genre: 'codes', codes: c })
const signal = (c: string, parametres: Record<string, string | number> = {}) => ({ code: c, parametres })

// --- Extraits retrouvés (le serveur en pose le repère) ----------------------------------------------------------------

const message = { genre: 'message' }
const passage = (repere: string) => ({ genre: 'passage', repere })
const question = (q: string, validee: boolean) => ({ genre: 'question', question: q, validee })
const extrait = (e: string, repere: object) => ({ extrait: e, repere })
const appui = (extraits: object[], remplace: boolean, motif: string | null = null) => ({ extraits, motif, remplace })
const ligne = (champ: string, avant: object, apres: object, a: object | null, note: object | null = null) => ({ champ, avant, apres, derive: false, note, appui: a })

const bilan = (...etapes: [string, string, object | null][]) => etapes.map(([commande, statut, erreur]) => ({ commande, statut, erreur }))
const modification = (n: number, cible: string, titre: string, lignes: object[], source: object | null, surcharge: object = {}, infos: object[] = [], alertes: object[] = []) =>
  Proposition.parse({
    id: `PRO-${String(n)}`, jeton: jeton(n), creeLe: T, expireLe: EXPIRE, statut: 'en_attente', fondeeSurDonnees: true, objets: [], synthese: [], resultat: [], erreur: null, prealables: [], ...surcharge,
    modification: { cible, type: 'initiative', titre, empreinte: `emp-${String(n)}`, changements: [{ champ: 'demarrage', valeur: '2027-T3' }], lignes, alertes, infos, bilan: [], source },
  })
const fondee = signal('fondee_sur_donnees')

// --- F06 : texte collé ------------------------------------------------------------------------------------------------

const DEMARRAGE = ligne('demarrage', trimestre('2028-T1'), trimestre('2027-T3'), appui([extrait('démarrera au troisième trimestre 2027', message)], true))
const PORTEUR = ligne('porteur', vide, texte('m.martin'), appui([extrait('porteur : m.martin', message)], false))
const sourceTexte = {
  lecture: 'SRC-1', genre: 'texte_colle', fichier: null, nom: null, nonTrouves: ['echeance'], ecartees: [{ champ: 'priorite', raison: 'champ_hors_cible' }], contradictions: [],
}
const texteColle = modification(1, 'INI-006', 'Référentiel client unique', [DEMARRAGE, PORTEUR], sourceTexte, {}, [fondee])

// Champ à préciser : le budget « 300 k » (capex ou opex, interne ou externe) est écarté, la question est posée après la carte ; la réponse produit
// une carte complète qui remplace la première.
const sourceAPreciser = { ...sourceTexte, nonTrouves: [], ecartees: [{ champ: 'sousEnveloppes', raison: 'a_preciser' }] }
const avantPrecision = modification(2, 'INI-006', 'Référentiel client unique', [DEMARRAGE], sourceAPreciser, { statut: 'remplacee' }, [fondee])
const BUDGET = ligne(
  'sousEnveloppes', vide, { genre: 'sous_enveloppes', lignes: [{ montant: 300_000, nature: 'capex', source: 'externe', libelle: null }], total: 300_000 },
  appui([extrait('budget de 300 k', message)], false), signal('precise_par_vous'),
)
const apresPrecision = modification(3, 'INI-006', 'Référentiel client unique', [DEMARRAGE, BUDGET], { ...sourceAPreciser, ecartees: [] }, {}, [fondee])

// --- F06 : document déposé (repères de passage, écartés, contradiction, non trouvés) ----------------------------------------

const sourceDocument = {
  lecture: 'SRC-2', genre: 'document', fichier: 'F1', nom: 'CR comité 3 décembre.docx', nonTrouves: ['sousEnveloppes', 'porteur'],
  ecartees: [
    { champ: 'priorite', raison: 'champ_hors_cible' }, { champ: 'dureeTrimestres', raison: 'extrait_introuvable' }, { champ: 'echeance', raison: 'contradiction' },
    { champ: 'dateSouhaitee', raison: 'valeur_illisible' }, { champ: 'categorie', raison: 'deja_a_cette_valeur' },
  ],
  contradictions: [{ champ: 'echeance', extraits: [extrait('livraison au T2 2028', passage('§ 2')), extrait('livraison fin 2028', passage('§ 4'))] }],
}
const documentLu = modification(4, 'INI-001', 'Portail self-service distributeurs', [
  ligne('demarrage', trimestre('2028-T1'), trimestre('2027-T3'), appui([extrait('lancement prévu au T3 2027', passage('diapositive 3'))], true)),
  ligne('sponsor', vide, texte('Direction commerciale'), appui([extrait('Sponsor : Direction commerciale', passage('diapositive 1')), extrait('porté par la Direction commerciale', passage('§ 2'))], false)),
], sourceDocument, {}, [fondee])
const documentExecute = modification(5, 'INI-001', 'Portail self-service distributeurs', [
  ligne('demarrage', trimestre('2028-T1'), trimestre('2027-T3'), appui([extrait('lancement prévu au T3 2027', passage('diapositive 3'))], true)),
], { ...sourceDocument, nonTrouves: [], ecartees: [], contradictions: [] }, { statut: 'executee' }, [fondee]) // bilan rempli ci-dessous
const documentExecuteBilan = Proposition.parse({ ...documentExecute, modification: { ...documentExecute.modification, bilan: bilan(['definirDemarrage', 'appliquee', null]) } })

// --- F07 : Qualification vers Valeur ------------------------------------------------------------------------------------

const sourceQualification = {
  lecture: 'SRC-3', genre: 'qualification', fichier: null, nom: null, nonTrouves: ['valeurAttendue'],
  ecartees: [{ champ: 'taille', raison: 'appui_insuffisant' }, { champ: 'priorite', raison: 'champ_hors_cible' }, { champ: 'reductionRisque', raison: 'contradiction' }],
  contradictions: [{ champ: 'reductionRisque', extraits: [extrait('aucun enjeu de sécurité identifié', { ...question('donnees', true) }), extrait('données sensibles de paiement', question('contraintes', false))] }],
}
const qualification = modification(6, 'INI-024', 'Assistant conversationnel client', [
  ligne('urgence', nombre(5), nombre(3), appui([extrait('mise en conformité attendue fin 2027', question('contraintes', false))], true, 'Échéance réglementaire à moyen terme.')),
  ligne('valeurMetier', vide, nombre(4), appui([extrait('réduit de moitié les appels au support', question('enjeu', true)), extrait('quatre mille clients concernés', question('utilisateurs', true))], false, 'Gain mesurable sur un grand nombre d\'utilisateurs.')),
  ligne('natureValeur', vide, codes('cout_evite', 'qualitatif'), appui([extrait('économie de 400 k€ de support par an', question('enjeu', true))], false, 'Un gain chiffré et un gain d\'image.')),
], sourceQualification, {}, [fondee])
const qualificationExpiree = Proposition.parse({ ...qualification, statut: 'expiree' })

// --- Conversation relue -------------------------------------------------------------------------------------------------

const lectures = [{
  id: 'SRC-2', usage: 'remplir_source', objet: 'INI-001', type: 'initiative', genre: 'document', fichier: 'F1', message: null, nom: 'CR comité 3 décembre.docx', empreinte: 'abcdef0123456789',
  champs: ['demarrage', 'sponsor'], demandes: [],
  retenues: [{ champ: 'demarrage', valeur: '2027-T3', motif: null, extraits: [extrait('lancement prévu au T3 2027', passage('diapositive 3'))] }], ecartees: [], contradictions: [],
  modele: 'modele-test', versionPrompt: '1', creeLe: T,
}]
const msg = (role: 'utilisateur' | 'assistant', t: string, plus: object = {}) => ({ role, date: T, texte: t, ...plus })
const conversation = Conversation.parse({
  id: CONV, proprietaire: 'a.durand', titre: 'Remplit la fiche depuis un compte rendu', creeLe: T, modifieLe: T, enCours: null, messages: [
    msg('utilisateur', 'Remplis la fiche avec le document F1.', { fichiers: ['F1'], contexte: { page: 'fiche', objet: 'INI-001', type: 'initiative', titre: 'Portail self-service distributeurs', statut: 'en_instruction', onglet: null } }),
    msg('assistant', 'J\'ai trouvé le démarrage au T3 2027 et le sponsor ; je n\'ai pas trouvé le budget ni le porteur. Je confirme ?', { blocs: [{ type: 'proposition', proposition: 'PRO-5' }] }),
    msg('assistant', 'Le budget de 300 k : capex ou opex, interne ou externe ?', { blocs: [{ type: 'question', question: 'Le budget de 300 k : capex ou opex, interne ou externe ?', choix: ['capex externe', 'capex interne', 'opex externe', 'opex interne'] }] }),
    msg('utilisateur', 'oui'),
    msg('assistant', '', { blocs: [{ type: 'resultat', proposition: 'PRO-5' }] }),
  ],
  fichiers: [{ id: 'F1', nom: 'CR comité 3 décembre.docx', format: 'docx', taille: 20_480, caracteres: 3_200, passages: [{ repere: 'diapositive 3', texte: 'lancement prévu au T3 2027' }], deposeLe: T }],
  propositions: [documentExecuteBilan], lectures,
})

// --- Historique (notes d'écriture) --------------------------------------------------------------------------------------

const notes = [
  NoteModification.parse({ action: 'definirDemarrage', canal: 'assistant', saisie: 'CNV-0123456789ab.PRO-2', source: { genre: 'texte_colle', nom: null } }),
  NoteModification.parse({ action: 'definirDemarrage', canal: 'assistant', saisie: 'CNV-0123456789ab.PRO-5', source: { genre: 'document', nom: 'CR comité 3 décembre.docx' } }),
  NoteModification.parse({ action: 'noterValeur', canal: 'assistant', saisie: 'CNV-0123456789ab.PRO-4', source: { genre: 'qualification', nom: null } }),
  NoteModification.parse({ action: 'definirDemarrage', canal: 'assistant', saisie: 'CNV-0123456789ab.PRO-3' }),
]

describe('données des tests front de L3 (remplir depuis une source, Qualification vers Valeur)', () => {
  it('chaque modification porte sa source et ses appuis ; les lectures restent dans la conversation', () => {
    for (const p of [texteColle, avantPrecision, apresPrecision, documentLu, documentExecuteBilan, qualification, qualificationExpiree]) {
      expect(p.modification?.source).not.toBeNull()
      for (const l of p.modification?.lignes ?? []) expect(l.appui?.extraits.length).toBeGreaterThan(0)
    }
    expect(conversation.lectures).toHaveLength(1)
    expect(notes.map((n) => n.source?.genre ?? null)).toEqual(['texte_colle', 'document', 'qualification', null])
  })

  it('génère `front/tests/socle/source-l3-fixtures.ts` (`-u` régénère)', async () => {
    const m = monde(['architecte'])
    const conversations = new DepotConversationsMemoire()
    const assistant = new AssistantFactice([], true, [])
    const cas = composerUseCases({ ...m.deps, assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe() })
    const lire = async (c: Conversation) => {
      const cree = await conversations.creer('a.durand', T)
      await conversations.ecrire({ ...c, id: cree.id })
      const v = await cas.lireConversation({ id: cree.id })
      return v.ok ? { ...v.valeur, id: c.id } : null
    }
    const base = { id: CONV, proprietaire: 'a.durand', titre: 'x', creeLe: T, modifieLe: T, enCours: null, fichiers: [], messages: [] }
    const propositions = [texteColle, avantPrecision, apresPrecision, documentLu, qualification, qualificationExpiree]
    const vues = await lire(Conversation.parse({ ...base, propositions }))
    const lue = await lire(conversation)
    const p = vues?.propositions ?? []

    // Aperçus de la Valeur : les quatre états du geste « Remplir avec l'assistant ».
    const v = await mondeValeur()
    const lu = await apercuValeur(v.deps)({ id: 'INI-001' })
    if (!lu.ok) throw new Error(JSON.stringify(lu.erreur))
    const apercu = (remplirAssistant: object) => ApercuValeur.parse({ ...lu.valeur, remplirAssistant })

    const lignes = [...p, ...(lue === null ? [] : lue.propositions)].flatMap((x) => x.modification?.lignes ?? [])
    const sources = [...p, ...(lue === null ? [] : lue.propositions)].flatMap((x) => (x.modification?.source === null || x.modification?.source === undefined ? [] : [x.modification.source]))
    const unique = (l: string[]): string[] => [...new Set(l)].sort()
    const signaux = unique([...p, ...(lue === null ? [] : lue.propositions)].flatMap((x) => [...(x.modification?.alertes ?? []), ...(x.modification?.infos ?? []), ...(x.modification?.lignes ?? []).flatMap((l) => (l.note === null ? [] : [l.note]))].map((s) => s.code)))
    const exporter = (nom: string, type: string, valeur: unknown): string => `export const ${nom}: ${type} = ${JSON.stringify(valeur, null, 2)}\n`
    const module = [
      '// Généré par packages/application/tests/chat-source-l3-fixtures.test.ts (remplir depuis une source, Qualification vers Valeur, UX-E13-L3) : ne pas modifier à la main.',
      "import type { ConversationVueApi, PropositionVueApi } from '~/utils/chat'",
      "import type { NoteApi } from '~/utils/historique'",
      "import type { ApercuValeurApi } from '~/utils/valeur'",
      '',
      '/** F06, texte collé (scénario 6) : démarrage remplacé et porteur posé, chacun avec son extrait ; « échéance » non trouvée, priorité écartée. */',
      exporter('texteColle', 'PropositionVueApi', p[0]),
      '/** F06, champ à préciser : le budget « 300 k » est écarté (`a_preciser`) ; la question est posée après la carte, qui sera remplacée. */',
      exporter('texteCollePrecisionDemandee', 'PropositionVueApi', p[1]),
      '/** F06, après la réponse : la carte complète, la ligne du budget porte la note « précisé par vous ». */',
      exporter('texteCollePrecise', 'PropositionVueApi', p[2]),
      '/** F06, document déposé : repères de passage (diapositive, §), un extrait par passage, valeurs écartées, contradiction et champs non trouvés. */',
      exporter('document', 'PropositionVueApi', p[3]),
      '/** F07 : notes « avant → après » avec la question citée, « réponse non validée », le motif, deux extraits ; écartés : réponse trop courte, priorité, contradiction. */',
      exporter('qualification', 'PropositionVueApi', p[4]),
      exporter('qualificationExpiree', 'PropositionVueApi', p[5]),
      '/** Conversation relue : document déposé, carte, question d\'un champ à préciser, « oui », résultat. Les lectures n\'y figurent jamais. */',
      exporter('conversationDocument', 'ConversationVueApi', lue),
      '/** F07 : les quatre états du geste « Remplir avec l\'assistant » dans l\'aperçu de la Valeur. */',
      exporter('apercuPermis', 'ApercuValeurApi', apercu({ permis: true, raison: null })),
      exporter('apercuAssistantInactif', 'ApercuValeurApi', apercu({ permis: false, raison: 'assistant_inactif' })),
      exporter('apercuRole', 'ApercuValeurApi', apercu({ permis: false, raison: 'role' })),
      exporter('apercuQualificationVide', 'ApercuValeurApi', apercu({ permis: false, raison: 'qualification_vide' })),
      '/** Notes d\'historique : une par genre de source, et une sans source (écriture de l\'assistant d\'avant L3). */',
      exporter('noteTexteColle', 'NoteApi', notes[0]),
      exporter('noteDocument', 'NoteApi', notes[1]),
      exporter('noteQualification', 'NoteApi', notes[2]),
      exporter('noteSansSource', 'NoteApi', notes[3]),
      '/** Ce que les fixtures émettent : chaque code doit avoir son texte (genres de source, raisons d\'écart, questions citées, signaux). */',
      exporter('GENRES_EMIS', 'readonly string[]', unique(sources.map((s) => s.genre))),
      exporter('RAISONS_EMISES', 'readonly string[]', unique(sources.flatMap((s) => s.ecartees.map((e) => e.raison)))),
      exporter('QUESTIONS_EMISES', 'readonly string[]', unique(lignes.flatMap((l) => (l.appui?.extraits ?? []).flatMap((e) => (e.repere.genre === 'question' ? [e.repere.question] : []))))),
      exporter('SIGNAUX_EMIS', 'readonly string[]', signaux),
    ].join('\n')
    await expect(module).toMatchFileSnapshot('../../front/tests/socle/source-l3-fixtures.ts')
  })
})
