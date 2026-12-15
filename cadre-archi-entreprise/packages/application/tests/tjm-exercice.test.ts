import { describe, expect, it } from 'vitest'
import { Exercice, figerTjm, type ExerciceId } from '@cadre/domaine'
import { heriterTjmExercice, lireExercice, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { exerciceCalcul } from '../src/requetes/tjm-exercice.ts'
import { monde, objets } from './outils.ts'

// UX-E34 (T1) : l'exercice prêt au calcul (RG-TJM-04) et `heriterTjmExercice` (Q1). Adaptateurs en mémoire, TJM fictifs.

const EXE = 'EXE-2027' as ExerciceId
const PTF = new ParametragePortefeuillesMemoire({
  tjm: { interne: 600, externe: 780 },
  portefeuilles: [{ code: 'socle', libelle: 'Socle', tjmInterne: 650 }, { code: 'finance', libelle: 'Finance' }],
  equipes: [{ code: 'offshore', libelle: 'Offshore', portefeuille: 'finance', personnes: 2, tjmExterne: 520 }],
})
const exerciceOuvert = (surcharge: object = {}): Exercice => Exercice.parse(objets.exercice(surcharge))
const PHOTO = figerTjm({ global: { interne: 700, externe: null }, portefeuilles: { socle: { interne: 650, externe: null } }, equipes: {} }, '2027-06-30T10:00:00.000Z', 'conversion')

describe('exerciceCalcul (RG-TJM-04)', () => {
  it('sans photo : les niveaux du Paramétrage courant', async () => {
    const calcul = await exerciceCalcul({ portefeuilles: PTF }, exerciceOuvert())
    expect(calcul.tjm).toEqual({
      global: { interne: 600, externe: 780 },
      portefeuilles: { socle: { interne: 650, externe: null } },
      equipes: { offshore: { interne: null, externe: 520, portefeuille: 'finance' } },
    })
    expect(calcul.id).toBe(EXE)
  })

  it('avec une photo : la photo l\'emporte, le Paramétrage courant n\'est pas lu', async () => {
    const calcul = await exerciceCalcul({ portefeuilles: PTF }, exerciceOuvert({ tjmFige: PHOTO }))
    expect(calcul.tjm).toEqual({ global: { interne: 700, externe: null }, portefeuilles: { socle: { interne: 650, externe: null } }, equipes: {} })
  })

  it('sans lecteur câblé : défauts du domaine (global 700, aucune surcharge)', async () => {
    expect((await exerciceCalcul({}, exerciceOuvert())).tjm).toEqual({ global: { interne: 700, externe: null }, portefeuilles: {}, equipes: {} })
  })
})

describe('lireExercice : TJM de la photo et du Paramétrage (aperçu du passage)', () => {
  it('`global` suit la photo de l\'exercice, `parametrage` le Paramétrage courant : l\'aperçu de N+1 montre ce que N+1 héritera', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.exercice({ tjmFige: PHOTO }))
    const deps = { ...m.deps, extensions: ['architecture', 'budget'] as const, portefeuilles: PTF }
    const r = await lireExercice(deps)({ id: EXE })
    expect(r.ok && r.valeur.tjm).toMatchObject({ fige: true, raison: 'conversion', global: { interne: 700, externe: null }, parametrage: { interne: 600, externe: 780 }, peutHeriter: true })
  })

  it('`peutHeriter` : architecte seul (le décideur lit mais ne peut pas libérer), exercice ouvert seulement', async () => {
    const lu = async (role: 'architecte' | 'decideur', surcharge: object = {}) => {
      const m = monde([role])
      await m.poser(objets.exercice({ tjmFige: PHOTO, ...surcharge }))
      const r = await lireExercice({ ...m.deps, extensions: ['architecture', 'budget'] as const, portefeuilles: PTF })({ id: EXE })
      return r.ok && r.valeur.tjm.peutHeriter
    }
    expect(await lu('architecte')).toBe(true)
    expect(await lu('decideur')).toBe(false)
    expect(await lu('architecte', { statut: 'clos' })).toBe(false)
  })
})

describe('heriterTjmExercice (Q1)', () => {
  const avec = (roles: Parameters<typeof monde>[0] = ['architecte']) => {
    const m = monde(roles)
    return { m, deps: { ...m.deps, extensions: ['architecture', 'budget'] as const, portefeuilles: PTF } }
  }
  const lire = async (m: ReturnType<typeof monde>) => {
    const r = await m.depot.lire(EXE)
    return r.ok && r.valeur.type === 'exercice' ? r.valeur : null
  }

  it('retire la photo d\'un exercice ouvert : il hérite du Paramétrage', async () => {
    const { m, deps } = avec()
    await m.poser(objets.exercice({ tjmFige: PHOTO }))
    const r = await heriterTjmExercice(deps)({ id: EXE })
    expect(r.ok && r.valeur.tjmFige).toBeNull()
    expect((await lire(m))?.tjmFige).toBeNull()
    expect((await m.depot.versions(EXE)).at(-1)?.note).toMatchObject({ action: 'heriterTjmExercice' })
  })

  it('un exercice clos garde sa photo : etat_incompatible', async () => {
    const { m, deps } = avec()
    await m.poser(objets.exercice({ statut: 'clos', tjmFige: { ...PHOTO, raison: 'cloture' } }))
    expect(await heriterTjmExercice(deps)({ id: EXE })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible', id: EXE, statut: 'clos' } })
    expect((await lire(m))?.tjmFige?.raison).toBe('cloture')
  })

  it('empreinte périmée : conflit_modification ; entrée invalide : validation ; exercice inconnu : objet_introuvable', async () => {
    const { m, deps } = avec()
    await m.poser(objets.exercice({ tjmFige: PHOTO }))
    expect(await heriterTjmExercice(deps)({ id: EXE, empreinte: 'perimee' })).toMatchObject({ ok: false, erreur: { code: 'conflit_modification' } })
    expect(await heriterTjmExercice(deps)({ id: EXE, tjInterne: 700 } as never)).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await heriterTjmExercice(deps)({ id: 'EXE-2099' as ExerciceId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect((await lire(m))?.tjmFige).not.toBeNull()
  })

  it('réservé à l\'architecte seul (décideur refusé) ; extension Budget requise', async () => {
    for (const role of ['lecteur', 'decideur', 'porteur'] as const) {
      const { m, deps } = avec([role])
      await m.poser(objets.exercice({ tjmFige: PHOTO }))
      expect(await heriterTjmExercice(deps)({ id: EXE })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'heriterTjmExercice' } })
    }
    const sans = monde(['architecte'])
    await sans.poser(objets.exercice({ tjmFige: PHOTO }))
    expect(await heriterTjmExercice({ ...sans.deps, portefeuilles: PTF })({ id: EXE })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
  })
})
