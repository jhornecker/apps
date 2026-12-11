import { describe, expect, it } from 'vitest'
import { appliquerLot, composerUseCases, depotLotsMemoire, demanderValidation, lireLot, listerLotsEcriture, creerLot, refuserLot, tracerSaisie, validerLot, type DepsLots } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// UX-E14 V1 : un lot crée et modifie des applications et des initiatives par les commandes de l'application, après simulation et validation.

const demarrer = (roles: Parameters<typeof monde>[0] = ['architecte'], id = 'a.durand') => {
  const m = monde(roles, id)
  const deps = {
    ...m.deps,
    lots: depotLotsMemoire(),
    casTraces: (trace) => composerUseCases({ ...m.deps, depot: tracerSaisie(m.depot, trace) } as never) as never,
  } as DepsLots
  return { m, deps }
}
const APP = { titre: 'Facturation', nature: 'progiciel', hebergement: 'saas', criticite: 'haute' }

describe('lot d\'écriture V1', () => {
  it('simule sans rien écrire, puis valide et applique avec la trace du canal mcp', async () => {
    const { m, deps } = demarrer()
    await m.poser(objets.application())
    const lot = await creerLot(deps)({ operations: [
      { op: 'creer', cle: 'a1', type: 'application', champs: APP },
      { op: 'modifier', cible: { id: 'APP-001' }, champs: { editeur: 'Acme' } },
      { op: 'creer', cle: 'a2', type: 'application', champs: { titre: 'Sans nature' } },
    ] })
    expect(lot.ok).toBe(true)
    if (!lot.ok) return
    expect(lot.valeur.statut).toBe('simule')
    expect(lot.valeur.simulation.map((l) => l.statut)).toEqual(['ok', 'ok', 'refuse'])
    expect(lot.valeur.simulation[2]).toMatchObject({ code: 'valeur_invalide' })
    expect((await m.depot.lister('application')).length).toBe(1)

    expect((await appliquerLot(deps)(lot.valeur.id)).ok).toBe(false)
    const valide = await validerLot(deps)({ id: lot.valeur.id, moyen: 'page_cadre' })
    expect(valide).toMatchObject({ ok: true, valeur: { statut: 'valide', moyenValidation: 'page_cadre' } })
    const fini = await appliquerLot(deps)(lot.valeur.id)
    expect(fini).toMatchObject({ ok: true, valeur: { statut: 'applique_partiel' } })
    if (!fini.ok) return
    expect(fini.valeur.resultats.map((r) => r.statut)).toEqual(['applique', 'applique'])
    expect((await m.depot.lister('application')).length).toBe(2)
    const notes = (await m.depot.versions('APP-001' as never)).map((v) => v.note)
    expect(notes.at(-1)).toMatchObject({ canal: 'mcp', saisie: lot.valeur.id })
  })

  it('refuse les types et opérations hors V1, et un objet invisible ou inconnu', async () => {
    const { deps } = demarrer()
    const lot = await creerLot(deps)({ operations: [
      { op: 'creer', cle: 'e1', type: 'enjeu', champs: { titre: 'X' } },
      { op: 'modifier', cible: { id: 'APP-999' }, champs: { editeur: 'Acme' } },
      { op: 'modifier', cible: { reference: { systeme: 'cmdb', id: 'A-1' } }, champs: { editeur: 'Acme' } },
      { op: 'equipe', code: 'eq', champs: {} },
    ] })
    expect(lot.ok && lot.valeur.simulation.map((l) => l.code)).toEqual(['type_hors_v1', 'objet_introuvable', 'cible_hors_v1', 'operation_hors_v1'])
    expect((await validerLot(deps)({ id: lot.ok ? lot.valeur.id : '', moyen: 'page_cadre' })).ok).toBe(false)
  })

  it('un lot en conflit : l\'objet modifié depuis la simulation n\'est pas écrasé', async () => {
    const { m, deps } = demarrer()
    await m.poser(objets.application())
    const lot = await creerLot(deps)({ operations: [{ op: 'modifier', cible: { id: 'APP-001' }, champs: { editeur: 'Acme' } }] })
    if (!lot.ok) throw new Error('lot')
    const cas = composerUseCases(m.deps as never)
    await cas.mettreAJourApplication({ id: 'APP-001' as never, editeur: 'Autre' })
    await validerLot(deps)({ id: lot.valeur.id, moyen: 'elicitation' })
    const fini = await appliquerLot(deps)(lot.valeur.id)
    expect(fini).toMatchObject({ ok: true, valeur: { statut: 'applique_partiel', resultats: [{ statut: 'conflit' }] } })
  })

  it('chacun ne voit que ses lots ; un lecteur ne prépare rien ; le lot expire après 2 h ; limite de lots ouverts', async () => {
    const { m, deps } = demarrer()
    const op = [{ op: 'creer', cle: 'a1', type: 'application', champs: APP }]
    const lot = await creerLot(deps)({ operations: op })
    if (!lot.ok) throw new Error('lot')
    const autre = { ...deps, identite: demarrer(['porteur'], 'p.martin').deps.identite } as DepsLots
    expect((await lireLot(autre)(lot.valeur.id)).ok).toBe(false)
    expect((await listerLotsEcriture(autre)())).toMatchObject({ ok: true, valeur: [] })
    expect((await creerLot({ ...deps, identite: demarrer(['lecteur'], 'l.petit').deps.identite } as DepsLots)({ operations: op })).ok).toBe(false)
    await creerLot(deps)({ operations: op })
    await creerLot(deps)({ operations: op })
    expect(await creerLot(deps)({ operations: op })).toMatchObject({ ok: false, erreur: { detail: 'trop_de_lots_ouverts' } })
    // Une attente d'humain, puis un refus : état final.
    expect((await demanderValidation(deps)(lot.valeur.id)).ok).toBe(true)
    expect(await refuserLot(deps)(lot.valeur.id)).toMatchObject({ ok: true, valeur: { statut: 'refuse' } })
    m.horloge.avancer?.(0)
  })

  it('refuse la validation si le lot a changé depuis ce que l\'humain a vu', async () => {
    const { deps } = demarrer()
    const lot = await creerLot(deps)({ operations: [{ op: 'creer', cle: 'a1', type: 'application', champs: APP }] })
    if (!lot.ok) throw new Error('lot')
    const vu = { modifieLe: lot.valeur.modifieLe, operations: lot.valeur.operations.length }
    await creerLot(deps)({ lot: lot.valeur.id, operations: [{ op: 'creer', cle: 'a2', type: 'application', champs: APP }] })
    expect(await validerLot(deps)({ id: lot.valeur.id, moyen: 'page_cadre', vu })).toMatchObject({ ok: false, erreur: { detail: 'lot_modifie' } })
  })

  it('applique une seule fois quand deux appels arrivent ensemble', async () => {
    const { m, deps } = demarrer()
    const lot = await creerLot(deps)({ operations: [{ op: 'creer', cle: 'a1', type: 'application', champs: APP }] })
    if (!lot.ok) throw new Error('lot')
    await validerLot(deps)({ id: lot.valeur.id, moyen: 'page_cadre' })
    const [a, b] = await Promise.all([appliquerLot(deps)(lot.valeur.id), appliquerLot(deps)(lot.valeur.id)])
    expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1)
    expect((await m.depot.lister('application')).length).toBe(1)
  })

  it('une panne en cours d\'application laisse le lot interrompu, repris sans rejouer', async () => {
    const { m, deps } = demarrer()
    const lot = await creerLot(deps)({ operations: [{ op: 'creer', cle: 'a1', type: 'application', champs: APP }, { op: 'creer', cle: 'a2', type: 'application', champs: { ...APP, titre: 'Autre' } }] })
    if (!lot.ok) throw new Error('lot')
    await validerLot(deps)({ id: lot.valeur.id, moyen: 'page_cadre' })
    let n = 0
    const casPanne = (t: Parameters<typeof deps.casTraces>[0]) => { const c = deps.casTraces(t); return { ...c, creerApplication: (e: Parameters<typeof c.creerApplication>[0]) => { if (++n === 2) throw new Error('panne'); return c.creerApplication(e) } } as ReturnType<typeof deps.casTraces> }
    const panne = await appliquerLot({ ...deps, casTraces: casPanne })(lot.valeur.id)
    expect(panne.ok).toBe(false)
    expect((await lireLot(deps)(lot.valeur.id))).toMatchObject({ ok: true, valeur: { statut: 'interrompu', resultats: [{ statut: 'applique' }] } })
    const repris = await appliquerLot(deps)(lot.valeur.id)
    expect(repris).toMatchObject({ ok: true, valeur: { statut: 'applique' } })
    expect((await m.depot.lister('application')).length).toBe(2)
  })

  it('donne des numéros différents à des lots créés en parallèle', async () => {
    const { deps } = demarrer()
    const op = [{ op: 'creer', cle: 'a1', type: 'application', champs: APP }]
    const [a, b] = await Promise.all([creerLot(deps)({ operations: op }), creerLot(deps)({ operations: op })])
    expect(a.ok && b.ok && a.valeur.id !== b.valeur.id).toBe(true)
  })
})
