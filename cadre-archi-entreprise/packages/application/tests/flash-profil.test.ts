import { describe, expect, it } from 'vitest'
import { FlashProfil, type Role } from '@cadre/domaine'
import { lireFlashProfil, PERMISSIONS } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const lire = async (roles: readonly Role[], ...poses: Parameters<ReturnType<typeof monde>['poser']>) => {
  const m = monde(roles)
  await m.poser(...poses)
  return { m, r: await lireFlashProfil(m.deps)() }
}
const flash = (r: Awaited<ReturnType<typeof lire>>['r']) => {
  if (!r.ok) throw new Error(`refus inattendu : ${r.erreur.code}`)
  return r.valeur
}

describe('lireFlashProfil', () => {
  it('refuse une session sans rôle reconnu et journalise le refus', async () => {
    const { m, r } = await lire([])
    expect(r).toMatchObject({ ok: false, erreur: { code: 'non_autorise', usecase: 'flashProfil' } })
    expect(m.journal.refus_).toMatchObject([{ usecase: 'flashProfil', raison: 'role_insuffisant' }])
  })

  it('tout rôle reconnu peut lire (flashProfil : TOUS)', () => {
    expect([...PERMISSIONS.flashProfil].sort()).toEqual(['architecte', 'decideur', 'lecteur', 'porteur'])
  })

  it('le profil vient des rôles de la session, le plus élevé gagne', async () => {
    const attendu: [readonly Role[], string, boolean][] = [
      [['architecte'], 'architecte', false], [['decideur'], 'gouvernance_dsi', false], [['porteur'], 'manager_portfolio', false], [['lecteur'], 'lecteur_transverse', true],
      [['lecteur', 'porteur'], 'manager_portfolio', false], [['lecteur', 'decideur', 'architecte'], 'architecte', false],
    ]
    for (const [roles, profil, lectureSeule] of attendu) expect(flash((await lire(roles)).r), roles.join('+')).toMatchObject({ profil, lectureSeule })
  })

  it('au lot F1 : périmètre SI pour tous, dernière visite à J − 7, ce qui reste simulé est annoncé', async () => {
    const f = flash((await lire(['porteur'])).r)
    expect(f.perimetre).toEqual({ type: 'si', libelle: '' })
    expect(f.derniereVisite).toBe('2026-11-22')
    expect(f.simule).toEqual(['perimetre', 'derniere_visite'])
    expect(FlashProfil.safeParse(f).success).toBe(true)
  })

  it('compose depuis l’index : qualification des initiatives et des applications, NC ouvertes, OKR en retard', async () => {
    const strategique = objets.enjeu({ id: 'ENJ-01', niveau: 'strategique', titre: 'Fiabiliser le SI' })
    const operationnel = objets.enjeu({
      id: 'ENJ-02', niveau: 'operationnel', liens: [{ type: 'repond_a', cible: 'ENJ-01' }], creeLe: '2026-02-10',
      resultatsCles: [
        { id: 'KR-1', libelle: 'Précision du stock', mode: 'saisi', unite: 'pourcentage', depart: 0, actuel: 40, cible: 100, echeance: '2026-12-31' },
        { id: 'KR-2', libelle: 'Couverture', mode: 'saisi', unite: 'pourcentage', depart: 0, actuel: 90, cible: 100, echeance: '2026-12-31' },
      ],
    })
    const { r } = await lire(
      ['architecte'], strategique, operationnel,
      objets.initiative({ id: 'INI-001', statut: 'brouillon' }), objets.initiative({ id: 'INI-002', statut: 'en_qualification' }), objets.initiative({ id: 'INI-003', statut: 'abandonnee' }),
      objets.application({ id: 'APP-001' }),
      objets.application({ id: 'APP-002', criteres: { dette: { valeur: 'faible', provenance: 'saisi', par: 'a.durand', le: '2026-11-01' } } }),
      objets.nc({ id: 'NC-001', gravite: 'majeure' }),
    )
    const f = flash(r)
    expect(f.tuiles.find((t) => t.code === 'initiatives_a_qualifier')).toMatchObject({ valeur: 1, precision: { code: 'en_cours_de_qualification', n: 1 } })
    expect(f.tuiles.find((t) => t.code === 'applications_a_qualifier')).toMatchObject({ valeur: 1, precision: { n: 1 } })
    expect(f.blocs.find((b) => b.code === 'non_conformites')).toMatchObject({ lignes: [{ id: 'NC-001' }] })
    // Enjeu créé en 2026, échéance au 31 décembre : à fin novembre, 91 % attendus ; 40 % est en retard (rouge), 90 % ne l'est pas.
    expect(f.blocs.find((b) => b.code === 'okr_en_retard')).toMatchObject({ lignes: [{ id: 'ENJ-02', pastille: { n: 40, couleur: 'ecart' } }] })
  })

  it('à vide : rien ne plante, tout est à zéro', async () => {
    const f = flash((await lire(['lecteur'])).r)
    expect(f.tuiles.find((t) => t.code === 'couverture_gaps')).toMatchObject({ valeur: 0 })
    expect(f.blocs.every((b) => b.lignes.length === 0 || b.type === 'barres')).toBe(true)
  })
})
