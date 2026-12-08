import { CATALOGUE_SAISIE, champMassable, CODES_PROBLEME, CODES_QUESTION_LIGNE, Conversation, DECISIONS_ARBITRAGE, RAISONS_COLONNE, RAISONS_COLONNE_INCERTAINE, REFUS_SOURCE_TABLEAU } from '@cadre/domaine'
import { expect, it } from 'vitest'
import { proposition, T, tableau } from './chat-source-l5-donnees.ts'
import { demarrer } from './chat-masse-outils.ts'

// UX-E13-L5 : données des tests front (`packages/front/tests/socle/source-l5-fixtures.ts`, `-u` régénère). Les vues viennent de `lireConversation` :
// le front lit ce que le serveur sert, jamais une forme écrite à la main.

it('génère `front/tests/socle/source-l5-fixtures.ts` (`-u` régénère)', async () => {
  const e = demarrer(['architecte'], [])
  const lire = async (arbitrage: 'aucun' | 'chat' | 'fichier') => {
    const c = await e.conversations.creer(e.utilisateur, T)
    await e.conversations.ecrire(Conversation.parse({
      ...c, messages: [{ role: 'utilisateur', date: T, texte: 'Mets à jour avec ce tableau', tableau: 'TAB-1' }],
      propositions: [proposition(arbitrage)], tableaux: [tableau],
    }))
    const r = await e.cas.lireConversation({ id: c.id })
    if (!r.ok) throw new Error('lecture des fixtures')
    return r.valeur
  }
  const fichier = await lire('fichier')
  const chat = await lire('chat')
  const champsMassables = [...new Set(Object.values(CATALOGUE_SAISIE).flatMap((champs) => champs.filter((c) => champMassable(c).length > 0 && c.genre !== 'reference').map((c) => c.champ)))].sort()
  const exporter = (nom: string, type: string, valeur: unknown): string => `export const ${nom}: ${type} = ${JSON.stringify(valeur, null, 2)}\n`
  const module = [
    '// Généré par packages/application/tests/chat-source-l5-fixtures.test.ts (masse depuis une source libre, UX-E13-L5) : ne pas modifier à la main.',
    "import type { ConversationVueApi } from '~/utils/chat'",
    '',
    '/** Scénario 25 : plus de 5 décisions, un fichier à télécharger (`gestes.telecharger`), aucune question de ligne. */',
    exporter('conversationFichier', 'ConversationVueApi', fichier),
    '/** Scénario 24 : peu de décisions, questions directes dans le chat, pas de fichier. */',
    exporter('conversationChat', 'ConversationVueApi', chat),
    '/** Codes que le serveur peut émettre : chacun doit avoir son texte dans `locales/fr/chat.json`. */',
    exporter('RAISONS_COLONNE_EMISES', 'readonly string[]', [...RAISONS_COLONNE]),
    exporter('RAISONS_COLONNE_INCERTAINES', 'readonly string[]', [...RAISONS_COLONNE_INCERTAINE]),
    exporter('CODES_PROBLEME_EMIS', 'readonly string[]', [...CODES_PROBLEME]),
    exporter('CODES_QUESTION_LIGNE_EMIS', 'readonly string[]', [...CODES_QUESTION_LIGNE]),
    exporter('DECISIONS_EMISES', 'readonly string[]', [...DECISIONS_ARBITRAGE]),
    exporter('REFUS_EMIS', 'readonly string[]', [...REFUS_SOURCE_TABLEAU]),
    '/** Champs qu\'une source peut mettre à jour (massables, hors référence) pour au moins un type : chacun doit avoir son libellé (`chat.champ.*` ou `fiche.champ.*`). */',
    exporter('CHAMPS_MASSABLES_EMIS', 'readonly string[]', champsMassables),
  ].join('\n')
  await expect(module).toMatchFileSnapshot('../../front/tests/socle/source-l5-fixtures.ts')
})
