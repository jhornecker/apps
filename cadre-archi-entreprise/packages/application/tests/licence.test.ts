import type { Initiative, Role } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { ajouterCommentaire, DepotObjetsMemoire, HorlogeFixe, IdentiteMemoire, IndexMemoire, JournalAccesMemoire, lireLicence, type DepotObjets } from '../src/index.ts'
import { monde, objets } from './outils.ts'

/**
 * Monde daté : le dépôt partage l'horloge, donc chaque écriture est historisée au jour courant de l'horloge.
 * Le 1er décembre 2026 est « aujourd'hui » à la fin de chaque scénario.
 */
const monter = (roles: readonly Role[] = ['architecte'], extensions: readonly ('architecture' | 'capacite')[] = ['architecture']) => {
  const horloge = new HorlogeFixe('2026-06-01T09:00:00.000Z')
  const depot = new DepotObjetsMemoire(horloge)
  const journal = new JournalAccesMemoire()
  const allerAu = (jour: string): void => horloge.avancer((Date.parse(`${jour}T09:00:00.000Z`) - Date.parse(horloge.maintenant())) / 1000)
  const deps = { depot, index: new IndexMemoire(), horloge, identite: IdentiteMemoire.avecRoles('ana.b', ...roles), journal, extensions }
  return { horloge, depot, journal, deps, allerAu }
}
const lire = async (m: ReturnType<typeof monter>, paliers?: readonly number[]) => {
  m.allerAu('2026-12-01')
  const r = await lireLicence({ ...m.deps, ...(paliers === undefined ? {} : { paliersLicence: paliers }) })()
  if (!r.ok) throw new Error('lecture attendue')
  return r.valeur
}
const ecrire = (depot: DepotObjets, o: Initiative, auteur: string) => depot.ecrire(o, auteur)

describe('lireLicence (L6-E01-F01, RG-TRV-01)', () => {
  it('compte le créateur d\'un objet et l\'auteur d\'une modification, une seule fois chacun', async () => {
    const m = monter()
    m.allerAu('2026-11-20')
    await ecrire(m.depot, objets.initiative({ creePar: 'c.roux', creeLe: '2026-11-20' }) as Initiative, 'c.roux')
    m.allerAu('2026-11-25')
    await ecrire(m.depot, objets.initiative({ creePar: 'c.roux', creeLe: '2026-11-20', titre: 'Autre titre' }) as Initiative, 'p.martin')
    m.allerAu('2026-11-26')
    await ecrire(m.depot, objets.initiative({ creePar: 'c.roux', creeLe: '2026-11-20', titre: 'Encore' }) as Initiative, 'p.martin')
    const v = await lire(m)
    expect(v.courant).toBe(2)
    expect(v.objetsExamines).toBe(1)
    expect(v.palier).toMatchObject({ rang: 1, plafond: 25 })
  })

  it('un commentaire ne fait pas d\'un lecteur un contributeur ; une modification de champ si', async () => {
    const m = monde(['porteur'], 'p.martin')
    const admin = { ...m.deps, identite: IdentiteMemoire.avecRoles('admin.sys', 'architecte') }
    await m.poser(objets.initiative({ creePar: 'c.roux', creeLe: '2026-11-20' }))
    m.horloge.avancer(60)
    expect((await ajouterCommentaire(m.deps)({ id: 'INI-001' as never, texte: 'Avis' })).ok).toBe(true)
    const apresCommentaire = await lireLicence(admin)()
    expect(apresCommentaire.ok && apresCommentaire.valeur.courant).toBe(1)
    const lu = await m.depot.lire('INI-001' as never)
    if (!lu.ok) throw new Error('objet attendu')
    m.horloge.avancer(60)
    await m.depot.ecrire({ ...lu.valeur, titre: 'Retitré' }, 'p.martin')
    const apresModification = await lireLicence(admin)()
    expect(apresModification.ok && apresModification.valeur.courant).toBe(2)
  })

  it('exclut les écritures de plus de 90 jours : le premier jour de la fenêtre est le 3 septembre', async () => {
    const m = monter()
    await ecrire(m.depot, objets.initiative({ creePar: 'x', creeLe: '2026-06-01' }) as Initiative, 'x')
    m.allerAu('2026-09-02')
    await ecrire(m.depot, objets.initiative({ creePar: 'x', creeLe: '2026-06-01', titre: 'veille' }) as Initiative, 'trop.vieux')
    m.allerAu('2026-09-03')
    await ecrire(m.depot, objets.initiative({ creePar: 'x', creeLe: '2026-06-01', titre: 'limite' }) as Initiative, 'limite')
    const v = await lire(m)
    expect(v.depuis).toBe('2026-09-03')
    expect(v.courant).toBe(1)
  })

  it('ignore l\'auteur technique de la migration et les modifications hors application', async () => {
    const m = monter()
    m.allerAu('2026-11-20')
    await ecrire(m.depot, objets.initiative({ creePar: 'migration', creeLe: '2026-11-20' }) as Initiative, 'migration')
    m.allerAu('2026-11-21')
    await ecrire(m.depot, objets.initiative({ creePar: 'migration', creeLe: '2026-11-20', titre: 'Migré' }) as Initiative, 'migration')
    expect((await lire(m)).courant).toBe(0)
  })

  it('compose l\'historique mensuel (douze mois, mois en cours au jour courant)', async () => {
    const m = monter()
    m.allerAu('2026-10-10')
    await ecrire(m.depot, objets.initiative({ creePar: 'c.roux', creeLe: '2026-10-10' }) as Initiative, 'c.roux')
    m.allerAu('2026-11-15')
    await ecrire(m.depot, objets.initiative({ creePar: 'c.roux', creeLe: '2026-10-10', titre: 'bis' }) as Initiative, 'p.martin')
    const v = await lire(m)
    expect(v.historique).toHaveLength(12)
    const parMois = Object.fromEntries(v.historique.map((h) => [h.mois, h.nombre]))
    expect(parMois).toMatchObject({ '2026-09': 0, '2026-10': 1, '2026-11': 2, '2026-12': 2 })
    expect(v.historique.at(-1)).toMatchObject({ mois: '2026-12', jour: '2026-12-01', encours: true })
  })

  it('lève une alerte sans rien bloquer quand le palier est proche ou dépassé', async () => {
    const m = monter()
    m.allerAu('2026-11-20')
    await ecrire(m.depot, objets.initiative({ creePar: 'a', creeLe: '2026-11-20' }) as Initiative, 'a')
    m.allerAu('2026-11-21')
    await ecrire(m.depot, objets.initiative({ creePar: 'a', creeLe: '2026-11-20', titre: 'b' }) as Initiative, 'b')
    m.allerAu('2026-11-22')
    await ecrire(m.depot, objets.initiative({ creePar: 'a', creeLe: '2026-11-20', titre: 'c' }) as Initiative, 'c')
    expect((await lire(m, [3, 10])).alertes).toEqual([{ code: 'palier_proche', gravite: 'avertissement', valeur: 3, seuil: 3 }])
    const hors = await lire(m, [2])
    expect(hors.palier).toMatchObject({ horsPaliers: true, plafond: null })
    expect(hors.alertes.map((a) => a.code)).toEqual(['hors_paliers'])
  })

  it('ne rend aucun identifiant de personne', async () => {
    const m = monter()
    m.allerAu('2026-11-20')
    await ecrire(m.depot, objets.initiative({ creePar: 'jean.dupont', creeLe: '2026-11-20' }) as Initiative, 'jean.dupont')
    const v = await lire(m)
    expect(JSON.stringify(v)).not.toContain('dupont')
  })

  it('extension Architecture inactive : l\'activité sur un ADR n\'est pas comptée (aucune trace)', async () => {
    const m = monter(['architecte'], [])
    m.allerAu('2026-11-20')
    await m.depot.ecrire(objets.adr({ creePar: 'r.adr', creeLe: '2026-11-20' }), 'r.adr')
    const sans = await lire(m)
    expect(sans.courant).toBe(0)
    expect(sans.objetsExamines).toBe(0)
    const actif = monter(['architecte'], ['architecture'])
    actif.allerAu('2026-11-20')
    await actif.depot.ecrire(objets.adr({ creePar: 'r.adr', creeLe: '2026-11-20' }), 'r.adr')
    expect((await lire(actif)).courant).toBe(1)
  })

  it('un objet dont une version est illisible : compté, alerte d\'information', async () => {
    const m = monter()
    m.allerAu('2026-11-20')
    await ecrire(m.depot, objets.initiative({ creePar: 'c.roux', creeLe: '2026-11-20' }) as Initiative, 'c.roux')
    m.allerAu('2026-11-21')
    await ecrire(m.depot, objets.initiative({ creePar: 'c.roux', creeLe: '2026-11-20', titre: 'x' }) as Initiative, 'p.martin')
    const casse: DepotObjets = {
      lire: (id) => m.depot.lire(id), lister: (t) => m.depot.lister(t), ecrire: (o, a) => m.depot.ecrire(o, a), supprimer: (id, a) => m.depot.supprimer(id, a),
      enregistrerModificationExterne: () => m.depot.enregistrerModificationExterne(), versions: (id) => m.depot.versions(id),
      lireVersion: async (id) => ({ ok: false, erreur: { code: 'fichier_invalide', id, detail: 'x' } }),
    }
    m.allerAu('2026-12-01')
    const r = await lireLicence({ ...m.deps, depot: casse })()
    if (!r.ok) throw new Error('lecture attendue')
    expect(r.valeur.courant).toBe(2)
    expect(r.valeur).toMatchObject({ objetsIllisibles: 1, alertes: [{ code: 'donnees_partielles', gravite: 'information', valeur: 1 }] })
  })

  it('refuse les autres rôles et l\'anonyme, et journalise le refus', async () => {
    for (const role of ['decideur', 'porteur', 'lecteur'] as const) {
      const m = monter([role])
      expect(await lireLicence(m.deps)()).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'lireLicence' } })
      expect(m.journal.refus_).toHaveLength(1)
    }
    const anonyme = monter([])
    expect((await lireLicence({ ...anonyme.deps, identite: { utilisateur: () => undefined } })()).ok).toBe(false)
  })
})
