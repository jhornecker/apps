import { describe, expect, it } from 'vitest'
import type { ObjetId } from '@cadre/domaine'
import { gererLien, modifierObjet, parcTags, transformerTags } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// Tags « famille : valeur » (LLD initiative-enjeu-tags) : parcTags, transformerTags tout ou rien.
const ini = (id: string, tags: string[], surcharge: object = {}) => objets.initiative({ id, titre: `Initiative ${id}`, tags, ...surcharge })
const tagsDe = async (m: Monde, id: string) => ((await m.depot.lire(id as ObjetId)) as { valeur: { tags: string[] } }).valeur.tags
const RENOMMER = { type: 'initiative', transformation: { type: 'renommer_famille', de: 'Impact', vers: 'Impacts' } } as const

describe('parcTags', () => {
  it('rend les familles, valeurs et comptes des initiatives, pour tout rôle', async () => {
    const m = monde(['lecteur'])
    await m.poser(ini('INI-001', ['Impact : finance', 'Data : produit', 'libre']), ini('INI-002', ['impact : Finance', 'Impact : ops']), objets.application({ tags: ['Impact : app'] }))
    const r = await parcTags(m.deps)({ type: 'initiative' })
    expect(r).toEqual({
      ok: true,
      valeur: {
        familles: [
          { famille: 'Impact', nombre: 2, valeurs: [{ valeur: 'finance', nombre: 2 }, { valeur: 'ops', nombre: 1 }] },
          { famille: 'Data', nombre: 1, valeurs: [{ valeur: 'produit', nombre: 1 }] },
        ],
      },
    })
  })

  it('n’accepte que le type initiative (Q2)', async () => {
    const m = monde(['lecteur'])
    expect(await parcTags(m.deps)({ type: 'application' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'type' } })
  })
})

describe('transformerTags', () => {
  it('renomme une famille sur toutes les initiatives, y compris une close, avec une note commune par objet', async () => {
    const m = monde()
    await m.poser(ini('INI-001', ['Impact : a', 'x']), ini('INI-002', ['Data : b']), ini('INI-003', ['impact : c'], { statut: 'cloturee' }), objets.application({ tags: ['Impact : app'] }))
    const r = await transformerTags(m.deps)(RENOMMER)
    expect(r).toEqual({ ok: true, valeur: { modifies: 2 } })
    expect(await tagsDe(m, 'INI-001')).toEqual(['Impacts : a', 'x'])
    expect(await tagsDe(m, 'INI-002')).toEqual(['Data : b'])
    expect(await tagsDe(m, 'INI-003')).toEqual(['Impacts : c'])
    expect(await tagsDe(m, 'APP-001')).toEqual(['Impact : app'])
    const versions = await m.depot.versions?.('INI-003' as ObjetId)
    expect(JSON.stringify(versions ?? [])).toContain('transformerTags')
  })

  it('fusionne des valeurs et supprime une valeur', async () => {
    const m = monde()
    await m.poser(ini('INI-001', ['Impact : a', 'Impact : b']), ini('INI-002', ['Impact : b', 'Impact : c']))
    expect(await transformerTags(m.deps)({ type: 'initiative', transformation: { type: 'fusionner_valeurs', famille: 'Impact', de: ['a', 'b'], vers: 'ab' } })).toEqual({ ok: true, valeur: { modifies: 2 } })
    expect(await tagsDe(m, 'INI-001')).toEqual(['Impact : ab'])
    expect(await tagsDe(m, 'INI-002')).toEqual(['Impact : ab', 'Impact : c'])
    expect(await transformerTags(m.deps)({ type: 'initiative', transformation: { type: 'supprimer_valeur', famille: 'impact', valeur: 'C' } })).toEqual({ ok: true, valeur: { modifies: 1 } })
    expect(await tagsDe(m, 'INI-002')).toEqual(['Impact : ab'])
  })

  it('sans effet : rien n’est écrit', async () => {
    const m = monde(); await m.poser(ini('INI-001', ['Data : b']))
    expect(await transformerTags(m.deps)(RENOMMER)).toEqual({ ok: true, valeur: { modifies: 0 } })
  })

  it('réservée à l’architecte : porteur et lecteur refusés, rien n’est écrit', async () => {
    for (const roles of [['porteur'], ['lecteur'], ['decideur']] as const) {
      const m = monde(roles, 'p.martin'); await m.poser(ini('INI-001', ['Impact : a'], { porteur: 'p.martin' }))
      expect(await transformerTags(m.deps)(RENOMMER), roles[0]).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
      expect(await tagsDe(m, 'INI-001')).toEqual(['Impact : a'])
    }
  })

  it('refuse une entrée hors schéma (type, longueur) sans rien écrire', async () => {
    const m = monde(); await m.poser(ini('INI-001', ['Impact : a']))
    expect(await transformerTags(m.deps)({ ...RENOMMER, type: 'application' } as never)).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await transformerTags(m.deps)({ type: 'initiative', transformation: { type: 'renommer_famille', de: 'Impact', vers: 'F'.repeat(41) } })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('tout ou rien : une initiative refusée (bornes RG-TAG-03) empêche toute écriture, les ID sont rendus', async () => {
    const m = monde()
    // 30 tags dont un renommé en un tag déjà présent n'en change pas le nombre ; ici le nouveau tag dépasse 80 caractères une fois renommé.
    const long = `Impact : ${'x'.repeat(65)}`
    await m.poser(ini('INI-001', ['Impact : a']), ini('INI-002', [long]), ini('INI-003', ['Impact : c']))
    const r = await transformerTags(m.deps)({ type: 'initiative', transformation: { type: 'renommer_famille', de: 'Impact', vers: 'Impact très long' } })
    expect(r).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'INI-002', detail: 'tag_trop_long' } })
    expect(await tagsDe(m, 'INI-001')).toEqual(['Impact : a'])
    expect(await tagsDe(m, 'INI-003')).toEqual(['Impact : c'])
  })

  it('borne le chemin du refus à 20 ID puis « +n »', async () => {
    const m = monde()
    const long = `Impact : ${'x'.repeat(65)}`
    await m.poser(...Array.from({ length: 22 }, (_, i) => ini(`INI-${String(i + 1).padStart(3, '0')}`, [long])))
    const r = await transformerTags(m.deps)({ type: 'initiative', transformation: { type: 'renommer_famille', de: 'Impact', vers: 'Impact très long' } })
    expect(r.ok === false && r.erreur.code === 'validation' && r.erreur.chemin.endsWith(',+2')).toBe(true)
    expect(r.ok === false && r.erreur.code === 'validation' && r.erreur.chemin.split(',').length).toBe(21)
  })

  it.each(['erreur', 'exception', 'ecrit_puis_exception'] as const)('tout ou rien : une panne d’écriture (%s) à la deuxième initiative rétablit la première, index compris', async (mode) => {
    const m = monde()
    await m.poser(ini('INI-001', ['Impact : a']), ini('INI-002', ['Impact : b']), ini('INI-003', ['Impact : c']))
    const reel = m.depot.ecrire.bind(m.depot)
    let k = 0
    let panne = true
    m.depot.ecrire = async (o, a, note) => {
      if (!panne) return reel(o, a, note)
      k++
      if (k !== 2) return reel(o, a, note)
      if (mode === 'exception') throw new Error('panne')
      if (mode === 'ecrit_puis_exception') { await reel(o, a, note); throw new Error('panne') }
      return { ok: false, erreur: { code: 'fichier_invalide', id: o.id, detail: 'panne' } }
    }
    const r = await transformerTags(m.deps)(RENOMMER)
    panne = false
    expect(r).toEqual({ ok: false, erreur: { code: 'transformation_interrompue', id: 'INI-002' } })
    for (const [id, t] of [['INI-001', 'a'], ['INI-002', 'b'], ['INI-003', 'c']] as const) {
      expect(await tagsDe(m, id)).toEqual([`Impact : ${t}`])
      expect((await m.index.lire(id as ObjetId) as { tags: string[] }).tags).toEqual([`Impact : ${t}`])
    }
  })
})

describe('bornes des tags à l’écriture (RG-TAG-03) par les commandes existantes', () => {
  it('modifierObjet refuse un tag de plus de 80 caractères et plus de 30 tags, accepte un tag de 80', async () => {
    const m = monde(); await m.poser(ini('INI-001', []))
    const modif = (tags: string[]) => modifierObjet(m.deps)({ id: 'INI-001' as ObjetId, champs: { tags } })
    expect(await modif(['x'.repeat(81)])).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'tag_trop_long' } })
    expect(await modif(Array.from({ length: 31 }, (_, i) => `t${String(i)}`))).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'trop_de_tags' } })
    expect((await modif(['x'.repeat(80)])).ok).toBe(true)
  })

  it('un objet déjà hors bornes se lit et se modifie par ailleurs ; seule une écriture de ses tags est contrôlée (RG-TAG-03)', async () => {
    const m = monde(); await m.poser(ini('INI-001', ['x'.repeat(90)]), objets.application())
    expect((await m.depot.lire('INI-001' as ObjetId)).ok).toBe(true)
    expect((await gererLien(m.deps)({ id: 'INI-001' as ObjetId, action: 'ajouter', lien: { type: 'touche', cible: 'APP-001', nature: 'cree' } as never })).ok).toBe(true)
    expect((await modifierObjet(m.deps)({ id: 'INI-001' as ObjetId, champs: { titre: 'Nouveau titre' } })).ok).toBe(true)
    expect(await tagsDe(m, 'INI-001')).toEqual(['x'.repeat(90)])
    expect(await modifierObjet(m.deps)({ id: 'INI-001' as ObjetId, champs: { tags: ['y'.repeat(81)] } })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'tag_trop_long' } })
    expect((await modifierObjet(m.deps)({ id: 'INI-001' as ObjetId, champs: { tags: ['ok'] } })).ok).toBe(true)
  })

  it('transformerTags ne contrôle que les objets dont les tags changent : un objet hors bornes non concerné ne bloque pas', async () => {
    const m = monde(); await m.poser(ini('INI-001', ['Impact : a']), ini('INI-002', ['x'.repeat(90)]))
    expect(await transformerTags(m.deps)(RENOMMER)).toEqual({ ok: true, valeur: { modifies: 1 } })
    expect(await tagsDe(m, 'INI-002')).toEqual(['x'.repeat(90)])
  })
})
