import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, type Utilisateur,
} from '@cadre/application'
import { Objet } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] },
  porteur: { id: 'p.martin', roles: ['porteur'] },
  lecteur: { id: 'l.petit', roles: ['lecteur'] },
}
const auth = (j: keyof typeof UTILISATEURS) => ({ authorization: `Bearer ${j}` })

let serveur: FastifyInstance
let depot: DepotObjetsMemoire
let journal: JournalAccesMemoire

beforeEach(async () => {
  const horloge = new HorlogeFixe()
  depot = new DepotObjetsMemoire(horloge)
  journal = new JournalAccesMemoire()
  serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: { depot, index: new IndexMemoire(), horloge, journal, documents: new StockageDocumentsMemoire(), tailleMaxDocument: 1024 },
  })
})

const post = (usecase: string, corps: unknown, qui: keyof typeof UTILISATEURS = 'arch') =>
  serveur.inject({ method: 'POST', url: `/commandes/${usecase}`, headers: auth(qui), payload: corps as object })

describe('routes des commandes initiatives', () => {
  it('crée une initiative : 200, objet conforme au schéma, auteur = utilisateur du jeton', async () => {
    const r = await post('creerInitiative', { titre: 'Portail', categorie: 'evolution' }, 'porteur')
    expect(r.statusCode).toBe(200)
    expect(Objet.safeParse(r.json()).success).toBe(true)
    expect(r.json()).toMatchObject({ id: 'INI-001', creePar: 'p.martin', statut: 'brouillon' })
  })

  it('refuse une entrée invalide en 400 sans toucher au dépôt (champ inconnu, type faux, auteur imposé)', async () => {
    for (const corps of [{ titre: 'x' }, { titre: 'x', categorie: 'inconnue' }, { titre: 'x', categorie: 'evolution', creePar: 'pirate' }, { titre: 'x', categorie: 'evolution', statut: 'decidee' }]) {
      const r = await post('creerInitiative', corps)
      expect(r.statusCode, JSON.stringify(corps)).toBe(400)
      expect(r.json().erreur.code).toBe('validation')
    }
    expect(await depot.lister('initiative')).toHaveLength(0)
  })

  it('refuse un rôle insuffisant en 403 et journalise', async () => {
    const r = await post('creerInitiative', { titre: 'x', categorie: 'evolution' }, 'lecteur')
    expect(r.statusCode).toBe(403)
    expect(r.json()).toEqual({ erreur: { code: 'non_autorise', usecase: 'creerInitiative' } })
    expect(journal.refus_).toHaveLength(1)
  })

  it('refuse sans jeton en 401', async () => {
    const r = await serveur.inject({ method: 'POST', url: '/commandes/creerInitiative', payload: { titre: 'x', categorie: 'evolution' } })
    expect(r.statusCode).toBe(401)
  })

  it('traduit les erreurs métier : 404 inconnu, 422 règle de cycle de vie, 409 état final', async () => {
    await post('creerInitiative', { titre: 'x', categorie: 'evolution' })
    expect((await post('changerEtapeInitiative', { id: 'INI-099', vers: 'en_qualification' })).statusCode).toBe(404)
    const saut = await post('changerEtapeInitiative', { id: 'INI-001', vers: 'decidee' })
    expect(saut.statusCode).toBe(422)
    expect(saut.json().erreur).toMatchObject({ code: 'transition_interdite' })
    await post('changerEtapeInitiative', { id: 'INI-001', vers: 'abandonnee' })
    expect((await post('renseignerValeur', { id: 'INI-001', valeur: { horizonMois: 3 } })).statusCode).toBe(409)
  })

  it('refuse de poser un lien autre que vise ou touche via lierInitiative', async () => {
    await post('creerInitiative', { titre: 'x', categorie: 'evolution' })
    const r = await post('lierInitiative', { id: 'INI-001', action: 'ajouter', lien: { type: 'sert', cible: 'ENJ-02' } })
    expect(r.statusCode).toBe(400)
  })

  it('ne laisse pas passer un ID qui pourrait sortir du référentiel', async () => {
    const r = await post('ajouterCommentaire', { id: '../../etc/passwd', texte: 'x' })
    expect(r.statusCode).toBe(400)
  })
})

describe('commentaires et pièces jointes', () => {
  beforeEach(async () => {
    await post('creerInitiative', { titre: 'x', categorie: 'evolution' }, 'porteur')
  })

  it('commente avec l\'identité du jeton', async () => {
    const r = await post('ajouterCommentaire', { id: 'INI-001', texte: 'À vérifier' }, 'porteur')
    expect(r.json()).toMatchObject({ auteur: 'p.martin', source: 'manuel', texte: 'À vérifier' })
    expect((await post('ajouterCommentaire', { id: 'INI-001', texte: 'x' }, 'lecteur')).statusCode).toBe(403)
  })

  it('joint un document, puis le télécharge en attachment avec nosniff', async () => {
    const contenu = Buffer.from('%PDF-1.4 test')
    const joint = await post('joindreDocument', { id: 'INI-001', nom: 'EDB "portail".pdf', contenuBase64: contenu.toString('base64') })
    expect(joint.statusCode).toBe(200)
    const { chemin } = joint.json()
    const r = await serveur.inject({ method: 'GET', url: `/objets/INI-001/documents?chemin=${encodeURIComponent(chemin)}`, headers: auth('lecteur') })
    expect(r.statusCode).toBe(200)
    expect(r.headers['content-disposition']).toBe('attachment; filename="EDB _portail_.pdf"')
    expect(r.headers['content-type']).toContain('application/pdf')
    expect(r.headers['x-content-type-options']).toBe('nosniff')
    expect(r.rawPayload.equals(contenu)).toBe(true)
  })

  it('refuse un type hors liste blanche (400) et un fichier trop gros (413)', async () => {
    const mauvais = await post('joindreDocument', { id: 'INI-001', nom: 'x.exe', contenuBase64: 'AAAA' })
    expect(mauvais.statusCode).toBe(400)
    expect(mauvais.json().erreur).toEqual({ code: 'piece_jointe_refusee', raison: 'type' })
    const gros = await post('joindreDocument', { id: 'INI-001', nom: 'x.pdf', contenuBase64: Buffer.alloc(2048).toString('base64') })
    expect(gros.statusCode).toBe(413)
  })

  it('refuse de télécharger un chemin qui n\'est pas une pièce de l\'objet', async () => {
    const r = await serveur.inject({ method: 'GET', url: '/objets/INI-001/documents?chemin=../../etc/passwd', headers: auth('arch') })
    expect(r.statusCode).toBe(404)
  })
})

describe('aucune logique métier dans les routes', () => {
  it('routes.ts n\'importe que application, domaine, zod et fastify', async () => {
    const { readFile } = await import('node:fs/promises')
    const source = await readFile(new URL('../src/routes.ts', import.meta.url), 'utf8')
    const imports = [...source.matchAll(/from '([^']+)'/g)].map((m) => m[1])
    for (const i of imports) expect(['@cadre/application', '@cadre/domaine', 'fastify', 'zod', './erreurs.ts'], String(i)).toContain(i)
  })
})
