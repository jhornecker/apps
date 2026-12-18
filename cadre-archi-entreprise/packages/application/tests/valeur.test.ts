import type { IniId, ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { apercuValeur, lireFiche, lireValidation, noterValeur, noterWsjf } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'
import { renseignerAttenduRevue } from '../src/commandes/revues-attendus.ts'

// UX-E08-F01 (noterValeur, aperçu) et F02 (valeur déclarée, attendu calculé de la porte B). Données fictives de la maquette.

const INI = 'INI-001' as IniId
const ini = (extra: object = {}) => objets.initiative({ portefeuille: 'digital', statut: 'en_instruction', ...extra })
const lire = async (m: Monde) => {
  const r = await m.depot.lire(INI as ObjetId)
  if (!r.ok || r.valeur.type !== 'initiative') throw new Error('absente')
  return r.valeur
}
const versions = async (m: Monde) => m.depot.versions(INI as ObjetId)

describe('noterValeur (RG-VAL-06)', () => {
  it('écrit en une seule version les quatre notes, les natures et la valeur attendue ; la taille est conservée ; note noterValeur', async () => {
    const m = monde(); await m.poser(ini({ wsjf: { valeurMetier: 2, taille: 3 } }))
    const avant = (await versions(m)).length
    const r = await noterValeur(m.deps)({ id: INI, valeurMetier: 4, urgence: 3, reductionRisque: 2, effetLevier: 5, nature: ['qualitatif', 'croissance'], valeurAttendue: '  Image de marque, 200 k€  ' })
    expect(r.ok).toBe(true)
    const lue = await lire(m)
    expect(lue.wsjf).toEqual({ valeurMetier: 4, urgence: 3, reductionRisque: 2, taille: 3, effetLevier: 5 })
    expect(lue.valeur).toMatchObject({ nature: ['qualitatif', 'croissance'], valeurAttendue: 'Image de marque, 200 k€' })
    const v = await versions(m)
    expect(v).toHaveLength(avant + 1)
    expect(v.at(-1)?.note).toMatchObject({ action: 'noterValeur' })
  })
  it('null efface une note ; une clé absente reste inchangée ; valeur attendue vide effacée', async () => {
    const m = monde(); await m.poser(ini({ wsjf: { valeurMetier: 4, urgence: 3, taille: 5 }, valeur: { valeurAttendue: 'x', nature: ['productivite'] } }))
    await noterValeur(m.deps)({ id: INI, urgence: null, valeurAttendue: '' })
    const lue = await lire(m)
    expect(lue.wsjf).toEqual({ valeurMetier: 4, urgence: null, reductionRisque: null, taille: 5, effetLevier: null })
    expect(lue.valeur).toMatchObject({ valeurAttendue: null, nature: ['productivite'] })
  })
  it('taille (UX-E12-L4, RG-RPR-05) : enregistrée, effacée par null, inchangée si absente, refusée hors 1, 2, 3, 5, 8', async () => {
    const m = monde(); await m.poser(ini({ wsjf: { valeurMetier: 4, taille: 3 } }))
    await noterValeur(m.deps)({ id: INI, taille: 8 })
    expect((await lire(m)).wsjf).toMatchObject({ valeurMetier: 4, taille: 8 })
    await noterValeur(m.deps)({ id: INI, urgence: 2 })
    expect((await lire(m)).wsjf).toMatchObject({ taille: 8 })
    await noterValeur(m.deps)({ id: INI, taille: null })
    expect((await lire(m)).wsjf).toMatchObject({ valeurMetier: 4, taille: null })
    expect(await noterValeur(m.deps)({ id: INI, taille: 4 })).toMatchObject({ ok: false, erreur: { chemin: 'taille', detail: 'valeur_invalide' } })
    const lecteur = monde(['lecteur']); await lecteur.poser(ini())
    expect(await noterValeur(lecteur.deps)({ id: INI, taille: 2 })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
  it('toutes les notes effacées : wsjf nul', async () => {
    const m = monde(); await m.poser(ini({ wsjf: { effetLevier: 2 } }))
    await noterValeur(m.deps)({ id: INI, effetLevier: null })
    expect((await lire(m)).wsjf).toBeNull()
  })
  it('rien de changé : aucune écriture', async () => {
    const m = monde(); await m.poser(ini({ wsjf: { valeurMetier: 4, effetLevier: 5 }, valeur: { valeurAttendue: 'Gain' } }))
    const avant = (await versions(m)).length
    const r = await noterValeur(m.deps)({ id: INI, valeurMetier: 4, effetLevier: 5, valeurAttendue: 'Gain' })
    expect(r.ok).toBe(true)
    expect(await versions(m)).toHaveLength(avant)
  })
  it('refuse une note hors 1..5, une nature inconnue ou en double', async () => {
    const m = monde(); await m.poser(ini())
    expect(await noterValeur(m.deps)({ id: INI, valeurMetier: 8 })).toMatchObject({ ok: false, erreur: { chemin: 'valeurMetier', detail: 'valeur_invalide' } })
    expect(await noterValeur(m.deps)({ id: INI, effetLevier: 2.5 })).toMatchObject({ ok: false, erreur: { chemin: 'effetLevier' } })
    expect(await noterValeur(m.deps)({ id: INI, nature: ['image'] })).toMatchObject({ ok: false, erreur: { chemin: 'nature' } })
    expect(await noterValeur(m.deps)({ id: INI, nature: ['qualitatif', 'qualitatif'] })).toMatchObject({ ok: false, erreur: { chemin: 'nature' } })
  })
  it('rôles : lecteur refusé ; porteur seulement sur ses initiatives ; initiative close refusée', async () => {
    const lecteur = monde(['lecteur']); await lecteur.poser(ini())
    expect(await noterValeur(lecteur.deps)({ id: INI, urgence: 2 })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const autre = monde(['porteur'], 'p.martin'); await autre.poser(ini({ porteur: 'x.autre', creePar: 'x.autre' }))
    expect(await noterValeur(autre.deps)({ id: INI, urgence: 2 })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const sien = monde(['porteur'], 'p.martin'); await sien.poser(ini({ porteur: 'p.martin' }))
    expect(await noterValeur(sien.deps)({ id: INI, urgence: 2 })).toMatchObject({ ok: true })
    const close = monde(); await close.poser(ini({ statut: 'cloturee' }))
    expect(await noterValeur(close.deps)({ id: INI, urgence: 2 })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})

describe('noterWsjf garde l\'effet de levier (LLD V1-6)', () => {
  it('quatre notes de priorisation : le levier est conservé ; null efface les notes du WSJF, pas le levier', async () => {
    const m = monde(); await m.poser(ini({ wsjf: { effetLevier: 4 } }))
    await noterWsjf(m.deps)({ id: INI, wsjf: { valeurMetier: 5, urgence: 4, reductionRisque: 3, taille: 8 } })
    expect((await lire(m)).wsjf).toEqual({ valeurMetier: 5, urgence: 4, reductionRisque: 3, taille: 8, effetLevier: 4 })
    await noterWsjf(m.deps)({ id: INI, wsjf: null })
    expect((await lire(m)).wsjf).toEqual({ valeurMetier: null, urgence: null, reductionRisque: null, taille: null, effetLevier: 4 })
  })
})

describe('apercuValeur (RG-VAL-07)', () => {
  it('valeur, coût du retard, score et valeur déclarée pour des notes non enregistrées ; rien n\'est écrit', async () => {
    const m = monde(['lecteur']); await m.poser(ini({ wsjf: { taille: 3 }, valeur: { valeurAttendue: 'Gain' } }))
    const avant = (await versions(m)).length
    const r = await apercuValeur(m.deps)({ id: INI, valeurMetier: 4, urgence: 3, reductionRisque: 2, effetLevier: 5 })
    expect(r).toEqual({ ok: true, valeur: { niveau: { valeur: 3.5, notes: { valeurMetier: 4, urgence: 3, reductionRisque: 2, effetLevier: 5 }, comptees: 4, total: 4 }, coutDuRetard: 9, score: 3, valeurDeclaree: 'fourni', modifiable: false, remplirAssistant: { permis: false, raison: 'assistant_inactif' } } })
    expect(await versions(m)).toHaveLength(avant)
  })
  it('note absente : celle de l\'initiative ; null : effacée ; deux notes : 4,5, pas de WSJF', async () => {
    const m = monde(); await m.poser(ini({ wsjf: { valeurMetier: 4, urgence: 3, taille: 3 } }))
    const r = await apercuValeur(m.deps)({ id: INI, urgence: null, effetLevier: 5 })
    expect(r).toMatchObject({ ok: true, valeur: { niveau: { valeur: 4.5, comptees: 2 }, coutDuRetard: null, score: null, valeurDeclaree: 'partiel' } })
  })
  it('modifiable : la garde de noterValeur (architecte oui ; lecteur, porteur d’une autre initiative, initiative close non)', async () => {
    const m = monde(); await m.poser(ini())
    expect(await apercuValeur(m.deps)({ id: INI })).toMatchObject({ ok: true, valeur: { modifiable: true } })
    const p = monde(['porteur'], 'p.martin'); await p.poser(ini({ porteur: 'x.autre', creePar: 'x.autre' }))
    expect(await apercuValeur(p.deps)({ id: INI })).toMatchObject({ ok: true, valeur: { modifiable: false } })
    const c = monde(); await c.poser(ini({ statut: 'abandonnee' }))
    expect(await apercuValeur(c.deps)({ id: INI })).toMatchObject({ ok: true, valeur: { modifiable: false } })
  })
  it('refuse une note hors échelle ; initiative inconnue', async () => {
    const m = monde(); await m.poser(ini())
    expect(await apercuValeur(m.deps)({ id: INI, urgence: 8 })).toMatchObject({ ok: false, erreur: { chemin: 'urgence' } })
    expect(await apercuValeur(m.deps)({ id: INI, taille: 4 })).toMatchObject({ ok: false, erreur: { chemin: 'taille' } })
    expect(await apercuValeur(m.deps)({ id: 'INI-099' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})

describe('valeur déclarée à la porte B (UX-E08-F02)', () => {
  it('attendu calculé : renseignerAttenduRevue le refuse', async () => {
    const m = monde(); await m.poser(ini({ validation: 'avant_projet', revues: [{ id: 'INI-001-E1', type: 'b', creeLe: '2026-11-20', creePar: 'a.durand' }], compteurRevues: 1 }))
    expect(await renseignerAttenduRevue(m.deps)({ revue: 'INI-001-E1', code: 'hld', statut: 'fourni' })).toMatchObject({ ok: false, erreur: { code: 'revue_refusee', raison: 'attendu_derive' } })
  })
  it('lireValidation : ligne calculée de la porte B et détail de la valeur', async () => {
    const m = monde(); await m.poser(ini({ validation: 'avant_projet', revues: [{ id: 'INI-001-E1', type: 'b', creeLe: '2026-11-20', creePar: 'a.durand' }], compteurRevues: 1, wsjf: { valeurMetier: 4, urgence: 3, reductionRisque: 2, effetLevier: 5 }, valeur: { valeurAttendue: 'Image de marque' } }))
    const r = await lireValidation(m.deps)({ id: INI })
    if (!r.ok) throw new Error('lecture refusée')
    const b = r.valeur.revues.find((x) => x.type === 'b')
    // La valeur déclarée n'est plus une ligne du recueil de la porte B (elle se lit dans « Qualification et valeur ») ; son détail reste servi.
    expect(b?.attendus.some((a) => a.code === 'valeur_declaree')).toBe(false)
    expect(b?.score).toMatchObject({ total: 12 })
    expect(r.valeur.valeurDeclaree).toEqual({ valeur: 3.5, comptees: 4, total: 4, decrite: true })
  })
})

describe('Fiche.modifiable annonce la priorité (UX-E12-L4, RG-RPR-04)', () => {
  const modifiable = async (m: Monde) => { const r = await lireFiche(m.deps)({ id: INI }); return r.ok ? r.valeur.modifiable : null }
  it('architecte et porteur de l\'initiative : contient priorite, sans Budget comme avec', async () => {
    const a = monde(); await a.poser(ini())
    expect(await modifiable(a)).toContain('priorite')
    const p = monde(['porteur'], 'p.martin'); await p.poser(ini({ porteur: 'p.martin', creePar: 'p.martin' }))
    expect(await modifiable(p)).toContain('priorite')
  })
  it('ni lecteur, ni porteur d\'une autre initiative, ni initiative finale', async () => {
    const l = monde(['lecteur']); await l.poser(ini())
    expect(await modifiable(l)).not.toContain('priorite')
    const autre = monde(['porteur'], 'p.martin'); await autre.poser(ini({ porteur: 'x.autre', creePar: 'x.autre' }))
    expect(await modifiable(autre)).not.toContain('priorite')
    const f = monde(); await f.poser(ini({ statut: 'cloturee' }))
    expect(await modifiable(f)).not.toContain('priorite')
  })
})
