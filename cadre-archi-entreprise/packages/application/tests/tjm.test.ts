import { describe, expect, it } from 'vitest'
import { type EcrivainTjm, definirTjmEquipe, definirTjmGlobal, definirTjmPortefeuille, lireTjm, ParametragePortefeuillesMemoire, valoriserCharge } from '../src/index.ts'
import { monde } from './outils.ts'

// UX-E34 (T3) : use cases TJM sur adaptateurs en mémoire, valeurs fictives.

const PF = [{ code: 'finance', libelle: 'Finance et achats' }, { code: 'digital', libelle: 'Digital' }]
const EQ = [
  { code: 'offshore', libelle: 'Équipe Offshore', portefeuille: 'finance', personnes: 3, active: true },
  { code: 'securite', libelle: 'Sécurité', portefeuille: null, personnes: 2, active: false },
]
const avec = (roles: readonly string[] = ['architecte'], tjm?: { interne: number; externe: number | null }) => {
  const m = monde(roles as never)
  const pf = new ParametragePortefeuillesMemoire({ portefeuilles: PF, origines: [], equipes: EQ, ...(tjm === undefined ? {} : { tjm }) })
  return { deps: { ...m.deps, portefeuilles: pf, ecrivainTjm: pf }, pf }
}

describe('lireTjm', () => {
  it('rend les trois niveaux avec la valeur propre, la valeur résolue et son origine', async () => {
    const { deps } = avec(['lecteur'], { interne: 600, externe: 780 })
    expect((await definirTjmPortefeuille({ ...deps, identite: monde(['architecte']).deps.identite })({ code: 'finance', interne: 650 })).ok).toBe(true)
    const l = await lireTjm(deps)()
    expect(l.ok).toBe(true)
    if (!l.ok) return
    expect(l.valeur.global).toEqual({ interne: 600, externe: 780 })
    expect(l.valeur.globalResolu).toEqual({ interne: { valeur: 600, origine: 'global' }, externe: { valeur: 780, origine: 'global' } })
    expect(l.valeur.portefeuilles.find((p) => p.code === 'finance')).toMatchObject({ propre: { interne: 650, externe: null }, resolu: { interne: { valeur: 650, origine: 'portefeuille' }, externe: { valeur: 780, origine: 'global' } } })
    expect(l.valeur.equipes.find((e) => e.code === 'offshore')?.resolu.interne).toEqual({ valeur: 650, origine: 'portefeuille' })
    expect(l.valeur.surcharges).toEqual({ portefeuilles: 1, equipes: 0 })
    expect(l.valeur.modifiable).toBe(false)
  })

  it('externe global non renseigné : résolu nul ; le lecteur et le porteur lisent, `modifiable` suit le rôle', async () => {
    for (const role of ['lecteur', 'porteur', 'decideur', 'architecte']) {
      const l = await lireTjm(avec([role]).deps)()
      expect(l.ok && l.valeur.portefeuilles[0]?.resolu.externe).toBeNull()
      expect(l.ok && l.valeur.modifiable).toBe(role === 'architecte')
    }
  })

  it('sans lecteur câblé : défauts du domaine', async () => {
    const l = await lireTjm(monde().deps)()
    expect(l.ok && l.valeur).toMatchObject({ global: { interne: 700, externe: null }, globalResolu: { interne: { valeur: 700, origine: 'global' }, externe: null }, portefeuilles: [], equipes: [], source: 'defaut' })
  })
})

describe('definirTjmGlobal', () => {
  it('définit l\'interne et l\'externe, séparément', async () => {
    const { deps, pf } = avec()
    expect(await definirTjmGlobal(deps)({ externe: 780 })).toEqual({ ok: true, valeur: { interne: 700, externe: 780 } })
    expect(await definirTjmGlobal(deps)({ interne: 600 })).toEqual({ ok: true, valeur: { interne: 600, externe: 780 } })
    expect((await pf.lire()).parametrage.tjm).toEqual({ interne: 600, externe: 780 })
  })

  it('refuse un aucun champ, une valeur hors bornes ou décimale, un champ inconnu', async () => {
    const { deps } = avec()
    expect(await definirTjmGlobal(deps)({})).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'aucun_champ' } })
    for (const interne of [0, 100_000, 650.5, -1]) expect(await definirTjmGlobal(deps)({ interne })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'valeur_invalide' } })
    expect(await definirTjmGlobal(deps)({ tjInterne: 600 } as never)).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await definirTjmGlobal(deps)({ interne: 99_999 })).toMatchObject({ ok: true })
    expect(await definirTjmGlobal(deps)({ interne: 1 })).toMatchObject({ ok: true })
  })

  it('refuse les autres rôles et un paramétrage sans écrivain', async () => {
    for (const role of ['porteur', 'lecteur', 'decideur']) {
      const { deps } = avec([role])
      expect(await definirTjmGlobal(deps)({ interne: 650 })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    }
    const { deps } = avec()
    expect(await definirTjmGlobal({ ...deps, ecrivainTjm: undefined })({ interne: 650 })).toMatchObject({ ok: false, erreur: { detail: 'parametrage_non_modifiable' } })
  })
})

describe('definirTjmPortefeuille et definirTjmEquipe', () => {
  it('absent = inchangé, null = hérite', async () => {
    const { deps, pf } = avec()
    expect(await definirTjmPortefeuille(deps)({ code: 'finance', interne: 650, externe: 800 })).toEqual({ ok: true, valeur: { interne: 650, externe: 800 } })
    expect(await definirTjmPortefeuille(deps)({ code: 'finance', externe: null })).toEqual({ ok: true, valeur: { interne: 650, externe: null } })
    expect((await pf.lire()).parametrage.portefeuilles.find((p) => p.code === 'finance')).toMatchObject({ tjmInterne: 650, tjmExterne: null })
    expect(await definirTjmEquipe(deps)({ code: 'securite', externe: 520 })).toEqual({ ok: true, valeur: { interne: null, externe: 520 } })
    expect(await definirTjmEquipe(deps)({ code: 'securite', externe: null })).toEqual({ ok: true, valeur: { interne: null, externe: null } })
  })

  it('une équipe inactive reste modifiable ; code inconnu, aucun champ et bornes refusés', async () => {
    const { deps } = avec()
    expect(await definirTjmEquipe(deps)({ code: 'securite', interne: 500 })).toMatchObject({ ok: true })
    expect(await definirTjmEquipe(deps)({ code: 'inconnue', interne: 500 })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await definirTjmPortefeuille(deps)({ code: 'inconnu', interne: 500 })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await definirTjmPortefeuille(deps)({ code: 'finance' })).toMatchObject({ ok: false, erreur: { detail: 'aucun_champ' } })
    expect(await definirTjmPortefeuille(deps)({ code: 'finance', interne: 0 })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
    expect(await definirTjmEquipe(deps)({ code: 'offshore', externe: 100_000 })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
  })

  it('porteur et lecteur refusés', async () => {
    for (const role of ['porteur', 'lecteur']) {
      const { deps } = avec([role])
      expect(await definirTjmPortefeuille(deps)({ code: 'finance', interne: 650 })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
      expect(await definirTjmEquipe(deps)({ code: 'offshore', interne: 650 })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    }
  })
})

describe('écritures simultanées (fusion sous la file de l\'adaptateur)', () => {
  it('interne et externe saisis en même temps sur le même portefeuille, la même équipe et le global : aucune valeur perdue', async () => {
    const { deps, pf } = avec()
    await Promise.all([
      definirTjmPortefeuille(deps)({ code: 'finance', interne: 650 }),
      definirTjmPortefeuille(deps)({ code: 'finance', externe: 800 }),
      definirTjmEquipe(deps)({ code: 'offshore', interne: 500 }),
      definirTjmEquipe(deps)({ code: 'offshore', externe: 520 }),
      definirTjmGlobal(deps)({ interne: 610 }),
      definirTjmGlobal(deps)({ externe: 790 }),
    ])
    const { parametrage } = await pf.lire()
    expect(parametrage.portefeuilles.find((p) => p.code === 'finance')).toMatchObject({ tjmInterne: 650, tjmExterne: 800 })
    expect(parametrage.equipes.find((e) => e.code === 'offshore')).toMatchObject({ tjmInterne: 500, tjmExterne: 520 })
    expect(parametrage.tjm).toEqual({ interne: 610, externe: 790 })
  })
})

describe('fichier de Paramétrage inutilisable (yaml_invalide, parametrage_invalide, chemin_refuse)', () => {
  const casse = (message: string): EcrivainTjm => {
    const echec = async (): Promise<never> => { throw new Error(message) }
    return { definirTjmGlobal: echec, definirTjmPortefeuille: echec, definirTjmEquipe: echec }
  }
  for (const message of ['yaml_invalide', 'parametrage_invalide', 'chemin_refuse'])
    it(`${message} : refus métier parametrage_non_modifiable sur les trois commandes, jamais une exception`, async () => {
      const { deps } = avec()
      const d = { ...deps, ecrivainTjm: casse(message) }
      const attendu = { ok: false, erreur: { code: 'validation', detail: 'parametrage_non_modifiable' } }
      expect(await definirTjmGlobal(d)({ interne: 650 })).toMatchObject(attendu)
      expect(await definirTjmPortefeuille(d)({ code: 'finance', interne: 650 })).toMatchObject(attendu)
      expect(await definirTjmEquipe(d)({ code: 'offshore', interne: 650 })).toMatchObject(attendu)
    })

  it('une autre panne technique n\'est pas masquée', async () => {
    const { deps } = avec()
    await expect(definirTjmGlobal({ ...deps, ecrivainTjm: casse('disque_plein') })({ interne: 650 })).rejects.toThrow('disque_plein')
  })
})

describe('valoriserCharge', () => {
  const ecrire = async (deps: ReturnType<typeof avec>['deps']) => {
    await definirTjmGlobal(deps)({ interne: 600, externe: 780 })
    await definirTjmPortefeuille(deps)({ code: 'finance', externe: 800 })
    await definirTjmEquipe(deps)({ code: 'offshore', externe: 520 })
  }

  it('valorise au TJM résolu : l\'équipe, puis le portefeuille, puis le global', async () => {
    const { deps } = avec()
    await ecrire(deps)
    expect(await valoriserCharge(deps)({ jours: 120, nature: 'interne' })).toMatchObject({ ok: true, valeur: { montant: 72_000, tjm: { valeur: 600, origine: 'global' }, unite: 'EUR', origineNom: null } })
    expect(await valoriserCharge(deps)({ jours: 10, nature: 'externe', portefeuille: 'finance' })).toMatchObject({ ok: true, valeur: { montant: 8_000, tjm: { origine: 'portefeuille' }, origineNom: 'Finance et achats' } })
    expect(await valoriserCharge(deps)({ jours: 10, nature: 'externe', equipe: 'offshore' })).toMatchObject({ ok: true, valeur: { montant: 5_200, tjm: { valeur: 520, origine: 'equipe' }, equipe: 'offshore', portefeuille: null, origineNom: 'Équipe Offshore' } })
  })

  it('reconnaît le libellé exact sans casse ni accents, et arrondit à l\'euro', async () => {
    const { deps } = avec()
    await ecrire(deps)
    expect(await valoriserCharge(deps)({ jours: 2.5, nature: 'externe', portefeuille: 'FINANCE ET ACHATS', equipe: 'equipe offshore' })).toMatchObject({ ok: true, valeur: { montant: 1_300, portefeuille: 'finance', equipe: 'offshore' } })
    expect(await valoriserCharge(deps)({ jours: 0.33, nature: 'interne' })).toMatchObject({ ok: true, valeur: { montant: 198 } })
  })

  it('refuse un portefeuille ou une équipe inconnus, des jours hors bornes ; `tjm_non_renseigne` sans externe global', async () => {
    const { deps } = avec()
    expect(await valoriserCharge(deps)({ jours: 5, nature: 'interne', portefeuille: 'rien' })).toMatchObject({ ok: false, erreur: { detail: 'portefeuille_inconnu' } })
    expect(await valoriserCharge(deps)({ jours: 5, nature: 'interne', equipe: 'rien' })).toMatchObject({ ok: false, erreur: { detail: 'equipe_inconnue' } })
    for (const jours of [0, -1, 100_001, 1.234]) expect(await valoriserCharge(deps)({ jours, nature: 'interne' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await valoriserCharge(deps)({ jours: 5, nature: 'externe' })).toEqual({ ok: false, erreur: { code: 'tjm_non_renseigne', nature: 'externe' } })
    expect(await valoriserCharge(deps)({ jours: 5, nature: 'interne' })).toMatchObject({ ok: true, valeur: { montant: 3_500 } })
  })

  it('ouvert à tous les rôles', async () => {
    for (const role of ['lecteur', 'porteur', 'decideur']) expect((await valoriserCharge(avec([role]).deps)({ jours: 5, nature: 'interne' })).ok).toBe(true)
  })
})
