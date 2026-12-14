import { enRequete } from './requete-commande.ts'
import { DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, type Utilisateur } from '@cadre/application'
import { classeurVersXlsx, FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import { LotImport } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] },
  porteur: { id: 'p.martin', roles: ['porteur'] },
  decideur: { id: 'd.dsi', roles: ['decideur'] },
  lecteur: { id: 'l.petit', roles: ['lecteur'] },
}
const auth = (j: keyof typeof UTILISATEURS) => ({ authorization: `Bearer ${j}` })

let serveur: FastifyInstance
let depot: DepotObjetsMemoire

beforeEach(async () => {
  const horloge = new HorlogeFixe()
  depot = new DepotObjetsMemoire(horloge)
  serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot, index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(),
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(), tailleMaxImport: 50_000,
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
    },
  })
})

const REGLES = ['id', 'titre', 'famille', 'niveau', 'force', 'verification', 'critere']
const xlsx = (...donnees: Array<ReadonlyArray<string | number | null>>) =>
  Buffer.from(classeurVersXlsx({ feuilles: [{ nom: 'regles', lignes: [REGLES, REGLES.map(() => 'libellé'), ...donnees] }] })).toString('base64')
const deposer = (contenuBase64: string, nom = 'regles.xlsx', qui: keyof typeof UTILISATEURS = 'arch') =>
  serveur.inject({ method: 'POST', url: '/commandes/importerDocuments', headers: auth(qui), payload: { nom, contenuBase64 } })
const post = (usecase: string, corps: unknown, qui: keyof typeof UTILISATEURS = 'arch') =>
  serveur.inject({ ...enRequete(usecase, corps as object), headers: auth(qui) })

describe('GET /gabarits/:gabarit', () => {
  it('télécharge un classeur xlsx en pièce jointe, lisible par le lecteur', async () => {
    const r = await serveur.inject({ method: 'GET', url: '/gabarits/gaps-enjeux?langue=fr', headers: auth('arch') })
    expect(r.statusCode).toBe(200)
    expect(r.headers['content-disposition']).toBe('attachment; filename="gabarit-gaps-enjeux-fr.xlsx"')
    expect(r.headers['content-type']).toContain('spreadsheetml.sheet')
    const lu = new LecteurXlsx().lire(new Uint8Array(r.rawPayload))
    expect(lu.ok && lu.valeur.feuilles.map((f) => f.nom)).toEqual(['Aide', 'enjeux', 'gaps'])
  })

  it('refuse un gabarit ou une langue inconnus (400) et tout rôle autre qu\'architecte (403)', async () => {
    expect((await serveur.inject({ method: 'GET', url: '/gabarits/inconnu', headers: auth('arch') })).statusCode).toBe(400)
    expect((await serveur.inject({ method: 'GET', url: '/gabarits/regles?langue=de', headers: auth('arch') })).statusCode).toBe(400)
    for (const qui of ['porteur', 'decideur', 'lecteur'] as const) {
      expect((await serveur.inject({ method: 'GET', url: '/gabarits/regles', headers: auth(qui) })).statusCode, qui).toBe(403)
    }
    expect((await serveur.inject({ method: 'GET', url: '/gabarits/regles' })).statusCode).toBe(401)
  })
})

describe('parcours d\'import : dépôt, revue, validation', () => {
  it('dépose sans rien écrire, signale les erreurs, puis intègre les seuls objets validés', async () => {
    const depose = await deposer(xlsx(
      ['REG-DON-01', 'Chiffrement', 'donnees', 'principe', 'obligatoire', 'code', 'Chiffré au repos'],
      ['REG-DON-02', 'Erreur', 'inconnue', 'principe', 'obligatoire', 'code', 'x'],
    ))
    expect(depose.statusCode).toBe(200)
    const lot = LotImport.parse(depose.json())
    expect(lot.objets.map((o) => [o.cle, o.erreurs.length])).toEqual([['regles:3', 0], ['regles:4', 1]])
    expect(await depot.lister('regle')).toHaveLength(0)

    const liste = await serveur.inject({ method: 'GET', url: '/import/lots', headers: auth('arch') })
    expect(liste.json()).toMatchObject([{ id: lot.id, total: 2, aRevoir: 2, avecErreurs: 1 }])
    expect((await serveur.inject({ method: 'GET', url: `/import/lots/${lot.id}`, headers: auth('arch') })).json()).toMatchObject({ id: lot.id })

    expect((await post('validerObjetImporte', { lot: lot.id, cle: 'regles:4' })).statusCode).toBe(400)
    const ok = await post('validerObjetsImportes', { lot: lot.id, cles: ['regles:3', 'regles:4'] })
    expect(ok.json()).toMatchObject({ integres: ['regles:3'], refuses: [{ cle: 'regles:4', erreur: { code: 'validation', chemin: 'famille' } }] })
    expect((await depot.lister('regle')).map((o) => o.id)).toEqual(['REG-DON-01'])

    const corrige = await post('corrigerObjetImporte', { lot: lot.id, cle: 'regles:4', corrections: { famille: 'donnees' } })
    expect(corrige.json()).toMatchObject({ erreurs: [] })
    expect((await post('validerObjetImporte', { lot: lot.id, cle: 'regles:4' })).json()).toMatchObject({ statut: 'valide' })
    expect(await depot.lister('regle')).toHaveLength(2)
  })

  it('rejette, fusionne et traduit les erreurs : 404 lot inconnu, 409 déjà traité, 400 entrée invalide', async () => {
    const lot = LotImport.parse((await deposer(xlsx(['REG-DON-01', 'A', 'donnees', 'principe', 'obligatoire', 'code', 'c']))).json())
    expect((await post('rejeterObjetImporte', { lot: lot.id, cle: 'regles:3' })).json()).toMatchObject({ statut: 'rejete' })
    expect((await post('rejeterObjetImporte', { lot: lot.id, cle: 'regles:3' })).statusCode).toBe(409)
    expect((await post('validerObjetImporte', { lot: 'IMP-2026-099', cle: 'regles:3' })).statusCode).toBe(404)
    expect((await post('validerObjetImporte', { lot: lot.id, cle: 'regles:3', extra: 1 })).statusCode).toBe(400)
    expect((await post('fusionnerObjetImporte', { lot: lot.id, cle: 'regles:3', avec: 'REG-DON-09' })).statusCode).toBe(409)
    expect((await serveur.inject({ method: 'GET', url: '/import/lots/IMP-2026-099', headers: auth('arch') })).statusCode).toBe(404)
  })

  it('refuse les fichiers dangereux ou invalides sans rien préparer : format, formule, taille', async () => {
    const formule = Buffer.from(classeurVersXlsx({ feuilles: [{ nom: 'regles', lignes: [REGLES] }] })).toString('base64')
    expect((await deposer(Buffer.from('a;b').toString('base64'))).json()).toEqual({ erreur: { code: 'import_refuse', raison: 'format' } })
    expect((await deposer(formule, 'x.xlsm')).statusCode).toBe(422)
    expect((await deposer(Buffer.alloc(60_000).toString('base64'))).statusCode).toBe(413)
    expect((await serveur.inject({ method: 'GET', url: '/import/lots', headers: auth('arch') })).json()).toEqual([])
  })

  it('réserve tout l\'import à l\'architecte', async () => {
    const lot = LotImport.parse((await deposer(xlsx(['REG-DON-01', 'A', 'donnees', 'principe', 'obligatoire', 'code', 'c']))).json())
    for (const qui of ['porteur', 'decideur', 'lecteur'] as const) {
      expect((await deposer(xlsx(), 'x.xlsx', qui)).statusCode, qui).toBe(403)
      expect((await serveur.inject({ method: 'GET', url: '/import/lots', headers: auth(qui) })).statusCode, qui).toBe(403)
      expect((await serveur.inject({ method: 'GET', url: `/import/lots/${lot.id}`, headers: auth(qui) })).statusCode, qui).toBe(403)
      for (const c of ['validerObjetImporte', 'rejeterObjetImporte']) expect((await post(c, { lot: lot.id, cle: 'regles:3' }, qui)).statusCode, `${c} ${qui}`).toBe(403)
    }
    expect(await depot.lister('regle')).toHaveLength(0)
  })
})

describe('ecrireGabarits : gabarits rangés par langue', () => {
  it('écrit un fichier par gabarit sous <langue>/, relisible', async () => {
    const { mkdtemp, readFile, rm } = await import('node:fs/promises')
    const { tmpdir } = await import('node:os')
    const { join } = await import('node:path')
    const { ecrireGabarits } = await import('../src/gabarits.ts')
    const dossier = await mkdtemp(join(tmpdir(), 'cadre-gab-'))
    try {
      const chemins = await ecrireGabarits(new FabriqueGabaritsXlsx(), dossier)
      expect(chemins.map((c) => c.slice(dossier.length + 1)).sort()).toEqual(['fr/applications.xlsx', 'fr/collecte.xlsx', 'fr/gaps-enjeux.xlsx', 'fr/initiatives.xlsx', 'fr/regles.xlsx'])
      expect(new LecteurXlsx().lire(new Uint8Array(await readFile(chemins[0] as string))).ok).toBe(true)
    } finally {
      await rm(dossier, { recursive: true, force: true })
    }
  })
})

describe('import des portefeuilles, origines et lots (L4-E01-F04)', () => {
  const INI = ['id', 'titre', 'categorie', 'portefeuille', 'origine', 'dateSouhaitee']
  const LOTS = ['initiative', 'titre', 'statut', 'livrables', 'dependDe', 'applications']
  const classeur = (...lignesLots: Array<ReadonlyArray<string | null>>) =>
    Buffer.from(classeurVersXlsx({
      feuilles: [
        { nom: 'initiatives', lignes: [INI, INI.map(() => 'libellé'), ['INI-010', 'Portail', 'evolution', 'digital', 'metier', '2027-T3'], ['INI-011', 'Autre', 'evolution', 'data', 'metier', null]] },
        { nom: 'lots', lignes: [LOTS, LOTS.map(() => 'libellé'), ...lignesLots] },
      ],
    })).toString('base64')

  it('dépose le classeur, valide initiatives et lots, et attribue les ID de lots', async () => {
    const r = await deposer(classeur(['INI-010', 'Souscription', null, 'Parcours', null, null], ['INI-010', 'Suivi', 'planifie', null, null, null]), 'projets.xlsx')
    expect(r.statusCode).toBe(200)
    const lot = LotImport.parse(r.json())
    expect(lot.objets.map((o) => [o.cle, o.type, o.erreurs])).toEqual([
      ['initiatives:3', 'initiative', []],
      ['initiatives:4', 'initiative', []],
      ['lots:3', 'lot', []],
      ['lots:4', 'lot', []],
    ])
    const v = await post('validerObjetsImportes', { lot: lot.id, cles: lot.objets.map((o) => o.cle) })
    expect(v.statusCode).toBe(200)
    expect(v.json()).toMatchObject({ refuses: [] })
    const fiche = await serveur.inject({ method: 'GET', url: '/objets/INI-010', headers: auth('arch') })
    expect(fiche.json().objet.lots.map((l: { id: string }) => l.id)).toEqual(['INI-010-L1', 'INI-010-L2'])
    const lots = await serveur.inject({ method: 'GET', url: '/lots', headers: auth('arch') })
    expect(lots.json()).toHaveLength(2)
  })

  it('un porteur ne dépose pas : réservé à l\'architecte (403)', async () => {
    expect((await deposer(classeur(), 'projets.xlsx', 'porteur')).statusCode).toBe(403)
  })
})
