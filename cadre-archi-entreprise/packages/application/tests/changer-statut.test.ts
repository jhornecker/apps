import { statutsDirects, type ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { changerStatut, lireFiche } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const aller = (m: ReturnType<typeof monde>, id: string, vers: string, empreinte?: string) => changerStatut(m.deps)({ id: id as ObjetId, vers, ...(empreinte === undefined ? {} : { empreinte }) })
const statut = async (m: ReturnType<typeof monde>, id: string) => ((await m.depot.lire(id as ObjetId)) as unknown as { valeur: { statut: string } }).valeur.statut

describe('statuts directs (domaine)', () => {
  it('les flux avec décideur, dérogation ou séance ne se choisissent pas d\'un clic', () => {
    expect(statutsDirects('decision', 'soumise')).toEqual(['brouillon'])
    expect(statutsDirects('decision', 'acceptee')).toEqual(['depreciee'])
    expect(statutsDirects('nc', 'ouverte')).toEqual(['en_remediation', 'levee'])
    expect(statutsDirects('instance', 'planifiee')).toEqual([])
    expect(statutsDirects('initiative', 'en_arbitrage')).toEqual(['decidee', 'en_instruction', 'abandonnee'])
    expect(statutsDirects('regle', 'active')).toEqual(['retiree'])
    expect(statutsDirects('gap', 'couvert')).toEqual(['resorbe', 'ouvert', 'abandonne'])
  })
})

describe('ChangerStatut', () => {
  it('change le statut d\'une transition directe, garde l\'historique', async () => {
    const m = monde(); await m.poser(objets.initiative({ statut: 'brouillon' }))
    const avant = (await m.depot.versions('INI-001' as ObjetId)).length
    expect((await aller(m, 'INI-001', 'en_qualification')).ok).toBe(true)
    expect(await statut(m, 'INI-001')).toBe('en_qualification')
    expect((await m.depot.versions('INI-001' as ObjetId)).length).toBe(avant + 1)
    expect((await m.index.lire('INI-001' as ObjetId))?.statut).toBe('en_qualification')
  })
  it('refuse une transition hors cycle de vie ou hors statuts directs, sans rien écrire', async () => {
    const m = monde(); await m.poser(objets.initiative({ statut: 'brouillon' }), objets.adr({ statut: 'soumise' }), objets.revue())
    expect(await aller(m, 'INI-001', 'cloturee')).toMatchObject({ ok: false, erreur: { detail: 'statut_non_direct' } })
    expect(await aller(m, 'ADR-001', 'acceptee')).toMatchObject({ ok: false, erreur: { detail: 'statut_non_direct' } })
    expect(await aller(m, 'REV-2026-12', 'ordre_du_jour_valide')).toMatchObject({ ok: false, erreur: { detail: 'statut_non_direct' } })
    expect(await statut(m, 'INI-001')).toBe('brouillon')
  })
  it('les règles de cohérence s\'appliquent : initiative décidée refusée tant qu\'un ADR bloquant n\'est pas tranché', async () => {
    const m = monde(); await m.poser(objets.initiative({ statut: 'en_arbitrage' }), objets.adr({ statut: 'soumise', liens: [{ type: 'decide_pour', cible: 'INI-001', bloquant: true, requisAvant: null }] }))
    expect(await aller(m, 'INI-001', 'decidee')).toMatchObject({ ok: false, erreur: { code: 'adr_bloquant_non_tranche' } })
  })
  it('NC en remédiation sans gap refusée ; ADR sans texte non proposable', async () => {
    const m = monde(); await m.poser(objets.nc(), objets.adr({ corps: '  ' }))
    expect(await aller(m, 'NC-001', 'en_remediation')).toMatchObject({ ok: false, erreur: { code: 'nc_remediation_sans_gap' } })
    expect(await aller(m, 'ADR-001', 'soumise')).toMatchObject({ ok: false, erreur: { detail: 'decision_sans_texte' } })
  })
  it('architecte seulement ; empreinte périmée refusée', async () => {
    const p = monde(['porteur'], 'm.martin'); await p.poser(objets.initiative({ porteur: 'm.martin' }))
    expect(await aller(p, 'INI-001', 'en_qualification')).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const m = monde(); await m.poser(objets.initiative())
    expect(await aller(m, 'INI-001', 'en_qualification', 'perime')).toMatchObject({ ok: false, erreur: { code: 'conflit_modification' } })
  })
  it('la fiche annonce les statuts atteignables selon le rôle', async () => {
    const m = monde(); await m.poser(objets.initiative({ statut: 'brouillon' }))
    const f = await lireFiche(m.deps)({ id: 'INI-001' as never })
    expect(f.ok && f.valeur.statutsAtteignables).toEqual(['en_qualification', 'abandonnee'])
    const l = monde(['lecteur']); await l.poser(objets.initiative())
    const fl = await lireFiche(l.deps)({ id: 'INI-001' as never })
    expect(fl.ok && fl.valeur.statutsAtteignables).toEqual([])
  })
})

describe('résumés annotés (pastilles modifiables dans les listes et les liens)', () => {
  it('listerObjets et les liens d\'une fiche annoncent les statuts atteignables selon le rôle', async () => {
    const { listerObjets } = await import('../src/index.ts')
    const a = monde(); await a.poser(objets.initiative({ statut: 'brouillon' }), objets.nc())
    const liste = await listerObjets(a.deps)({ type: 'initiative' })
    expect(liste.ok && liste.valeur[0]?.statutsAtteignables).toEqual(['en_qualification', 'abandonnee'])
    const f = await lireFiche(a.deps)({ id: 'NC-001' as never })
    expect(f.ok && f.valeur.sortants.find((s) => s.cible?.id === 'INI-001')?.cible?.statutsAtteignables).toEqual(['en_qualification', 'abandonnee'])
    const l = monde(['lecteur']); await l.poser(objets.initiative())
    const ll = await listerObjets(l.deps)({ type: 'initiative' })
    expect(ll.ok && ll.valeur[0]?.statutsAtteignables).toEqual([])
  })
})
