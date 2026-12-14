import { describe, expect, it } from 'vitest'
import {
  apercuNotation, AssistantFactice, demanderPropositionsNotation, JournalIaMemoire, lireNotationParc, lireOngletNotation, lireSyntheseNotation,
} from '../src/index.ts'
import { monde, objets } from './outils.ts'

// UX-E10-L6 : données des tests front de l'assistant et de l'import (`packages/front/tests/socle/assistant-fixtures.ts`), sorties des
// requêtes après une demande à l'assistant factice. `vitest run assistant-fixtures -u` régénère le fichier ; données fictives.

const TYPES = {
  onglet: 'OngletNotationApi', ongletLecteur: 'OngletNotationApi', apercu: 'ApercuNotation', parc: 'NotationParcApi', parcLecteur: 'NotationParcApi', synthese: 'SyntheseNotationApi',
} as const

const module = (s: Record<keyof typeof TYPES, unknown>): string => [
  '// Généré par packages/application/tests/assistant-fixtures.test.ts (sorties des requêtes après une demande à l\'assistant factice) : ne pas modifier à la main.',
  "import type { ApercuNotation, NotationParcApi, OngletNotationApi, SyntheseNotationApi } from '~/utils/notation'",
  '',
  ...Object.entries(TYPES).map(([cle, type]) => `export const ${cle}: ${type} = ${JSON.stringify(s[cle as keyof typeof TYPES], null, 2)}\n`),
].join('\n')

const valeur = <T>(r: { ok: true; valeur: T } | { ok: false; erreur: unknown }): T => {
  if (!r.ok) throw new Error(JSON.stringify(r.erreur))
  return r.valeur
}

const citation = (extrait: string) => [{ source: 'initiative_INI_004', repere: null, extrait }]
const NOTATION = JSON.stringify({
  propositions: [
    { critere: 'dette', valeur: 'forte', motif: 'Module de tarification sans tests.', citations: citation('aucun test automatisé') },
    { critere: 'stabilite', valeur: 'mauvaise', motif: 'Deux incidents majeurs ce trimestre.', citations: citation('deux incidents majeurs') },
    { critere: 'contournements', valeur: 'quelques_uns', motif: 'Les avoirs se traitent par courriel.', citations: citation('par courriel') },
  ],
})
const sorties = async () => {
  const m = monde(['architecte'])
  await m.poser(
    objets.application(), objets.application({ id: 'APP-002', titre: 'CRM' }),
    objets.initiative({
      id: 'INI-004', titre: 'Refonte du portail', statut: 'en_instruction', liens: [{ type: 'touche', cible: 'APP-001', nature: 'modifie' }],
      corps: 'Le portail n’a aucun test automatisé et deux incidents majeurs ce trimestre. Les avoirs se traitent par courriel. Un export nocturne alimente le CRM.',
    }),
    objets.regle({ id: 'REG-INT-01', famille: 'integration', niveau: 'principe', titre: 'Échanges par API' }),
    objets.regle({ id: 'REG-INT-02', famille: 'integration', niveau: 'standard_technique', titre: 'Pas de fichier plat' }),
  )
  const d = { ...m.deps, assistant: new AssistantFactice([NOTATION]), traces: new JournalIaMemoire() }
  valeur(await demanderPropositionsNotation(d)({ applications: ['APP-001'] }))
    const lecteur = monde(['lecteur'])
  for (const id of ['APP-001', 'APP-002', 'INI-004', 'REG-INT-01', 'REG-INT-02']) {
    const lu = await m.depot.lire(id as Parameters<typeof m.depot.lire>[0])
    if (lu.ok) await lecteur.poser(lu.valeur)
  }
  const notation = {
    onglet: valeur(await lireOngletNotation(d)({ id: 'APP-001' })),
    ongletLecteur: valeur(await lireOngletNotation({ ...lecteur.deps, assistant: d.assistant })({ id: 'APP-001' })),
    apercu: valeur(await apercuNotation(d)({ id: 'APP-001' })),
    parc: valeur(await lireNotationParc(d)()),
    parcLecteur: valeur(await lireNotationParc({ ...lecteur.deps, assistant: d.assistant })()),
    synthese: valeur(await lireSyntheseNotation(d)({ id: 'APP-001' })),
  }
  return notation
}

describe('données des tests front de l\'assistant (UX-E10-L6)', () => {
  it('égalent les sorties des requêtes après une demande à l\'assistant factice', async () => {
    await expect(module(await sorties())).toMatchFileSnapshot('../../front/tests/socle/assistant-fixtures.ts')
  })
})
