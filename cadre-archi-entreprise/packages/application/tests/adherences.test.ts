import { describe, expect, it } from 'vitest'
import { ParametragePortefeuilles, type IniId } from '@cadre/domaine'
import type { LecteurParametragePortefeuilles } from '../src/index.ts'
import { chargerAdherences, lireAdherences, lireParametrageAdherences } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const touche = (cible: string, nature = 'modifie') => ({ type: 'touche', cible, nature })
const initiative = (id: string, surcharge: object = {}) => objets.initiative({ id, titre: `Initiative ${id}`, portefeuille: 'digital', origine: 'metier', ...surcharge })
/** Scénario élu du portefeuille `digital` : placements par lot ou lot implicite. */
const elu = (placements: Record<string, [string, number]>) => objets.scenario({ statut: 'elu', placements: Object.entries(placements).map(([l, [debut, duree]]) => ({ lot: l, debut, duree })) })
const lecteur = (adherences: object): LecteurParametragePortefeuilles => ({
  lire: async () => ({ parametrage: ParametragePortefeuilles.parse({ adherences }), erreur: null, source: 'fichier' as const }),
})
const lire = (m: Monde, extra: object = {}) => lireAdherences({ ...m.deps, ...extra })()

describe('lireAdherences (RG-ADH-01 à RG-ADH-03)', () => {
  it('propose la paire qui touche la même application sur des périodes qui se recouvrent, avec libellés et score', async () => {
    const m = monde()
    await m.poser(
      initiative('INI-001', { liens: [touche('APP-001')] }), initiative('INI-002', { liens: [touche('APP-001')], portefeuille: 'finance' }),
      elu({ 'INI-001': ['2027-T1', 2] }), objets.scenario({ id: 'SCN-002', portefeuille: 'finance', statut: 'elu', placements: [{ lot: 'INI-002', debut: '2027-T2', duree: 1 }] }),
    )
    const r = await lire(m)
    expect(r.ok && r.valeur.seuil).toBe(4)
    expect(r.ok && r.valeur.adherences).toHaveLength(1)
    expect(r.ok && r.valeur.adherences[0]).toMatchObject({ a: 'INI-001', b: 'INI-002', score: 4, etat: 'proposee', entrePortefeuilles: true, aTitre: 'Initiative INI-001', qualifiee: null })
  })
  it('lit les périodes de la composition affichée : sans scénario élu, le recouvrement n\'est pas démontré (2, sous le seuil)', async () => {
    const m = monde()
    await m.poser(initiative('INI-001', { liens: [touche('APP-001')] }), initiative('INI-002', { liens: [touche('APP-001')] }))
    const r = await lire(m)
    expect(r.ok && r.valeur.adherences).toEqual([])
  })
  it('n\'écrit rien : aucune adhérence non qualifiée n\'est stockée', async () => {
    const m = monde()
    await m.poser(initiative('INI-001', { liens: [touche('APP-001', 'decommissionne')] }), initiative('INI-002', { liens: [touche('APP-001')] }))
    const avant = JSON.stringify(await m.depot.lister('initiative'))
    const r = await lire(m)
    expect(r.ok && r.valeur.adherences[0]?.score).toBe(7)
    expect(JSON.stringify(await m.depot.lister('initiative'))).toBe(avant)
  })
  it('ne propose pas une paire déjà reliée par une dépendance, dans un sens ou l\'autre', async () => {
    const m = monde()
    await m.poser(
      initiative('INI-001', { liens: [touche('APP-001', 'decommissionne')] }),
      initiative('INI-002', { liens: [touche('APP-001'), { type: 'depend_de', cible: 'INI-001' }] }),
    )
    const r = await lire(m)
    expect(r.ok && r.valeur.adherences).toEqual([])
  })
  it('reproduit les mêmes paires dans le même ordre à chaque lecture, et `parmi` les limite', async () => {
    const m = monde()
    await m.poser(
      initiative('INI-003', { liens: [touche('APP-001', 'decommissionne'), touche('APP-002')] }), initiative('INI-001', { liens: [touche('APP-001')] }),
      initiative('INI-002', { liens: [touche('APP-002', 'decommissionne')] }),
    )
    const un = await lire(m)
    const deux = await lire(m)
    expect(deux).toEqual(un)
    expect(un.ok && un.valeur.adherences.map((x) => `${x.a}|${x.b}`)).toEqual(['INI-001|INI-003', 'INI-002|INI-003'])
    const limite = await lireAdherences(m.deps)({ parmi: 'INI-001' as IniId })
    expect(limite.ok && limite.valeur.adherences.map((x) => x.b)).toEqual(['INI-003'])
  })
  it('applique le seuil et les poids du paramétrage de fichier', async () => {
    const m = monde()
    await m.poser(initiative('INI-001', { liens: [touche('APP-001')] }), initiative('INI-002', { liens: [touche('APP-001')] }), elu({ 'INI-001': ['2027-T1', 1], 'INI-002': ['2027-T1', 1] }))
    const defaut = await lire(m)
    expect(defaut.ok && defaut.valeur.adherences[0]?.score).toBe(4)
    const releve = await lire(m, { portefeuilles: lecteur({ seuil: 5 }) })
    expect(releve.ok && releve.valeur.adherences).toEqual([])
    const poids = await lire(m, { portefeuilles: lecteur({ seuil: 8, poids: [{ signal: 'meme_application', poids: 9 }] }) })
    expect(poids.ok && poids.valeur.adherences[0]?.score).toBe(9)
    const param = await lireParametrageAdherences({ ...m.deps, portefeuilles: lecteur({ seuil: 8 }) })()
    expect(param.ok && param.valeur.parametrage.seuil).toBe(8)
  })
  it('extension Architecture : meme_gap et meme_regle_en_ecart comptent ; inactive : aucune trace', async () => {
    const m = monde()
    const vise = { type: 'vise', cible: 'G-03', niveau: 'reduit' }
    const ecart = { type: 'evaluee_sur', cible: 'REG-SAAS-02', evaluation: 'ecart' }
    await m.poser(objets.gap(), objets.regle(), initiative('INI-001', { liens: [vise, ecart] }), initiative('INI-002', { liens: [vise, ecart] }))
    const actif = await lire(m)
    expect(actif.ok && actif.valeur.adherences[0]?.signaux.map((s) => s.code)).toEqual(['meme_gap', 'meme_regle_en_ecart'])
    const inactif = await lire(m, { extensions: [] })
    expect(inactif.ok && inactif.valeur.adherences).toEqual([])
  })
  it('meme_capacite : par les gaps visés et les applications touchées', async () => {
    const m = monde()
    await m.poser(
      objets.gap({ liens: [{ type: 'porte_sur', cible: 'CAP-01' }] }), objets.application({ liens: [{ type: 'sert', cible: 'CAP-01', couverture: 'totale' }] }),
      initiative('INI-001', { liens: [{ type: 'vise', cible: 'G-03', niveau: 'reduit' }] }), initiative('INI-002', { liens: [touche('APP-001')] }),
    )
    const r = await chargerAdherences({ ...m.deps, portefeuilles: lecteur({ seuil: 1 }) })
    expect(r.ok && r.valeur.adherences[0]?.signaux).toEqual([{ code: 'meme_capacite', poids: 1, elements: ['CAP-01'] }])
  })
})

describe('contrôle d\'accès et validation', () => {
  it('refuse une entrée mal formée', async () => {
    const m = monde()
    expect(await lireAdherences(m.deps)({ parmi: '../INI-001' as never })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
  it('un lecteur peut lire', async () => {
    const m = monde(['lecteur'])
    expect((await lire(m)).ok).toBe(true)
  })
})
