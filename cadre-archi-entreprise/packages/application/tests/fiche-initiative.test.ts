import { describe, expect, it } from 'vitest'
import type { IniId, ObjetId } from '@cadre/domaine'
import { chercherReferences, lireFiche, listerObjets, modifierObjet, rechercher } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const INI = 'INI-001' as IniId
const BUDGET = ['architecture', 'budget'] as const

describe('lireFiche d\'une initiative (UX-E20-F08)', () => {
  it('rend calendrier, maturité, réponses déduites ; la complétude compte les déduites', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.initiative({ sponsor: 'Direction commerciale', dateSouhaitee: '2027-T2', dureeTrimestres: 3 }))
    const r = await lireFiche({ ...m.deps, extensions: BUDGET })({ id: INI })
    expect(r).toMatchObject({
      ok: true,
      valeur: {
        calendrier: { debut: '2027-T2', duree: 3, fin: '2027-T4', provisoire: true }, maturiteChiffrage: 'indicative', calcules: {},
        qualificationDeduite: { sponsor: 'Direction commerciale', nature: 'evolution' }, objet: { completude: 2 },
      },
    })
  })

  it('Q4 : la complétude rangée suit le sponsor à chaque écriture ; la liste lit la même valeur que la fiche', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.initiative())
    expect(await modifierObjet(m.deps)({ id: INI, champs: { sponsor: 'Direction commerciale' } })).toMatchObject({ ok: true, valeur: { completude: 2 } })
    const liste = await listerObjets(m.deps)({ type: 'initiative' })
    expect(liste.ok ? liste.valeur.find((l) => l.id === INI)?.extrait : null).toMatchObject({ completude: 2 })
    expect(await modifierObjet(m.deps)({ id: INI, champs: { sponsor: null } })).toMatchObject({ ok: true, valeur: { completude: 1 } })
  })

  it('calcules : charge interne et taux de l\'exercice avec Budget et un exercice', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.exercice(), objets.initiative({ sousEnveloppes: [{ libelle: null, montant: 300_000, nature: 'capex', source: 'interne' }] }))
    const r = await lireFiche({ ...m.deps, extensions: BUDGET })({ id: INI })
    expect(r.ok && r.valeur.calcules).toMatchObject({ accompagnementPct: expect.any(Number), chargeInterneJh: expect.any(Number) })
    // Capacité inactive : pas de taille déduite.
    expect(r.ok && r.valeur.calcules && 'taille' in r.valeur.calcules).toBe(false)
  })

  it('Budget inactif : calcules vide', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.exercice(), objets.initiative())
    const r = await lireFiche(m.deps)({ id: INI })
    expect(r.ok && r.valeur.calcules).toEqual({})
  })

  it('un lien touche porte la criticité et le classement TIME de l\'application', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.application({ time: 'invest' }), objets.initiative({ liens: [{ type: 'touche', cible: 'APP-001', nature: 'modifie' }] }))
    const r = await lireFiche(m.deps)({ id: INI })
    expect(r.ok && r.valeur.sortants[0]).toMatchObject({ criticite: 'haute', time: 'invest' })
  })

  it('noms : la complexité validée, le créateur et le dernier modificateur sont demandés à l\'annuaire', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.initiative({ complexiteValidePar: 'v.moreau' }))
    const demandes: string[][] = []
    const nomsPersonnes = { noms: async (ids: readonly string[]) => { demandes.push([...ids]); return {} } }
    await lireFiche({ ...m.deps, nomsPersonnes } as never)({ id: INI })
    expect(demandes.flat()).toEqual(expect.arrayContaining(['v.moreau', 'a.durand']))
  })
})

describe('code des enjeux (S12)', () => {
  const poserEnjeux = async (m: ReturnType<typeof monde>) => {
    await m.poser(
      objets.enjeu({ id: 'ENJ-01', niveau: 'strategique', titre: 'Croissance' }),
      objets.enjeu({ id: 'ENJ-02', niveau: 'operationnel', titre: 'Distribution et partenaires', liens: [{ type: 'repond_a', cible: 'ENJ-01' }] }),
    )
  }
  it('listerReferences rend le code et le retrouve', async () => {
    const m = monde(['architecte'])
    await poserEnjeux(m)
    const r = await chercherReferences(m.deps)({ texte: 'O1.1', types: ['enjeu'] })
    expect(r).toMatchObject({ ok: true, valeur: [{ id: 'ENJ-02', code: 'O1.1' }] })
  })
  it('la recherche trouve l\'enjeu par son code et rend `code`', async () => {
    const m = monde(['architecte'])
    await poserEnjeux(m)
    const r = await rechercher(m.deps)({ texte: 'O1.1' })
    expect(r).toMatchObject({ ok: true, valeur: [{ id: 'ENJ-02' as ObjetId, code: 'O1.1' }] })
  })
})
