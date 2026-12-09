import type { Initiative, Role } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { champsCibles } from '../src/chat/source/champs-cibles.ts'
import { monde, objets } from './outils.ts'

// UX-E13-L3, RG-SRC-03, RG-ASS-01 : les champs qu'une source peut remplir pour cet utilisateur, décidés avant tout appel au modèle.

const env = (roles: readonly Role[], id = 'a.durand', extensions?: readonly string[]) => {
  const m = monde(roles, id)
  const deps = { ...m.deps, ...(extensions === undefined ? {} : { extensions }) } as never
  return { m, deps, utilisateur: { id, roles } as never }
}
const cible = (surcharge: object = {}) => ({ type: 'initiative' as const, objet: objets.initiative({ statut: 'en_instruction', ...surcharge }) as Initiative, lot: null })
const noms = (r: Awaited<ReturnType<typeof champsCibles>>) => (r.ok ? r.valeur.map((c) => c.champ) : [])

describe('champs cibles : seulement ce que l\'utilisateur peut modifier', () => {
  it('architecte : tout le catalogue sauf statut, priorité et statut budget', async () => {
    const e = env(['architecte'], 'a.durand', ['architecture', 'budget'])
    const r = await champsCibles(e.deps, e.utilisateur, cible(), 'texte_colle')
    expect(noms(r)).toContain('demarrage')
    expect(noms(r)).toContain('sousEnveloppes')
    for (const hors of ['statut', 'priorite', 'statutBudget']) expect(noms(r)).not.toContain(hors)
  })

  it('une extension inactive ne laisse aucune trace : le budget n\'est pas un champ cible', async () => {
    const e = env(['architecte'])
    expect(noms(await champsCibles(e.deps, e.utilisateur, cible(), 'texte_colle'))).not.toContain('sousEnveloppes')
  })

  it('la Qualification : exactement les champs de la valeur', async () => {
    const e = env(['architecte'])
    expect(noms(await champsCibles(e.deps, e.utilisateur, cible(), 'qualification'))).toEqual(['valeurMetier', 'urgence', 'reductionRisque', 'effetLevier', 'taille', 'natureValeur', 'valeurAttendue'])
  })

  it('la Qualification d\'un objet qui n\'est pas une initiative : source_incompatible', async () => {
    const e = env(['architecte'])
    const c = { type: 'gap' as const, objet: objets.gap(), lot: null }
    expect(await champsCibles(e.deps, e.utilisateur, c, 'qualification')).toEqual({ ok: false, erreur: { code: 'source_incompatible' } })
  })

  it('les champs demandés restreignent ; un champ demandé inconnu ou hors source est dit', async () => {
    const e = env(['architecte'])
    expect(noms(await champsCibles(e.deps, e.utilisateur, cible(), 'texte_colle', ['demarrage', 'porteur']))).toEqual(['porteur', 'demarrage'])
    expect(await champsCibles(e.deps, e.utilisateur, cible(), 'texte_colle', ['couleur'])).toEqual({ ok: false, erreur: { code: 'champ_inconnu' } })
    expect(await champsCibles(e.deps, e.utilisateur, cible(), 'texte_colle', ['priorite'])).toEqual({ ok: false, erreur: { code: 'champ_hors_cible' } })
  })
})

describe('refus avant tout appel au modèle', () => {
  it('porteur sur l\'initiative d\'un autre : pas_sur_cet_objet', async () => {
    const e = env(['porteur'], 'm.martin')
    expect(await champsCibles(e.deps, e.utilisateur, cible({ porteur: 'a.durand' }), 'texte_colle')).toEqual({ ok: false, erreur: { code: 'pas_sur_cet_objet' } })
    expect(await champsCibles(e.deps, e.utilisateur, cible({ porteur: 'a.durand' }), 'qualification')).toEqual({ ok: false, erreur: { code: 'pas_sur_cet_objet' } })
  })

  it('porteur sur la sienne : ses champs ; initiative close : statut_final', async () => {
    const e = env(['porteur'], 'm.martin')
    expect(noms(await champsCibles(e.deps, e.utilisateur, cible({ porteur: 'm.martin' }), 'qualification')).length).toBeGreaterThan(0)
    const a = env(['architecte'])
    expect(await champsCibles(a.deps, a.utilisateur, cible({ statut: 'cloturee' }), 'qualification')).toEqual({ ok: false, erreur: { code: 'statut_final' } })
  })

  it('lecteur : non_autorise', async () => {
    const e = env(['lecteur'])
    expect(await champsCibles(e.deps, e.utilisateur, cible(), 'texte_colle')).toEqual({ ok: false, erreur: { code: 'non_autorise' } })
  })
})
