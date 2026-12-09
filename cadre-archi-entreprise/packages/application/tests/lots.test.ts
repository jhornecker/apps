import { describe, expect, it } from 'vitest'
import type { IniId, LotIniId } from '@cadre/domaine'
import { ajouterLot, changerStatutLot, listerLots, modifierLot, supprimerLot } from '../src/index.ts'
import { avecEquipes, monde, objets } from './outils.ts'

const INI = 'INI-001' as IniId
const L = (n: number) => `INI-001-L${n}` as LotIniId
const lot = (n: number, surcharge: object = {}) => ({ id: `INI-001-L${n}`, titre: `Lot ${n}`, statut: 'a_planifier', ...surcharge })
const lots = async (m: ReturnType<typeof monde>) => {
  const r = await m.depot.lire(INI)
  return r.ok && r.valeur.type === 'initiative' ? { lots: r.valeur.lots, compteur: r.valeur.compteurLots } : undefined
}

describe('AjouterLot (RG-LOT-01, RG-LOT-02)', () => {
  it('le premier lot reçoit L1, statut a_planifier, compteur 1 ; il est écrit et indexé', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    const r = await ajouterLot(m.deps)({ initiative: INI, titre: 'Souscription épargne', livrables: 'Parcours' })
    expect(r.ok && r.valeur).toMatchObject({ compteurLots: 1, lots: [{ id: 'INI-001-L1', titre: 'Souscription épargne', statut: 'a_planifier', livrables: 'Parcours', liens: [] }] })
    expect(await m.index.lots({ initiative: INI })).toEqual([{ id: 'INI-001-L1', parent: INI, titre: 'Souscription épargne', statut: 'a_planifier' }])
  })
  it('numérote à la suite et n\'attribue jamais un ID supprimé', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    for (const t of ['A', 'B']) await ajouterLot(m.deps)({ initiative: INI, titre: t })
    expect((await supprimerLot(m.deps)({ lot: L(2) })).ok).toBe(true)
    const r = await ajouterLot(m.deps)({ initiative: INI, titre: 'C' })
    expect(r.ok && r.valeur.lots.map((l) => l.id)).toEqual(['INI-001-L1', 'INI-001-L3'])
    // Supprimer aussi le dernier : le compteur reste, le suivant est L4.
    await supprimerLot(m.deps)({ lot: L(3) })
    await supprimerLot(m.deps)({ lot: L(1) })
    expect((await lots(m))?.lots).toEqual([])
    const apres = await ajouterLot(m.deps)({ initiative: INI, titre: 'D' })
    expect(apres.ok && apres.valeur.lots[0]?.id).toBe('INI-001-L4')
  })
  it('le premier lot d\'une initiative en réalisation reprend l\'état du lot implicite (en_cours)', async () => {
    const m = monde()
    await m.poser(objets.initiative({ statut: 'en_realisation' }))
    const a = await ajouterLot(m.deps)({ initiative: INI, titre: 'Premier' })
    const b = await ajouterLot(m.deps)({ initiative: INI, titre: 'Second' })
    expect(a.ok && a.valeur.lots[0]?.statut).toBe('en_cours')
    expect(b.ok && b.valeur.lots[1]?.statut).toBe('a_planifier')
  })
  it('deux ajouts simultanés obtiennent deux ID distincts', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    await Promise.all([ajouterLot(m.deps)({ initiative: INI, titre: 'A' }), ajouterLot(m.deps)({ initiative: INI, titre: 'B' }), ajouterLot(m.deps)({ initiative: INI, titre: 'C' })])
    expect((await lots(m))?.lots.map((l) => l.id).sort()).toEqual(['INI-001-L1', 'INI-001-L2', 'INI-001-L3'])
  })
  it('refuse un titre vide, un lien invalide, une initiative inconnue ou terminée', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    expect(await ajouterLot(m.deps)({ initiative: INI, titre: ' ' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await ajouterLot(m.deps)({ initiative: INI, titre: 'x', liens: [{ type: 'depend_de', cible: 'APP-001' }] })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'liens' } })
    expect(await ajouterLot(m.deps)({ initiative: 'INI-099' as IniId, titre: 'x' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    const fin = monde()
    await fin.poser(objets.initiative({ statut: 'abandonnee' }))
    expect(await ajouterLot(fin.deps)({ initiative: INI, titre: 'x' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
  it('refuse plus de 100 lots (garde-fou)', async () => {
    const m = monde()
    await m.poser(objets.initiative({ lots: Array.from({ length: 100 }, (_, i) => lot(i + 1)), compteurLots: 100 }))
    expect(await ajouterLot(m.deps)({ initiative: INI, titre: 'de trop' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
  it('vérifie l\'existence des cibles de liens : application, initiative, lot', async () => {
    const m = monde()
    await m.poser(objets.initiative(), objets.initiative({ id: 'INI-041', lots: [lot(1, { id: 'INI-041-L1' })], compteurLots: 1 }), objets.application())
    const ok = await ajouterLot(m.deps)({
      initiative: INI, titre: 'x',
      liens: [{ type: 'touche', cible: 'APP-001', nature: 'modifie' }, { type: 'depend_de', cible: 'INI-041-L1', nature: 'fin_debut', criticite: 'bloquante', justification: 'ERP' }, { type: 'depend_de', cible: 'INI-041' }],
    })
    expect(ok.ok && ok.valeur.lots[0]?.liens).toHaveLength(3)
    expect(await ajouterLot(m.deps)({ initiative: INI, titre: 'y', liens: [{ type: 'depend_de', cible: 'INI-041-L9' }] })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable', id: 'INI-041-L9' } })
    expect(await ajouterLot(m.deps)({ initiative: INI, titre: 'y', liens: [{ type: 'touche', cible: 'APP-777', nature: 'cree' }] })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await ajouterLot(m.deps)({ initiative: INI, titre: 'y', liens: [{ type: 'depend_de', cible: 'INI-099' }] })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
  it('un lien ancien dont la cible a disparu n\'empêche aucune saisie (orphelin signalé plus tard) ; un lien nouveau vers une cible inconnue reste refusé', async () => {
    const m = monde()
    await m.poser(objets.initiative({ lots: [lot(1, { liens: [{ type: 'depend_de', cible: 'INI-041-L1' }] })], compteurLots: 1 }))
    const r = await ajouterLot(m.deps)({ initiative: INI, titre: 'Autre lot' })
    expect(r.ok && r.valeur.lots).toHaveLength(2)
    expect((await changerStatutLot(m.deps)({ lot: L(1), vers: 'planifie' })).ok).toBe(true)
    expect(await modifierLot(m.deps)({ lot: L(2), liens: [{ type: 'depend_de', cible: 'INI-041-L9' }] })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
  it('droits : un porteur sur ses initiatives seulement ; lecteur et décideur refusés', async () => {
    const proprio = monde(['porteur'], 'p.martin')
    await proprio.poser(objets.initiative({ porteur: 'p.martin' }))
    expect((await ajouterLot(proprio.deps)({ initiative: INI, titre: 'x' })).ok).toBe(true)
    const autre = monde(['porteur'], 'p.martin')
    await autre.poser(objets.initiative({ porteur: 'l.petit', creePar: 'l.petit' }))
    expect(await ajouterLot(autre.deps)({ initiative: INI, titre: 'x' })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'ajouterLot' } })
    expect(autre.journal.refus_).toHaveLength(1)
    for (const role of ['lecteur', 'decideur'] as const) {
      const m = monde([role])
      await m.poser(objets.initiative())
      expect(await ajouterLot(m.deps)({ initiative: INI, titre: 'x' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    }
  })
})

describe('ChangerStatutLot (cycle de vie)', () => {
  it('parcourt a_planifier → planifie → en_cours → livre', async () => {
    const m = monde()
    await m.poser(objets.initiative({ lots: [lot(1)], compteurLots: 1 }))
    for (const vers of ['planifie', 'en_cours', 'livre'] as const) {
      const r = await changerStatutLot(m.deps)({ lot: L(1), vers })
      expect(r.ok && r.valeur.lots[0]?.statut).toBe(vers)
    }
    expect((await m.index.lots({ statut: 'livre' })).map((l) => l.id)).toEqual(['INI-001-L1'])
  })
  it('refuse a_planifier → en_cours et un lot livré qu\'on abandonne', async () => {
    const m = monde()
    await m.poser(objets.initiative({ lots: [lot(1), lot(2, { statut: 'livre' })], compteurLots: 2 }))
    expect(await changerStatutLot(m.deps)({ lot: L(1), vers: 'en_cours' })).toEqual({ ok: false, erreur: { code: 'transition_lot_interdite', lot: 'INI-001-L1', de: 'a_planifier', vers: 'en_cours' } })
    expect(await changerStatutLot(m.deps)({ lot: L(2), vers: 'abandonne' })).toMatchObject({ ok: false, erreur: { code: 'transition_lot_interdite' } })
    expect((await lots(m))?.lots[0]?.statut).toBe('a_planifier')
  })
  it('un lot en cours s\'abandonne ; un lot abandonné ne bouge plus', async () => {
    const m = monde()
    await m.poser(objets.initiative({ lots: [lot(1, { statut: 'en_cours' })], compteurLots: 1 }))
    expect((await changerStatutLot(m.deps)({ lot: L(1), vers: 'abandonne' })).ok).toBe(true)
    expect(await changerStatutLot(m.deps)({ lot: L(1), vers: 'planifie' })).toMatchObject({ ok: false })
  })
  it('un lot inconnu, un ID mal formé ou une initiative terminée sont refusés', async () => {
    const m = monde()
    await m.poser(objets.initiative({ lots: [lot(1)], compteurLots: 1 }))
    expect(await changerStatutLot(m.deps)({ lot: L(7), vers: 'planifie' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await changerStatutLot(m.deps)({ lot: 'INI-001' as LotIniId, vers: 'planifie' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    const fin = monde()
    await fin.poser(objets.initiative({ statut: 'cloturee', lots: [lot(1)], compteurLots: 1 }))
    expect(await changerStatutLot(fin.deps)({ lot: L(1), vers: 'planifie' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})

describe('ModifierLot et SupprimerLot', () => {
  it('modifie titre, livrables et liens sans toucher le statut ni l\'ID', async () => {
    const m = monde()
    await m.poser(objets.initiative({ lots: [lot(1, { statut: 'planifie' })], compteurLots: 1 }), objets.application())
    const r = await modifierLot(m.deps)({ lot: L(1), titre: 'Nouveau', livrables: null, liens: [{ type: 'touche', cible: 'APP-001', nature: 'modifie' }] })
    expect(r.ok && r.valeur.lots[0]).toMatchObject({ id: 'INI-001-L1', titre: 'Nouveau', statut: 'planifie', livrables: null, liens: [{ type: 'touche', cible: 'APP-001', nature: 'modifie' }] })
    expect(await m.index.liensSortantsLot(L(1))).toEqual([{ type: 'touche', cible: 'APP-001', nature: 'modifie' }])
    expect(await modifierLot(m.deps)({ lot: L(1) })).toMatchObject({ ok: false, erreur: { detail: 'aucun_champ' } })
  })
  it('refuse l\'auto-dépendance (lien vers soi-même)', async () => {
    const m = monde()
    await m.poser(objets.initiative({ lots: [lot(1)], compteurLots: 1 }))
    expect(await modifierLot(m.deps)({ lot: L(1), liens: [{ type: 'depend_de', cible: 'INI-001-L1' }] })).toMatchObject({ ok: false, erreur: { code: 'lien_vers_soi_meme' } })
  })
  it('supprime un lot a_planifier ou abandonné, refuse les autres', async () => {
    const m = monde()
    await m.poser(objets.initiative({ lots: [lot(1), lot(2, { statut: 'abandonne' }), lot(3, { statut: 'planifie' }), lot(4, { statut: 'en_cours' }), lot(5, { statut: 'livre' })], compteurLots: 5 }))
    expect((await supprimerLot(m.deps)({ lot: L(1) })).ok).toBe(true)
    expect((await supprimerLot(m.deps)({ lot: L(2) })).ok).toBe(true)
    for (const n of [3, 4, 5]) expect(await supprimerLot(m.deps)({ lot: L(n) })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect((await lots(m))?.compteur).toBe(5)
  })
})

describe('ListerLots et index', () => {
  it('liste les lots de toutes les initiatives, filtrés par initiative et statut', async () => {
    const m = monde()
    await m.poser(
      objets.initiative({ lots: [lot(1), lot(2, { statut: 'en_cours' })], compteurLots: 2 }),
      objets.initiative({ id: 'INI-002', lots: [lot(1, { id: 'INI-002-L1', statut: 'en_cours' })], compteurLots: 1 }),
    )
    const ids = async (e: object) => { const r = await listerLots(m.deps)(e); return r.ok ? r.valeur.map((l) => l.id) : [] }
    expect(await ids({})).toEqual(['INI-001-L1', 'INI-001-L2', 'INI-002-L1'])
    expect(await ids({ initiative: 'INI-002' })).toEqual(['INI-002-L1'])
    expect(await ids({ statut: 'en_cours' })).toEqual(['INI-001-L2', 'INI-002-L1'])
  })
  it('les lots restent invisibles de la recherche et des liens entrants', async () => {
    const m = monde()
    await m.poser(objets.application(), objets.initiative({ lots: [lot(1, { titre: 'Souscription unique', liens: [{ type: 'touche', cible: 'APP-001', nature: 'modifie' }] })], compteurLots: 1 }))
    expect((await m.index.rechercher('Souscription')).map((r) => r.type)).not.toContain('lot')
    expect(await m.index.liensEntrants('APP-001' as never)).toEqual([])
  })
})

describe('Lots datés et équipe (UX-E12-F02)', () => {
  it('date un lot et nomme son équipe déclarée ; équipe nulle : celle de l\'initiative', async () => {
    const m = monde()
    const deps = avecEquipes(m, [{ code: 'equipe_a', libelle: 'Équipe A', portefeuille: 'digital', personnes: 4 }])
    await m.poser(objets.initiative({ lots: [lot(1)], compteurLots: 1 }))
    const a = await modifierLot(deps)({ lot: L(1), demarrage: '2027-T2', equipe: 'equipe_a' })
    expect(a.ok && a.valeur.lots[0]).toMatchObject({ demarrage: '2027-T2', equipe: 'equipe_a' })
    const b = await modifierLot(deps)({ lot: L(1), equipe: null })
    expect(b.ok && b.valeur.lots[0]?.equipe).toBeNull()
    const c = await modifierLot(deps)({ lot: L(1), demarrage: null })
    expect(c.ok && c.valeur.lots[0]?.demarrage).toBeNull()
  })
  it('équipe inconnue ou désactivée : refusée (equipe_inconnue) ; trimestre invalide : refusé', async () => {
    const m = monde()
    const deps = avecEquipes(m, [{ code: 'ancienne', libelle: 'Ancienne', active: false }])
    await m.poser(objets.initiative({ lots: [lot(1)], compteurLots: 1 }))
    expect(await modifierLot(deps)({ lot: L(1), equipe: 'inconnue' })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'equipe_inconnue' } })
    expect(await modifierLot(deps)({ lot: L(1), equipe: 'ancienne' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await ajouterLot(deps)({ initiative: INI, titre: 'x', equipe: 'inconnue' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await modifierLot(deps)({ lot: L(1), demarrage: '2027-T5' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
  it('un lot daté avant le démarrage de l\'initiative est enregistré (alerte non bloquante)', async () => {
    const m = monde()
    await m.poser(objets.initiative({ demarrage: '2027-T3' }))
    const r = await ajouterLot(m.deps)({ initiative: INI, titre: 'Tôt', demarrage: '2027-T1' })
    expect(r.ok && r.valeur.lots[0]?.demarrage).toBe('2027-T1')
  })
  it('rôle : le lecteur ne date pas un lot', async () => {
    const m = monde(['lecteur'])
    await m.poser(objets.initiative({ lots: [lot(1)], compteurLots: 1 }))
    expect(await modifierLot(m.deps)({ lot: L(1), demarrage: '2027-T2' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})
