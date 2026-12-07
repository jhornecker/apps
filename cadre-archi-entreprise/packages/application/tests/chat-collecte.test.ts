import type { Role } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  AleatoireFixe, AssistantFactice, composerUseCases, ConnaissanceMemoire, DepotConversationsMemoire, JournalIaMemoire, ParametragePortefeuillesMemoire,
  type TourScripte,
} from '../src/index.ts'
import { classeur } from './collecte-outils.ts'
import { monde } from './outils.ts'

// UX-E11 (décisions du porteur du 7 décembre 2026) : le classeur se dépose dans le chat ; le code le lit, l'assistant montre l'aperçu,
// l'architecte confirme, l'assistant applique. Rendu existant : une proposition (carte de synthèse, Confirmer / Annuler).

const demarrer = (roles: readonly Role[] = ['architecte'], tours: readonly TourScripte[] = []) => {
  const m = monde(roles)
  const assistant = new AssistantFactice([], true, tours)
  const portefeuilles = new ParametragePortefeuillesMemoire({ origines: ['metier'], portefeuilles: [] })
  const conversations = new DepotConversationsMemoire()
  const deps = {
    ...m.deps, assistant, conversationnel: assistant, traces: new JournalIaMemoire(), conversations, connaissance: new ConnaissanceMemoire(), aleatoire: new AleatoireFixe(),
    portefeuilles, ecrivainPortefeuilles: portefeuilles, extensions: ['architecture', 'budget'] as const,
  }
  return { m, assistant, conversations, cas: composerUseCases(deps) }
}
const APERCU: TourScripte = { appels: [{ nom: 'apercu_collecte', entree: { fichier: 'F1' } }] }

const deposerEtApercevoir = async (e: ReturnType<typeof demarrer>, contenu = classeur()) => {
  const c = await e.cas.creerConversation()
  const id = c.ok ? c.valeur.id : ''
  const depot = await e.cas.deposerFichierChat({ conversation: id, nom: 'collecte.xlsx', contenu })
  const pret = await e.cas.envoyerMessage({ conversation: id, texte: 'Importe ce classeur' })
  if (pret.ok) await pret.valeur.executer(() => undefined)
  const vue = await e.cas.lireConversation({ id })
  return { id, depot, proposition: vue.ok ? vue.valeur.propositions.at(-1) : undefined }
}

describe('collecte en masse par le chat', () => {
  it('le dépôt est lu par le code : le modèle ne reçoit qu\'un résumé, jamais les cellules', async () => {
    const e = demarrer(['architecte'], [APERCU])
    const { depot } = await deposerEtApercevoir(e)
    expect(depot).toMatchObject({ ok: true, valeur: { id: 'F1', format: 'xlsx' } })
    const bloc = e.assistant.demandesTours[0]?.donnees.find((d) => d.nom === 'fichier_1')
    expect(bloc?.contenu).toContain('portefeuilles : 1 ligne(s) ; applications : 2 ligne(s) ; initiatives : 1 ligne(s) ; lots : 1 ligne(s)')
    expect(bloc?.contenu).not.toContain('Refonte du portail')
  })

  it('aperçu en proposition (non modifiable), puis confirmation : tout est appliqué, IDs au compte rendu ; recharger ne change rien', async () => {
    const e = demarrer(['architecte'], [APERCU, APERCU])
    const { id, proposition } = await deposerEtApercevoir(e)
    expect(proposition).toMatchObject({ statut: 'en_attente', modifiable: false, collecte: { fichier: 'F1', comptes: { cree: 5, mis_a_jour: 0, inchange: 0, erreur: 0 } } })
    expect(proposition?.synthese.find((s) => s.cle === 'initiatives:3')).toMatchObject({ type: 'initiative', defauts: [{ nom: 'issue', valeur: 'cree' }, { nom: 'identifiant', valeur: 'INI-101' }] })
    expect(await e.cas.modifierProposition({ conversation: id, proposition: proposition?.id ?? '', jeton: proposition?.jeton ?? '', modifications: [] })).toMatchObject({ ok: false, erreur: { detail: 'collecte_non_modifiable' } })
    expect(await e.m.depot.lister('initiative')).toEqual([])
    const fait = await e.cas.confirmerProposition({ conversation: id, proposition: proposition?.id ?? '', jeton: proposition?.jeton ?? '' })
    expect(fait).toMatchObject({ ok: true, valeur: { statut: 'executee', collecte: { comptes: { cree: 5 } } } })
    expect(fait.ok ? fait.valeur.resultat : []).toEqual(expect.arrayContaining([{ cle: 'initiatives:3', id: 'INI-101' }, { cle: 'lots:3', id: 'INI-101-L1' }]))
    expect((await e.m.depot.lister('initiative')).length).toBe(1)
    // Second aperçu du même fichier : tout est inchangé (seulement compté).
    const pret = await e.cas.envoyerMessage({ conversation: id, texte: 'Encore' })
    if (pret.ok) await pret.valeur.executer(() => undefined)
    const vue = await e.cas.lireConversation({ id })
    expect(vue.ok ? vue.valeur.propositions.at(-1) : undefined).toMatchObject({ collecte: { comptes: { cree: 0, inchange: 5 } }, synthese: [] })
  })

  it('une exception à la 2e ligne (dépôt en panne) : la proposition passe en échec collecte_interrompue avec les lignes déjà traitées', async () => {
    const e = demarrer(['architecte'], [APERCU])
    const { id, proposition } = await deposerEtApercevoir(e)
    // La 2e ligne du classeur (première application) est la première écriture du dépôt : elle lève.
    e.m.depot.ecrire = () => Promise.reject(new Error('dépôt indisponible'))
    const fait = await e.cas.confirmerProposition({ conversation: id, proposition: proposition?.id ?? '', jeton: proposition?.jeton ?? '' })
    expect(fait).toMatchObject({ ok: true, valeur: { statut: 'echec', erreur: { code: 'collecte_interrompue' } } })
    expect(fait.ok ? fait.valeur.synthese.map((s) => [s.cle, s.defauts[0]?.valeur]) : []).toEqual([['portefeuilles:3', 'cree']])
    const vue = await e.cas.lireConversation({ id })
    expect(vue.ok ? vue.valeur.propositions.at(-1)?.statut : undefined).toBe('echec')
  })

  it('données des tests front (`packages/front/tests/socle/collecte-fixtures.ts`, `-u` régénère) : aperçu avec erreurs, puis appliqué', async () => {
    const e = demarrer(['architecte'], [APERCU])
    const { id, proposition } = await deposerEtApercevoir(e, classeur({ app: { id: null }, ini: { taille: 4 }, pf: { libelle: 'Usagers' } }))
    const fait = await e.cas.confirmerProposition({ conversation: id, proposition: proposition?.id ?? '', jeton: proposition?.jeton ?? '' })
    const module = [
      '// Généré par packages/application/tests/chat-collecte.test.ts (aperçu et compte rendu d\'une collecte par le chat) : ne pas modifier à la main.',
      "import type { PropositionVueApi } from '~/utils/chat'",
      '',
      `export const apercu: PropositionVueApi = ${JSON.stringify(proposition, null, 2)}\n`,
      `export const appliquee: PropositionVueApi = ${JSON.stringify(fait.ok ? fait.valeur : null, null, 2)}\n`,
    ].join('\n')
    await expect(module).toMatchFileSnapshot('../../front/tests/socle/collecte-fixtures.ts')
  })

  it('un porteur ne se voit pas proposer l\'outil d\'aperçu', async () => {
    const e = demarrer(['porteur'], [{ texte: 'ok' }])
    const c = await e.cas.creerConversation()
    if (c.ok) {
      const pret = await e.cas.envoyerMessage({ conversation: c.valeur.id, texte: 'Bonjour' })
      if (pret.ok) await pret.valeur.executer(() => undefined)
    }
    expect(e.assistant.demandesTours[0]?.outils.map((o) => o.nom)).not.toContain('apercu_collecte')
  })
})
