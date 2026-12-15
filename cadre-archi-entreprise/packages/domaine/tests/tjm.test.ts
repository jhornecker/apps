import { describe, expect, it } from 'vitest'
import {
  figerTjm, InstantaneTjm, JoursValorises, ParametragePortefeuilles, resoudreTjm, SurchargeTjm, Tjm, TJM_DES_NIVEAUX_PAR_DEFAUT, tjmDeLExercice, TjmDesNiveaux, TjmGlobal, tjmDesNiveaux, tjmInterne,
  valoriser, Valorisation,
} from '../src/index.ts'

// RG-TJM-01 à 07 (UX-E34, LLD tjm-parametrage). Données fictives.
const niveaux: TjmDesNiveaux = {
  global: { interne: 600, externe: 780 },
  portefeuilles: { socle: { interne: 650, externe: null }, finance: { interne: null, externe: 800 } },
  equipes: {
    offshore_parcours: { interne: null, externe: 520, portefeuille: 'parcours' },
    equipe_socle: { interne: 640, externe: 660, portefeuille: 'socle' },
    equipe_transverse: { interne: 500, externe: null, portefeuille: null },
    equipe_finance: { interne: null, externe: null, portefeuille: 'finance' },
  },
}

describe('RG-TJM-01 : équipe > portefeuille > global, par nature', () => {
  it('l’équipe l’emporte sur le portefeuille et sur le global', () => {
    expect(resoudreTjm(niveaux, { portefeuille: 'socle', equipe: 'equipe_socle' }, 'interne')).toEqual({ valeur: 640, origine: 'equipe' })
    expect(resoudreTjm(niveaux, { portefeuille: 'socle', equipe: 'equipe_socle' }, 'externe')).toEqual({ valeur: 660, origine: 'equipe' })
  })

  it('sans valeur d’équipe, le portefeuille ; sinon le global', () => {
    expect(resoudreTjm(niveaux, { portefeuille: 'socle', equipe: null }, 'interne')).toEqual({ valeur: 650, origine: 'portefeuille' })
    expect(resoudreTjm(niveaux, { portefeuille: 'socle', equipe: null }, 'externe')).toEqual({ valeur: 780, origine: 'global' })
    expect(resoudreTjm(niveaux, { portefeuille: 'finance' }, 'externe')).toEqual({ valeur: 800, origine: 'portefeuille' })
    expect(resoudreTjm(niveaux, { portefeuille: 'finance' }, 'interne')).toEqual({ valeur: 600, origine: 'global' })
  })

  it('chaque nature se résout à part : l’interne d’une équipe ne dit rien de son externe', () => {
    expect(resoudreTjm(niveaux, { equipe: 'offshore_parcours' }, 'interne')).toEqual({ valeur: 600, origine: 'global' })
    expect(resoudreTjm(niveaux, { equipe: 'offshore_parcours' }, 'externe')).toEqual({ valeur: 520, origine: 'equipe' })
  })

  it('une cible vide ou sans portefeuille ni équipe : le global', () => {
    expect(resoudreTjm(niveaux, {}, 'interne')).toEqual({ valeur: 600, origine: 'global' })
    expect(resoudreTjm(niveaux, { portefeuille: null, equipe: null }, 'externe')).toEqual({ valeur: 780, origine: 'global' })
  })
})

describe('RG-TJM-02 : portefeuille de référence', () => {
  it('celui de la cible (l’initiative) avant celui de l’équipe', () => {
    // L'équipe de `socle` travaille sur une initiative de `finance` : sans TJ propre, elle hérite de `finance` (Q2).
    expect(resoudreTjm(niveaux, { portefeuille: 'finance', equipe: 'equipe_finance' }, 'externe')).toEqual({ valeur: 800, origine: 'portefeuille' })
    expect(resoudreTjm(niveaux, { portefeuille: 'finance', equipe: 'offshore_parcours' }, 'externe')).toEqual({ valeur: 520, origine: 'equipe' })
    expect(resoudreTjm(niveaux, { portefeuille: 'finance', equipe: 'offshore_parcours' }, 'interne')).toEqual({ valeur: 600, origine: 'global' })
  })

  it('seule, l’équipe hérite du portefeuille de son rattachement', () => {
    expect(resoudreTjm(niveaux, { portefeuille: null, equipe: 'equipe_finance' }, 'externe')).toEqual({ valeur: 800, origine: 'portefeuille' })
    expect(resoudreTjm(niveaux, { equipe: 'equipe_transverse' }, 'interne')).toEqual({ valeur: 500, origine: 'equipe' })
    expect(resoudreTjm(niveaux, { equipe: 'equipe_transverse' }, 'externe')).toEqual({ valeur: 780, origine: 'global' })
  })

  it('un code inconnu est ignoré : on hérite', () => {
    expect(resoudreTjm(niveaux, { portefeuille: 'inconnu', equipe: 'equipe_inconnue' }, 'interne')).toEqual({ valeur: 600, origine: 'global' })
    expect(resoudreTjm(niveaux, { portefeuille: 'inconnu', equipe: 'equipe_socle' }, 'interne')).toEqual({ valeur: 640, origine: 'equipe' })
  })
})

describe('RG-TJM-01 et 03 : externe non renseigné', () => {
  const sansExterne: TjmDesNiveaux = { global: { interne: 700, externe: null }, portefeuilles: { socle: { interne: 650, externe: null } }, equipes: {} }

  it('l’externe est nul seulement quand aucun niveau ne le porte', () => {
    expect(resoudreTjm(sansExterne, { portefeuille: 'socle' }, 'externe')).toBeNull()
    expect(resoudreTjm({ ...sansExterne, portefeuilles: { socle: { interne: null, externe: 500 } } }, { portefeuille: 'socle' }, 'externe')).toEqual({ valeur: 500, origine: 'portefeuille' })
  })

  it('l’interne est toujours résolu', () => {
    expect(tjmInterne(sansExterne, { portefeuille: 'socle' })).toEqual({ valeur: 650, origine: 'portefeuille' })
    expect(tjmInterne(sansExterne, { portefeuille: 'autre' })).toEqual({ valeur: 700, origine: 'global' })
    expect(tjmInterne(TJM_DES_NIVEAUX_PAR_DEFAUT, {})).toEqual({ valeur: 700, origine: 'global' })
  })
})

describe('RG-TJM-04 et 05 : photo figée', () => {
  const courants: TjmDesNiveaux = { global: { interne: 720, externe: 800 }, portefeuilles: {}, equipes: {} }

  it('la photo de l’exercice l’emporte sur le Paramétrage courant', () => {
    const photo = figerTjm(niveaux, '2027-12-31T10:00:00.000Z', 'cloture')
    expect(tjmDeLExercice({ tjmFige: photo }, courants)).toEqual(niveaux)
    expect(tjmDeLExercice({ tjmFige: null }, courants)).toBe(courants)
  })

  it('figer pose la date et la raison, sans toucher aux niveaux', () => {
    const photo = figerTjm(niveaux, '2027-12-31T10:00:00.000Z', 'conversion')
    expect(photo).toEqual({ ...niveaux, le: '2027-12-31T10:00:00.000Z', raison: 'conversion' })
    expect(InstantaneTjm.safeParse(photo).success).toBe(true)
    expect(InstantaneTjm.safeParse({ ...photo, raison: 'autre' }).success).toBe(false)
  })
})

describe('RG-TJM-06 : valoriser', () => {
  it('120 jours × 680 € = 81 600 €', () => {
    expect(valoriser(120, { valeur: 680, origine: 'equipe' })).toBe(81_600)
  })

  it('arrondi à l’euro entier', () => {
    expect(valoriser(0.5, { valeur: 681, origine: 'global' })).toBe(341)
    expect(valoriser(1.25, { valeur: 701, origine: 'global' })).toBe(876)
    expect(valoriser(0.01, { valeur: 99_999, origine: 'global' })).toBe(1000)
  })

  it('la valorisation se valide : unité EUR, montant entier', () => {
    const v = { jours: 120, nature: 'externe', unite: 'EUR', tjm: { valeur: 680, origine: 'equipe' }, portefeuille: null, equipe: 'offshore_parcours', montant: 81_600 }
    expect(Valorisation.safeParse(v).success).toBe(true)
    expect(Valorisation.safeParse({ ...v, unite: 'USD' }).success).toBe(false)
    expect(Valorisation.safeParse({ ...v, montant: 81_600.5 }).success).toBe(false)
  })
})

describe('bornes', () => {
  it('Tjm : entier de 1 à 99 999', () => {
    for (const ok of [1, 700, 99_999]) expect(Tjm.safeParse(ok).success).toBe(true)
    for (const ko of [0, -1, 100_000, 650.5, '700', null]) expect(Tjm.safeParse(ko).success).toBe(false)
  })

  it('Tjm : même borne que les sorties calculées (une seule source)', () => {
    expect(ParametragePortefeuilles.safeParse({ tjm: { interne: 100_000 } }).success).toBe(false)
  })

  it('JoursValorises : strictement positifs, 100 000 au plus, deux décimales au plus', () => {
    for (const ok of [0.01, 1, 12.5, 12.25, 100_000]) expect(JoursValorises.safeParse(ok).success).toBe(true)
    for (const ko of [0, -3, 100_000.01, 100_001, 1.234, 0.001]) expect(JoursValorises.safeParse(ko).success).toBe(false)
  })

  it('TjmGlobal : interne 700 par défaut, externe nul ; entrée stricte', () => {
    expect(TjmGlobal.parse({})).toEqual({ interne: 700, externe: null })
    expect(TjmGlobal.safeParse({ interne: 700, autre: 1 }).success).toBe(false)
    expect(TjmGlobal.safeParse({ externe: 0 }).success).toBe(false)
  })

  it('SurchargeTjm : nul = hérite, zéro refusé', () => {
    expect(SurchargeTjm.safeParse({ interne: null, externe: null }).success).toBe(true)
    expect(SurchargeTjm.safeParse({ interne: 0, externe: null }).success).toBe(false)
  })
})

describe('RG-TJM-07 : projection du Paramétrage', () => {
  it('le Paramétrage porte les TJM globaux (défaut 700 / non renseigné) et ceux de ses portefeuilles et équipes', () => {
    const vide = ParametragePortefeuilles.parse({})
    expect(vide.tjm).toEqual({ interne: 700, externe: null })
    const p = ParametragePortefeuilles.parse({
      tjm: { interne: 600, externe: 780 },
      portefeuilles: [{ code: 'socle', libelle: 'Socle', tjmInterne: 650 }, { code: 'finance', libelle: 'Finance' }],
      equipes: [
        { code: 'offshore_parcours', libelle: 'Offshore', portefeuille: 'socle', tjmExterne: 520 },
        { code: 'equipe_finance', libelle: 'Finance', portefeuille: 'finance' },
        { code: 'transverse_vide', libelle: 'Transverse' },
      ],
    })
    expect(p.portefeuilles.map((x) => [x.tjmInterne, x.tjmExterne])).toEqual([[650, null], [null, null]])
    expect(tjmDesNiveaux(p)).toEqual({
      global: { interne: 600, externe: 780 },
      // Seules les surcharges non nulles sont gardées ; une équipe rattachée à un portefeuille l'est aussi (elle en hérite).
      portefeuilles: { socle: { interne: 650, externe: null } },
      equipes: { offshore_parcours: { interne: null, externe: 520, portefeuille: 'socle' }, equipe_finance: { interne: null, externe: null, portefeuille: 'finance' } },
    })
    expect(TjmDesNiveaux.safeParse(tjmDesNiveaux(p)).success).toBe(true)
  })

  it('une équipe inactive garde sa valeur', () => {
    const p = ParametragePortefeuilles.parse({ equipes: [{ code: 'ancienne', libelle: 'Ancienne', portefeuille: null, active: false, tjmInterne: 480 }] })
    expect(tjmDesNiveaux(p).equipes['ancienne']).toEqual({ interne: 480, externe: null, portefeuille: null })
  })
})
