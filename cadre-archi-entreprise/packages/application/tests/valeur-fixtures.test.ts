import { describe, expect, it } from 'vitest'
import { apercuValeur, lireFiche, lireValidation } from '../src/index.ts'
import type { IniId } from '@cadre/domaine'
import { mondeValeur } from './valeur-fictive.ts'
import { objets } from './outils.ts'

// UX-E08-F03 et F02 (ligne de la porte B) : les données des tests front (`packages/front/tests/socle/valeur-fixtures.ts`) sont les sorties de ces requêtes sur le
// portefeuille fictif. Ce test les recalcule et compare le fichier octet pour octet ; `vitest run valeur-fixtures -u` le régénère. Chaque sortie y est déclarée
// avec le type que le front en attend : le typecheck du front vérifie que ses types recopiés suivent le serveur.

const TYPES = {
  initiative: 'ObjetApi', apercu: 'ApercuValeurApi', apercuModifie: 'ApercuValeurApi', apercuLecteur: 'ApercuValeurApi',
  valeurDeclaree: 'ValeurDeclareeApi', valeurDeclareeVide: 'ValeurDeclareeApi',
} as const

// Les revues B (UX-E21-R5) : la porte B se lit dans la revue d'engagement (carte `RevueVue`, gestes `issuesProposables` dont « go » refusé sans valeur déclarée) ; sans type front.
const SANS_TYPE = ['revueB', 'revueBSansValeur'] as const

const module = (s: Record<keyof typeof TYPES | (typeof SANS_TYPE)[number], unknown>): string => [
  '// Généré par packages/application/tests/valeur-fixtures.test.ts (sorties des requêtes sur le portefeuille fictif) : ne pas modifier à la main.',
  "import type { ObjetApi } from '~/utils/fiches/types'",
  "import type { ApercuValeurApi, ValeurDeclareeApi } from '~/utils/valeur'",
  '',
  ...Object.entries(TYPES).map(([cle, type]) => `export const ${cle}: ${type} = ${JSON.stringify(s[cle as keyof typeof TYPES], null, 2)}\n`),
  ...SANS_TYPE.map((cle) => `export const ${cle} = ${JSON.stringify(s[cle], null, 2)}\n`),
].join('\n')

const valeur = <T>(r: { ok: true; valeur: T } | { ok: false; erreur: unknown }): T => {
  if (!r.ok) throw new Error(JSON.stringify(r.erreur))
  return r.valeur
}

const sorties = async () => {
  const m = await mondeValeur()
  // Une revue B ouverte sur l'initiative notée (INI-001) et sur celle sans note (INI-024).
  for (const id of ['INI-001', 'INI-024']) {
    const o = await m.index.lire(id as IniId)
    if (o?.type !== 'initiative') throw new Error(`absent : ${id}`)
    await m.poser(objets.initiative({ ...o, validation: 'avant_projet', revues: [{ id: `${id}-E1`, type: 'b', creeLe: '2026-11-20', creePar: 'a.durand' }], compteurRevues: 1 }))
  }
  const l = await mondeValeur(['lecteur'])
  const validation = valeur(await lireValidation(m.deps)({ id: 'INI-001' as IniId }))
  const vide = valeur(await lireValidation(m.deps)({ id: 'INI-024' as IniId }))
  const objet = valeur(await lireFiche(m.deps)({ id: 'INI-001' as IniId })).objet
  // Ce que l'onglet lit de la fiche brute : l'identité, les notes et la valeur.
  const initiative = objet.type === 'initiative' ? { id: objet.id, type: objet.type, titre: objet.titre, statut: objet.statut, portefeuille: objet.portefeuille, wsjf: objet.wsjf, valeur: objet.valeur } : null
  return {
    initiative,
    apercu: valeur(await apercuValeur(m.deps)({ id: 'INI-001' })),
    apercuModifie: valeur(await apercuValeur(m.deps)({ id: 'INI-001', urgence: 5, reductionRisque: null })),
    apercuLecteur: valeur(await apercuValeur(l.deps)({ id: 'INI-001' })),
    valeurDeclaree: validation.valeurDeclaree,
    valeurDeclareeVide: vide.valeurDeclaree,
    revueB: validation.revues.find((r) => r.type === 'b'),
    // Sans note : franchir la porte B est refusé (UX-E08-F02, RG-VPB-06).
    revueBSansValeur: vide.revues.find((r) => r.type === 'b'),
  }
}

describe('données des tests front de la valeur (onglet, porte B)', () => {
  it('égalent les sorties des requêtes sur le portefeuille fictif', async () => {
    await expect(module(await sorties())).toMatchFileSnapshot('../../front/tests/socle/valeur-fixtures.ts')
  })
})
