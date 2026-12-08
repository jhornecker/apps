import { champsRemplissables, Conversation, ModificationProposee, Proposition } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  AleatoireFixe, ApercuValeur, AssistantFactice, composerUseCases, DepotConversationsMemoire, DesignationSource, EntreeRemplirDepuisSource, LIMITES_CHAT, NIVEAU_USAGE, PERMISSIONS, SortieLectureSource,
  USAGES_ASSISTANT, vueProposition,
} from '../src/index.ts'
import { champsCibles } from '../src/chat/source/champs-cibles.ts'
import { lireSource } from '../src/chat/source/lire-source.ts'
import { verifierLecture } from '../src/chat/source/verifier.ts'
import { gap } from '../src/contrats/index.ts'
import { monde } from './outils.ts'

// UX-E13-L3, commit de contrat : schémas, limites, droits, vue et bouchons. Le comportement (RG-SRC, RG-Q2V) est testé par `chat-source-*.test.ts` de la branche back.

const T = '2026-12-08T10:00:00.000Z'
const JETON = 'a'.repeat(48)
const extrait = { extrait: 'démarrera au troisième trimestre 2027', repere: { genre: 'passage', repere: '§ 2' } }
const modification = {
  cible: 'INI-006', type: 'initiative', titre: 'Référentiel client unique', empreinte: 'e1', changements: [{ champ: 'demarrage', valeur: '2027-T3' }],
  lignes: [{ champ: 'demarrage', avant: { genre: 'vide' }, apres: { genre: 'trimestre', trimestre: '2027-T3' }, derive: false, appui: { extraits: [extrait], motif: null, remplace: false } }],
  alertes: [], infos: [],
  source: { lecture: 'SRC-1', genre: 'document', fichier: 'F1', nom: 'CR.docx', nonTrouves: [], ecartees: [], contradictions: [] },
}
const proposition = Proposition.parse({ id: 'PRO-1', jeton: JETON, creeLe: T, expireLe: '2027-01-01T00:00:00.000Z', statut: 'en_attente', fondeeSurDonnees: true, objets: [], synthese: [], modification })

describe('usages et limites de L3', () => {
  it('remplir_source et valeur_qualification sont des usages du niveau analyse', () => {
    for (const u of ['remplir_source', 'valeur_qualification'] as const) {
      expect(USAGES_ASSISTANT).toContain(u)
      expect(NIVEAU_USAGE[u]).toBe('analyse')
    }
  })
  it('plafonds : 30 000 caractères, 20 lectures, extrait de 200, réponse de 15, 40 champs', () => {
    expect(LIMITES_CHAT).toMatchObject({ sourceCaracteres: 30_000, lecturesConversation: 20, extraitSource: 200, reponseAppuiMin: 15, champsSource: 40 })
  })
  it('l\'outil n\'est offert qu\'à ceux qui modifient (SAUF_LECTEUR)', () => {
    expect([...PERMISSIONS.remplirDepuisSource].sort()).toEqual(['architecte', 'decideur', 'porteur'])
  })
})

describe('entrée de l\'outil et sortie du modèle', () => {
  it('DesignationSource : le message par défaut est le message en cours ; un classeur ou un ID libre sont refusés', () => {
    expect(DesignationSource.parse({ genre: 'texte_colle' })).toEqual({ genre: 'texte_colle', message: 0 })
    expect(DesignationSource.safeParse({ genre: 'texte_colle', message: 6 }).success).toBe(false)
    expect(DesignationSource.safeParse({ genre: 'document', fichier: 'F1' }).success).toBe(true)
    expect(DesignationSource.safeParse({ genre: 'document', fichier: '../x' }).success).toBe(false)
    expect(DesignationSource.safeParse({ genre: 'qualification', texte: 'x' }).success).toBe(false)
  })
  it('EntreeRemplirDepuisSource : stricte ; jamais le texte de la source ; 12 champs et 6 précisions au plus', () => {
    const ok = { objet: 'INI-006', source: { genre: 'qualification' }, champs: ['urgence'], precisions: [{ champ: 'sousEnveloppes', valeur: [{ montant: '300 k', nature: 'capex' }] }] }
    expect(EntreeRemplirDepuisSource.safeParse(ok).success).toBe(true)
    expect(EntreeRemplirDepuisSource.safeParse({ ...ok, objet: '../etc' }).success).toBe(false)
    expect(EntreeRemplirDepuisSource.safeParse({ ...ok, texte: 'la source' }).success).toBe(false)
    expect(EntreeRemplirDepuisSource.safeParse({ ...ok, champs: Array.from({ length: 13 }, () => 'x') }).success).toBe(false)
  })
  it('SortieLectureSource : une citation obligatoire par proposition, deux par contradiction, forme stricte', () => {
    const citation = { extrait: 'T3 2027', repere: null }
    const sortie = { propositions: [{ champ: 'demarrage', valeur: 'T3 2027', motif: null, citations: [citation] }], contradictions: [{ champ: 'echeance', citations: [citation, citation] }] }
    expect(SortieLectureSource.safeParse(sortie).success).toBe(true)
    expect(SortieLectureSource.safeParse({ ...sortie, propositions: [{ ...sortie.propositions[0], citations: [] }] }).success).toBe(false)
    expect(SortieLectureSource.safeParse({ ...sortie, contradictions: [{ champ: 'echeance', citations: [citation] }] }).success).toBe(false)
    expect(SortieLectureSource.safeParse({ ...sortie, extra: 1 }).success).toBe(false)
  })
})

describe('vue d\'une modification depuis une source', () => {
  it('rend la source et l\'appui de chaque ligne, jamais l\'empreinte ni les changements normalisés', () => {
    const v = vueProposition(proposition)
    expect(v.modification?.source).toMatchObject({ lecture: 'SRC-1', genre: 'document', nom: 'CR.docx' })
    expect(v.modification?.lignes[0]?.appui?.extraits).toEqual([extrait])
    expect(JSON.stringify(v)).not.toContain('empreinte')
  })
  it('une modification d\'avant L3 se relit : appui et source nuls', () => {
    const avant = ModificationProposee.parse({ ...modification, lignes: [{ ...modification.lignes[0], appui: undefined }], source: undefined })
    expect(avant.source).toBeNull()
    expect(avant.lignes[0]?.appui).toBeNull()
  })
  it('lireConversation rend la source des propositions et ne rend jamais les lectures', async () => {
    const m = monde(['architecte'])
    const conversations = new DepotConversationsMemoire()
    const assistant = new AssistantFactice([], true, [])
    const cas = composerUseCases({ ...m.deps, assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe() })
    const c = await conversations.creer('a.durand', T)
    const lecture = {
      id: 'SRC-1', usage: 'remplir_source', objet: 'INI-006', type: 'initiative', genre: 'document', fichier: 'F1', message: null, nom: 'CR.docx', empreinte: 'abc', champs: ['demarrage'], demandes: [],
      retenues: [{ champ: 'demarrage', valeur: '2027-T3', motif: null, extraits: [extrait] }], ecartees: [], contradictions: [], modele: 'm', versionPrompt: '1', creeLe: T,
    }
    await conversations.ecrire(Conversation.parse({ ...c, propositions: [proposition], lectures: [lecture] }))
    const lue = await cas.lireConversation({ id: c.id })
    expect(lue.ok && lue.valeur.propositions[0]?.modification?.source?.lecture).toBe('SRC-1')
    expect(JSON.stringify(lue)).not.toContain('lectures')
    expect(JSON.stringify(lue)).not.toContain('empreinte')
  })
})

describe('aperçu de la Valeur', () => {
  it('porte le geste « Remplir avec l\'assistant », avec sa raison', () => {
    const base = { niveau: { valeur: null, notes: { valeurMetier: null, urgence: null, reductionRisque: null, effetLevier: null }, comptees: 0, total: 4 }, coutDuRetard: null, score: null, valeurDeclaree: 'non_demarre', modifiable: true }
    for (const raison of ['assistant_inactif', 'role', 'qualification_vide', 'a_venir']) expect(ApercuValeur.safeParse({ ...base, remplirAssistant: { permis: false, raison } }).success, raison).toBe(true)
    expect(ApercuValeur.safeParse({ ...base, remplirAssistant: { permis: true, raison: null } }).success).toBe(true)
    expect(ApercuValeur.safeParse({ ...base, remplirAssistant: { permis: false, raison: 'inconnue' } }).success).toBe(false)
    expect(ApercuValeur.safeParse(base).success).toBe(false)
  })
})

describe('bouchons du contrat (à remplacer par dev-back)', () => {
  it('lireSource, champsCibles et verifierLecture ont leur signature et ne font rien', async () => {
    expect(lireSource(Conversation.parse({ id: 'CNV-0123456789ab', proprietaire: 'a.durand', titre: 'x', creeLe: T, modifieLe: T, enCours: null, messages: [], fichiers: [] }), null, { genre: 'texte_colle', message: 0 })).toEqual({ ok: false, erreur: { code: 'source_vide' } })
    const m = monde(['architecte'])
    const cible = { type: 'gap' as const, objet: gap(), lot: null }
    expect(await champsCibles({ ...m.deps }, { id: 'a.durand', roles: ['architecte'] } as never, cible, 'texte_colle')).toEqual({ ok: true, valeur: [] })
    const source = { genre: 'texte_colle' as const, fichier: null, message: 0, nom: null, texte: '', passages: [], empreinte: 'x' }
    expect(verifierLecture({ propositions: [], contradictions: [] }, source, champsRemplissables('gap', 'texte_colle'), [], cible)).toEqual({ retenues: [], ecartees: [], contradictions: [], nonTrouves: [] })
  })
})
