import { describe, expect, it } from 'vitest'
import type { Application, ContenuSchema, ObjetId } from '@cadre/domaine'
import {
  AssistantFactice, joindreDocument, enregistrerSchemaApplication, enregistrerSchema, exporterSchemaApplication, lireAdequationTechnique, modifierGrapheApplication, proposerMiseEnPageSchemaApplication,
  reconstruireSchemaApplicationDepuisFichier,
} from '../src/index.ts'
import { monde, objets } from './outils.ts'

// UX-E22-F08 : schéma C1 / C2 propre à l'application (LLD docs/lld/editeur-graphe-c1c2.md § 2.10). Données fictives.

const GRAPHE = {
  elements: [
    { cle: 'gestionnaire', type: 'acteur', nom: 'Gestionnaire' },
    { cle: 'front', type: 'conteneur', nom: 'Front' },
    { cle: 'api', type: 'conteneur', nom: 'API' },
  ],
  echanges: [
    { cle: 'e1', de: 'gestionnaire', vers: 'front', mode: 'utilisation', libelle: 'Saisit les contrats' },
    { cle: 'e2', de: 'front', vers: 'api', mode: 'api_synchrone', libelle: 'Appelle' },
  ],
}
const boite = (cle: string, nom: string, type: string, x: number, application: string | null = null) => ({ cle, nom, type, description: '', application, technologies: '', x, y: 40 }) as ContenuSchema['elements'][number]
/** C2 modifié à la main : le flux « Appelle » est retiré, une base est ajoutée. */
const C2: ContenuSchema = {
  elements: [boite('gestionnaire', 'Gestionnaire', 'personne', 40), boite('front', 'Front', 'composant', 300), boite('api', 'API', 'composant', 560), boite('base', 'Base', 'base', 820)],
  relations: [{ de: 'gestionnaire', vers: 'front', libelle: 'Saisit les contrats', technologie: 'HTTPS', mode: 'utilisation' }, { de: 'api', vers: 'base', libelle: 'Lit', technologie: '', mode: null }],
}

const preparer = async (roles: Parameters<typeof monde>[0] = ['architecte']) => {
  const m = monde(roles)
  await m.poser(objets.application({ conformite: { graphe: GRAPHE } }), objets.application({ id: 'APP-002', titre: 'CRM' }), objets.initiative())
  return m
}
type Monde = Awaited<ReturnType<typeof preparer>>
const technique = async (m: Monde) => {
  const r = await lireAdequationTechnique(m.deps)({ id: 'APP-001' })
  if (!r.ok) throw new Error(JSON.stringify(r.erreur))
  return r.valeur
}
const app = async (m: Monde): Promise<Application> => {
  const r = await m.depot.lire('APP-001' as ObjetId)
  if (!r.ok || r.valeur.type !== 'application') throw new Error('introuvable')
  return r.valeur
}

describe('schéma propre à une application', () => {
  it('rien d\'enregistré : la fiche lit le calculé, sans schéma propre ; le geste suit le droit d\'architecte', async () => {
    const m = await preparer()
    const t = await technique(m)
    expect(t.graphe.propres).toEqual({ c1: null, c2: null })
    expect(t.graphe.schemas.c2).not.toBeNull()
    expect(t.gestes.schema).toEqual({ permis: true, raison: null })
    const lecteur = await preparer(['lecteur'])
    expect((await technique(lecteur)).gestes.schema.permis).toBe(false)
  })

  it('premier enregistrement : genèse « faits », révision 1, source jointe à l\'application ; la fiche le dessine aux positions enregistrées', async () => {
    const m = await preparer()
    const r = await enregistrerSchemaApplication(m.deps)({ id: 'APP-001', niveau: 'c2', revision: 0, contenu: C2 })
    expect(r).toMatchObject({ ok: true, valeur: { revision: 1, source: { origine: 'manuel', genese: { origine: 'faits' }, face: 'actuel' } } })
    expect((await app(m)).piecesJointes.map((p) => p.nom)).toEqual(['schema-c2-APP-001.source.md'])
    const propre = (await technique(m)).graphe.propres.c2
    expect(propre).toMatchObject({ revision: 1, derniereVersion: { origine: 'manuel', genese: { origine: 'faits' }, par: 'a.durand' }, fluxAbsents: [] })
    expect(propre?.disposition.noeuds.find((n) => n.cle === 'base')).toMatchObject({ x: 820, y: 40 })
    expect((await technique(m)).graphe.propres.c1).toBeNull()
  })

  it('contrôle de version : une révision dépassée est refusée (conflit_version) avec l\'auteur ; la bonne révision passe', async () => {
    const m = await preparer()
    await enregistrerSchemaApplication(m.deps)({ id: 'APP-001', niveau: 'c2', revision: 0, contenu: C2 })
    expect(await enregistrerSchemaApplication(m.deps)({ id: 'APP-001', niveau: 'c2', revision: 0, contenu: C2 })).toEqual({ ok: false, erreur: { code: 'conflit_version', revision: 1, par: 'a.durand' } })
    expect(await enregistrerSchemaApplication(m.deps)({ id: 'APP-001', niveau: 'c2', revision: 1, contenu: C2 })).toMatchObject({ ok: true, valeur: { revision: 2, source: { genese: { origine: 'faits' } } } })
    expect((await app(m)).piecesJointes).toHaveLength(1)
  })

  it('flux du référentiel : un flux retiré à la main n\'est pas redemandé ; un flux apparu ensuite est signalé, nommé, jamais ajouté sans enregistrement', async () => {
    const m = await preparer()
    await enregistrerSchemaApplication(m.deps)({ id: 'APP-001', niveau: 'c2', revision: 0, contenu: C2 })
    expect((await technique(m)).graphe.propres.c2?.fluxAbsents).toEqual([])
    const plus = { ...GRAPHE, echanges: [...GRAPHE.echanges, { cle: 'e3', de: 'api', vers: 'front', mode: 'evenement', libelle: 'Notifie' }] }
    expect((await modifierGrapheApplication(m.deps)({ id: 'APP-001', graphe: plus })).ok).toBe(true)
    const propre = (await technique(m)).graphe.propres.c2
    expect(propre?.fluxAbsents).toEqual([{ de: 'api', vers: 'front', deNom: 'API', versNom: 'Front', libelle: 'Notifie', technologie: '', mode: 'evenement' }])
    expect(propre?.source.relations).toHaveLength(2)
    // L'architecte enregistre sans l'ajouter : il est désormais connu, plus redemandé.
    await enregistrerSchemaApplication(m.deps)({ id: 'APP-001', niveau: 'c2', revision: 1, contenu: C2 })
    expect((await technique(m)).graphe.propres.c2?.fluxAbsents).toEqual([])
  })

  it('refus : contenu invalide (règles du niveau), application inconnue, niveau inconnu, application introuvable, rôle', async () => {
    const m = await preparer()
    const enr = enregistrerSchemaApplication(m.deps)
    expect(await enr({ id: 'APP-001', niveau: 'c2', revision: 0, contenu: { elements: [boite('u', 'U', 'personne', 40)], relations: [] } })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'contenu' } })
    expect(await enr({ id: 'APP-001', niveau: 'c2', revision: 0, contenu: { ...C2, elements: [...C2.elements, boite('crm', 'CRM', 'application', 1080, 'APP-404')] } })).toMatchObject({ ok: false, erreur: { detail: 'application_inconnue' } })
    expect(await enr({ id: 'APP-001', niveau: 'c9' as never, revision: 0, contenu: C2 })).toMatchObject({ ok: false, erreur: { detail: 'niveau_inconnu' } })
    expect(await enr({ id: 'APP-404', niveau: 'c2', revision: 0, contenu: C2 })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await enr({ id: 'INI-001', niveau: 'c2', revision: 0, contenu: C2 })).toMatchObject({ ok: false, erreur: { detail: 'id_invalide' } })
    expect(await enr({ id: 'APP-001', niveau: 'c2', revision: -1, contenu: C2 })).toMatchObject({ ok: false, erreur: { detail: 'revision_invalide' } })
    const lecteur = await preparer(['lecteur'])
    expect(await enregistrerSchemaApplication(lecteur.deps)({ id: 'APP-001', niveau: 'c2', revision: 0, contenu: C2 })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect((await app(m)).piecesJointes).toEqual([])
  })

  it('la cible d\'une initiative ne remplace jamais le schéma de l\'application', async () => {
    const m = await preparer()
    await enregistrerSchemaApplication(m.deps)({ id: 'APP-001', niveau: 'c2', revision: 0, contenu: C2 })
    const ini = { elements: [boite('web', 'Portail', 'application', 40, 'APP-001')], relations: [] }
    expect((await enregistrerSchema(m.deps)({ initiative: 'INI-001' as never, niveau: 'c2', face: 'actuel', revision: 0, contenu: ini })).ok).toBe(true)
    expect((await enregistrerSchema(m.deps)({ initiative: 'INI-001' as never, niveau: 'c2', face: 'cible', revision: 0, contenu: ini })).ok).toBe(true)
    expect((await technique(m)).graphe.propres.c2?.source.elements.map((e) => e.cle)).toEqual(['gestionnaire', 'front', 'api', 'base'])
  })

  it('« Exporter en slide » dessine le schéma enregistré s\'il existe, sinon le calculé', async () => {
    const m = await preparer()
    expect((await exporterSchemaApplication(m.deps)({ id: 'APP-001', niveau: 'c2' })).ok).toBe(true)
    expect(m.rendu.schemas.at(-1)?.disposition.noeuds.map((n) => n.cle)).toEqual(['gestionnaire', 'front', 'api'])
    await enregistrerSchemaApplication(m.deps)({ id: 'APP-001', niveau: 'c2', revision: 0, contenu: C2 })
    expect((await exporterSchemaApplication(m.deps)({ id: 'APP-001', niveau: 'c2' })).ok).toBe(true)
    expect(m.rendu.schemas.at(-1)?.disposition.noeuds.find((n) => n.cle === 'base')).toMatchObject({ x: expect.any(Number) })
    expect(m.rendu.schemas.at(-1)?.disposition.noeuds).toHaveLength(4)
  })

  it('mise en page et import : mêmes cœurs que l\'initiative, rien n\'est écrit ; sans assistant, mise en page classique et import refusé', async () => {
    const m = await preparer()
    const p = await proposerMiseEnPageSchemaApplication(m.deps)({ id: 'APP-001', niveau: 'c2', contenu: C2 })
    expect(p).toMatchObject({ ok: true, valeur: { degrade: true } })
    expect(p.ok && p.valeur.positions.map((x) => x.cle).toSorted()).toEqual(['api', 'base', 'front', 'gestionnaire'])
    expect(await proposerMiseEnPageSchemaApplication(m.deps)({ id: 'APP-001', niveau: 'c2', contenu: C2, consigne: 'x'.repeat(501) })).toMatchObject({ ok: false, erreur: { detail: 'consigne_trop_longue' } })
    expect(await reconstruireSchemaApplicationDepuisFichier(m.deps)({ id: 'APP-001', niveau: 'c2', fichier: 'iVBORw0KGgo=' })).toMatchObject({ ok: false, erreur: { detail: 'assistant_inactif' } })
    const sortie = JSON.stringify({ boites: [{ cle: 'web', nom: 'CRM', type: 'composant', description: '', technologies: '', position: null }], flux: [], marques: [], explication: 'ok' })
    const r = await reconstruireSchemaApplicationDepuisFichier({ ...m.deps, assistant: new AssistantFactice([sortie]) })({ id: 'APP-001', niveau: 'c2', fichier: 'iVBORw0KGgo=' })
    expect(r).toMatchObject({ ok: true, valeur: { rapprochees: ['web'], contenu: { elements: [{ application: 'APP-002' }] } } })
    expect(await reconstruireSchemaApplicationDepuisFichier(m.deps)({ id: 'APP-001', niveau: 'c2', fichier: 'x'.repeat(28_000_000) })).toMatchObject({ ok: false, erreur: { detail: 'fichier_trop_gros' } })
    expect((await app(m)).piecesJointes).toEqual([])
  })

  it('un dépôt à la main sous le nom d\'une source de schéma est refusé, sur une application comme sur une initiative (il contournerait le droit et la révision)', async () => {
    const m = await preparer(['porteur', 'architecte'])
    for (const nom of ['schema-c2-APP-001.source.md', 'SCHEMA-c1-INI-001.cible.source.md'])
      expect(await joindreDocument(m.deps)({ id: 'APP-001' as ObjetId, nom, contenu: new Uint8Array([35]) })).toEqual({ ok: false, erreur: { code: 'piece_jointe_refusee', raison: 'nom' } })
    expect((await joindreDocument(m.deps)({ id: 'APP-001' as ObjetId, nom: 'schema-notes.md', contenu: new Uint8Array([35]) })).ok).toBe(true)
    // Même règle sur une initiative (porteur, 14 décembre) : son schéma ne s'écrit que par enregistrerSchema.
    for (const nom of ['schema-c2-INI-001.source.md', 'schema-c1-INI-001.cible.source.md'])
      expect(await joindreDocument(m.deps)({ id: 'INI-001' as ObjetId, nom, contenu: new Uint8Array([35]) })).toEqual({ ok: false, erreur: { code: 'piece_jointe_refusee', raison: 'nom' } })
  })
})
