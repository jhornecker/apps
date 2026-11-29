import { ROLES, type ErreurMetier, type ObjetId, type Result, type Role } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { gap } from '../src/contrats/index.ts'
import * as application from '../src/index.ts'
import {
  autoriser,
  comparerVersions,
  DepotObjetsMemoire,
  HorlogeFixe,
  IdentiteMemoire,
  IndexMemoire,
  JournalAccesMemoire,
  listerVersions,
  PERMISSIONS,
  reindexer,
  restaurerVersion,
  type Action,
  type Identite,
} from '../src/index.ts'

const ID = gap().id as ObjetId

/** Chaque use case exporté, appelé avec les dépendances de test : le contrôle d'accès est la première chose qu'il fait. */
const USECASES: Readonly<Record<string, (identite: Identite, journal: JournalAccesMemoire) => Promise<Result<unknown, unknown>>>> = {
  reindexer: async (identite, journal) => {
    const horloge = new HorlogeFixe()
    return reindexer({ depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), identite, journal })()
  },
  listerVersions: async (identite, journal) => {
    const depot = new DepotObjetsMemoire(new HorlogeFixe())
    await depot.ecrire(gap(), 'x')
    return listerVersions({ depot, identite, journal })({ id: ID })
  },
  comparerVersions: async (identite, journal) => {
    const depot = new DepotObjetsMemoire(new HorlogeFixe())
    await depot.ecrire(gap(), 'x')
    return comparerVersions({ depot, identite, journal })({ id: ID, refA: 'courante', refB: 'courante' })
  },
  restaurerVersion: async (identite, journal) => {
    const horloge = new HorlogeFixe()
    const depot = new DepotObjetsMemoire(horloge)
    await depot.ecrire(gap(), 'x')
    horloge.avancer()
    await depot.ecrire(gap('Autre'), 'x')
    const ref = (await depot.versions(ID))[0]?.ref ?? ''
    return restaurerVersion({ depot, index: new IndexMemoire(), horloge, identite, journal })({ id: ID, ref })
  },
}

/** Fonctions exportées qui ne sont pas des use cases. */
const AIDES = new Set(['autoriser', 'comparerObjets', 'differenceLignes', 'lireParametres', 'decrireErreurConfiguration'])

describe('contrôle d\'accès dans chaque use case', () => {
  it('garde : chaque use case exporté est déclaré dans la matrice et dans ce test', () => {
    const exportes = Object.entries(application)
      .filter(([nom, v]) => typeof v === 'function' && !/^class\s/.test(v.toString()) && !AIDES.has(nom))
      .map(([nom]) => nom)
    for (const nom of exportes) {
      expect(Object.keys(PERMISSIONS), `${nom} absent de PERMISSIONS`).toContain(nom)
      expect(Object.keys(USECASES), `${nom} sans test de refus`).toContain(nom)
    }
  })

  it('chaque action de la matrice a au moins un rôle reconnu', () => {
    for (const [action, roles] of Object.entries(PERMISSIONS)) {
      expect(roles.length, action).toBeGreaterThan(0)
      for (const r of roles) expect(ROLES, action).toContain(r)
    }
  })

  for (const [nom, lancer] of Object.entries(USECASES)) {
    const permis: readonly Role[] = PERMISSIONS[nom as Action]

    it(`${nom} : refuse et journalise un utilisateur non authentifié`, async () => {
      const journal = new JournalAccesMemoire()
      const r = await lancer(new IdentiteMemoire(), journal)
      expect(r).toEqual({ ok: false, erreur: { code: 'non_authentifie' } satisfies ErreurMetier })
      expect(journal.refus_).toHaveLength(1)
      expect(journal.refus_[0]).toMatchObject({ usecase: nom, raison: 'non_authentifie' })
      expect(journal.refus_[0]).not.toHaveProperty('utilisateur')
    })

    it(`${nom} : refuse un utilisateur sans aucun rôle`, async () => {
      const journal = new JournalAccesMemoire()
      const r = await lancer(IdentiteMemoire.avecRoles('sans.groupe'), journal)
      expect(r).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: nom } })
      expect(journal.refus_[0]).toEqual({ utilisateur: 'sans.groupe', usecase: nom, raison: 'role_insuffisant', ...(journal.refus_[0]?.objet === undefined ? {} : { objet: ID }) })
    })

    for (const role of ROLES) {
      if (permis.includes(role)) {
        it(`${nom} : accepte le rôle ${role}`, async () => {
          const journal = new JournalAccesMemoire()
          const r = await lancer(IdentiteMemoire.avecRoles('u', role), journal)
          expect(r.ok).toBe(true)
          expect(journal.refus_).toHaveLength(0)
        })
      } else {
        it(`${nom} : refuse le rôle ${role}`, async () => {
          const journal = new JournalAccesMemoire()
          const r = await lancer(IdentiteMemoire.avecRoles('u', role), journal)
          expect(r).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: nom } })
          expect(journal.refus_).toHaveLength(1)
        })
      }
    }
  }
})

describe('autoriser', () => {
  it('cumule les rôles d\'un utilisateur dans plusieurs groupes', () => {
    const r = autoriser({ identite: IdentiteMemoire.avecRoles('u', 'lecteur', 'decideur'), journal: new JournalAccesMemoire() }, 'deciderAdr')
    expect(r.ok).toBe(true)
  })

  it('un architecte ne décide pas un ADR (la décision appartient au décideur)', () => {
    const r = autoriser({ identite: IdentiteMemoire.avecRoles('u', 'architecte'), journal: new JournalAccesMemoire() }, 'deciderAdr')
    expect(r).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'deciderAdr' } })
  })

  it('le journal ne reçoit que l\'utilisateur, le use case, l\'objet et la raison', () => {
    const journal = new JournalAccesMemoire()
    autoriser({ identite: IdentiteMemoire.avecRoles('u', 'lecteur'), journal }, 'restaurerVersion', 'G-03')
    expect(journal.refus_).toEqual([{ utilisateur: 'u', usecase: 'restaurerVersion', objet: 'G-03', raison: 'role_insuffisant' }])
  })

  it('l\'auteur d\'une restauration est l\'utilisateur courant', async () => {
    const horloge = new HorlogeFixe()
    const depot = new DepotObjetsMemoire(horloge)
    await depot.ecrire(gap('Avant'), 'x')
    horloge.avancer()
    await depot.ecrire(gap('Après'), 'x')
    const ref = (await depot.versions(ID))[0]?.ref ?? ''
    const r = await restaurerVersion({
      depot, index: new IndexMemoire(), horloge, identite: IdentiteMemoire.avecRoles('z.martin', 'architecte'), journal: new JournalAccesMemoire(),
    })({ id: ID, ref })
    expect(r.ok && r.valeur.modifiePar).toBe('z.martin')
  })
})
