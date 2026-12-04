import { cp, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  decisionsEnAttente, envoyerAlertes, flash, HorlogeFixe, IdentiteMemoire, IndexMemoire, JournalAccesMemoire, JournalEnvoisMemoire, lireFiche, listerObjets,
  matriceGaps, NotificationMemoire, ParametrageNotificationsMemoire,
} from '@cadre/application'
import { Cliche, comparerBudget, erreursCoherence, estRestaurable, objetCible, REGLAGES_PAR_DEFAUT, TYPES_OBJET, type Decision, type Objet } from '@cadre/domaine'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DepotDocumentsFigesFichiers, DepotFichiers } from '../src/index.ts'

/** Le jeu de démonstration (`seeds/referentiel`) doit rester lisible par l'application : relu par l'adaptateur de fichiers réel. */
const SEEDS = fileURLToPath(new URL('../../../../seeds/referentiel', import.meta.url))

let racine = ''
let depot: DepotFichiers
let index: IndexMemoire
const objets: Objet[] = []
const horloge = new HorlogeFixe('2026-11-29T10:00:00.000Z')

beforeAll(async () => {
  // Copie : le dépôt de fichiers peut créer des dossiers (historique) ; on ne touche jamais au jeu versionné.
  racine = await mkdtemp(join(tmpdir(), 'cadre-seeds-'))
  await cp(SEEDS, racine, { recursive: true })
  depot = new DepotFichiers(racine, horloge)
  index = new IndexMemoire()
  for (const type of TYPES_OBJET) objets.push(...(await depot.lister(type)))
  await index.reconstruire(objets)
})
afterAll(async () => {
  await rm(racine, { recursive: true, force: true })
})

const deps = (...roles: ('architecte' | 'decideur' | 'porteur' | 'lecteur')[]) => ({
  depot, index, horloge, journal: new JournalAccesMemoire(), identite: IdentiteMemoire.avecRoles('a.durand', ...roles),
})

describe('jeu de données de démonstration', () => {
  it('une dizaine d\'objets de chaque type (dix-sept décisions, quatorze instances), tous lus sans anomalie', async () => {
    for (const type of TYPES_OBJET) {
      const { objets: lus, anomalies } = await depot.listerAvecAnomalies(type)
      expect(anomalies, type).toEqual([])
      expect(lus.length, type).toBe(type === 'exercice' ? 1 : type === 'scenario' ? 11 : type === 'capacite' ? 49 : type === 'decision' ? 17 : type === 'instance' ? 14 : 10)
    }
  })

  it('cohérent : liens vers des objets existants, règles de cohérence du domaine respectées', () => {
    const ids = new Set(objets.map((o) => o.id))
    const adrs = objets.filter((o): o is Decision => o.type === 'decision')
    for (const o of objets) {
      for (const l of o.liens) {
        const visee = objetCible(l)
        if (visee !== null) expect(ids.has(visee), `${o.id} → ${l.cible}`).toBe(true)
      }
      expect(erreursCoherence(o, { adrs }), o.id).toEqual([])
    }
  })

  it('snapshot officiel d\'ouverture d\'EXE-2027 : valide, officiel, non restaurable, cohérent avec les objets du jeu (UX-E04-F04)', async () => {
    const cliches = await new DepotDocumentsFigesFichiers(racine, 'cliches', Cliche).lister()
    expect(cliches.map((c) => c.id)).toEqual(['CLI-2026-01'])
    const c = cliches[0]
    expect(c).toMatchObject({ nature: 'ouverture_exercice', officiel: true, restaure: null, horodatage: '2026-12-04T09:00:00.000Z', date: '2026-12-04' })
    expect(c?.budget?.exercice).toBe('EXE-2027')
    expect(c !== undefined && estRestaurable(c)).toBe(false)
    const exercice = objets.find((o) => o.type === 'exercice')
    expect(exercice?.type === 'exercice' && c?.budget?.enveloppe === exercice.enveloppe).toBe(true)
    const initiatives = c?.budget?.initiatives ?? []
    expect(initiatives.length).toBeGreaterThan(0)
    for (const i of initiatives) expect(objets.some((o) => o.id === i.id), i.id).toBe(true)
    // Aucune dérive : la photo de l'ouverture est l'état du jeu lui-même.
    if (c?.budget !== null && c?.budget !== undefined) expect(comparerBudget(c.budget, c.budget).ecarts).toEqual([])
  })

  it('couvre les statuts utiles aux écrans (au moins deux statuts par type de cycle de vie principal)', () => {
    const statuts = (type: string) => new Set(objets.filter((o) => o.type === type).map((o) => o.statut))
    expect(statuts('initiative').size).toBeGreaterThanOrEqual(6)
    expect(statuts('decision').size).toBeGreaterThanOrEqual(4)
    expect(statuts('nc')).toEqual(new Set(['ouverte', 'acceptee', 'en_remediation', 'levee']))
    expect(statuts('instance')).toEqual(new Set(['close', 'ordre_du_jour_valide', 'planifiee']))
    expect(statuts('gap').size).toBeGreaterThanOrEqual(3)
  })

  it('les requêtes de l\'application fonctionnent sur ces données', async () => {
    const tout = deps('architecte')
    const liste = await listerObjets(tout)({ type: 'initiative' })
    expect(liste.ok && liste.valeur.length).toBe(10)
    const fiche = await lireFiche(tout)({ id: 'INI-002' as never })
    expect(fiche.ok && fiche.valeur.sortants.length).toBeGreaterThan(3)
    expect((await flash(tout)()).ok).toBe(true)
    const matrice = await matriceGaps(tout)()
    expect(matrice.ok).toBe(true)
    const attente = await decisionsEnAttente(tout)({ groupe: 'instance' })
    const adrsEnAttente = attente.ok ? attente.valeur.flatMap((g) => g.adrs.map((a) => a.adr as string)) : []
    expect(adrsEnAttente.sort()).toEqual(['ADR-002', 'ADR-006', 'DEC-012'])
  })

  it('le jeu déclenche de vraies alertes (E11) à la date de référence : ADR attendu avant la revue du 3 décembre', async () => {
    const notification = new NotificationMemoire()
    const parametrage = new ParametrageNotificationsMemoire()
    await parametrage.ecrireReglages({
      ...REGLAGES_PAR_DEFAUT,
      domaineMail: 'distrinova.example',
      annuaire: [{ id: 'a.durand', email: 'a.durand@distrinova.example', roles: ['architecte'] }],
    })
    const r = await envoyerAlertes({
      ...deps('architecte'), notification, parametrage, envois: new JournalEnvoisMemoire(),
      courrier: { lienBase: 'https://cadre.exemple', langue: 'fr' },
    })()
    expect(r.ok && r.valeur.alertes).toBeGreaterThanOrEqual(2)
    const texte = notification.envoyes.map((m) => m.texte).join('\n')
    expect(texte).toContain('ADR-002')
    expect(texte).toContain('ADR-003')
    // Aucun contenu au-delà du titre et du lien.
    expect(texte).not.toContain('Deux options')
  })
})

