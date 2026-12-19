import { describe, expect, it } from 'vitest'
import type { Application, Nc, ObjetId } from '@cadre/domaine'
import {
  exporterSchemaApplication, importerGrapheMarkdownApplication, lireFiche, modifierGrapheApplication, noterAdequationTechnique, ouvrirNcDepuisVerdict, trancherContradictionApplication,
  validerGrapheApplication,
} from '../src/index.ts'
import { monde, objets } from './outils.ts'

// UX-E19-F03 : graphe, schémas et NC portés par l'application. Données fictives ; l'horloge de test vaut le 29/11/2026.

const GRAPHE = {
  elements: [
    { cle: 'gestionnaire', type: 'acteur', nom: 'Gestionnaire' },
    { cle: 'front', type: 'conteneur', nom: 'Front' },
    { cle: 'api', type: 'conteneur', nom: 'API' },
    { cle: 'crm', type: 'systeme_externe', nom: 'CRM', application: 'APP-002' },
  ],
  echanges: [
    { cle: 'e1', de: 'gestionnaire', vers: 'front', mode: 'utilisation', libelle: 'Saisit les contrats' },
    { cle: 'e2', de: 'front', vers: 'api', mode: 'api_synchrone', libelle: 'Appelle' },
    { cle: 'e3', de: 'api', vers: 'crm', mode: 'batch', libelle: 'Export nocturne' },
  ],
  contradictions: [{ cle: 'k1', sujet: 'Mode de l\'export vers le CRM', porteSur: 'e3', versions: [{ source: 'Dossier d\'architecture' }, { source: 'Entretien' }] }],
}
const REGLES = [
  objets.regle({ id: 'REG-INT-01', famille: 'integration', niveau: 'principe', titre: 'Échanges par API' }),
  objets.regle({ id: 'REG-DON-01', famille: 'donnees', niveau: 'standard_technique', titre: 'Référentiel client unique' }),
]
const preparer = async (roles: Parameters<typeof monde>[0] = ['architecte']) => {
  const m = monde(roles)
  await m.poser(...REGLES, objets.application(), objets.application({ id: 'APP-002', titre: 'CRM' }))
  return m
}
type Monde = Awaited<ReturnType<typeof preparer>>
const lire = async (m: Monde): Promise<Application> => {
  const r = await m.depot.lire('APP-001' as ObjetId)
  if (!r.ok || r.valeur.type !== 'application') throw new Error('introuvable')
  return r.valeur
}
const versions = async (m: Monde) => (await m.depot.versions('APP-001' as ObjetId)).length
const valider = async (m: Monde) => {
  await modifierGrapheApplication(m.deps)({ id: 'APP-001', graphe: GRAPHE })
  await trancherContradictionApplication(m.deps)({ id: 'APP-001', cle: 'k1', issue: 'retenue', retenue: 1 })
  expect((await validerGrapheApplication(m.deps)({ id: 'APP-001' })).ok).toBe(true)
}

describe('graphe de l\'application', () => {
  it('modifier : remplace le graphe en brouillon ; rien de changé : rien d\'écrit ; applications citées vérifiées', async () => {
    const m = await preparer()
    expect(await modifierGrapheApplication(m.deps)({ id: 'APP-001', graphe: GRAPHE })).toMatchObject({ ok: true })
    expect((await lire(m)).conformite.graphe).toMatchObject({ valideLe: null, elements: [{ cle: 'gestionnaire' }, {}, {}, {}] })
    const n = await versions(m)
    await modifierGrapheApplication(m.deps)({ id: 'APP-001', graphe: GRAPHE })
    expect(await versions(m)).toBe(n)
    const inconnue = { ...GRAPHE, elements: [{ cle: 'x', type: 'systeme_externe', nom: 'X', application: 'APP-404' }], echanges: [], contradictions: [] }
    expect(await modifierGrapheApplication(m.deps)({ id: 'APP-001', graphe: inconnue })).toMatchObject({ ok: false, erreur: { detail: 'objet_introuvable' } })
    expect(await modifierGrapheApplication(m.deps)({ id: 'APP-001', graphe: { ...GRAPHE, valideLe: '2026-11-29' } })).toMatchObject({ ok: false })
  })

  it('valider : refus tant qu\'une contradiction est ouverte ; après, graphe validé ; relancer ne change rien', async () => {
    const m = await preparer()
    await modifierGrapheApplication(m.deps)({ id: 'APP-001', graphe: GRAPHE })
    expect(await validerGrapheApplication(m.deps)({ id: 'APP-001' })).toMatchObject({ ok: false, erreur: { detail: 'contradictions_ouvertes' } })
    await trancherContradictionApplication(m.deps)({ id: 'APP-001', cle: 'k1', issue: 'retenue', retenue: 1 })
    expect(await validerGrapheApplication(m.deps)({ id: 'APP-001' })).toMatchObject({ ok: true })
    expect((await lire(m)).conformite.graphe).toMatchObject({ valideLe: '2026-11-29', validePar: 'a.durand' })
    const n = await versions(m)
    expect(await validerGrapheApplication(m.deps)({ id: 'APP-001' })).toMatchObject({ ok: true })
    expect(await versions(m)).toBe(n)
  })

  it('modifier ou trancher un graphe validé le repasse en brouillon (mise à jour en place)', async () => {
    const m = await preparer()
    await valider(m)
    await trancherContradictionApplication(m.deps)({ id: 'APP-001', cle: 'k1', issue: 'question', question: 'Quel mode ?' })
    expect((await lire(m)).conformite.graphe).toMatchObject({ valideLe: null, validePar: null })
    await trancherContradictionApplication(m.deps)({ id: 'APP-001', cle: 'k1', issue: 'ignoree' })
    await validerGrapheApplication(m.deps)({ id: 'APP-001' })
    await modifierGrapheApplication(m.deps)({ id: 'APP-001', graphe: { ...GRAPHE, echanges: GRAPHE.echanges.slice(0, 2), contradictions: [] } })
    expect((await lire(m)).conformite.graphe).toMatchObject({ valideLe: null })
    expect(await trancherContradictionApplication(m.deps)({ id: 'APP-001', cle: 'inconnue', issue: 'ignoree' })).toMatchObject({ ok: false, erreur: { detail: 'relation_inconnue' } })
    expect(await trancherContradictionApplication(m.deps)({ id: 'APP-001', cle: 'k1', issue: 'bidon' })).toMatchObject({ ok: false, erreur: { chemin: 'issue' } })
  })

  it('le graphe ne demande pas l\'avis ; les verdicts saisis n\'exigent pas de graphe validé', async () => {
    const m = await preparer()
    await modifierGrapheApplication(m.deps)({ id: 'APP-001', graphe: GRAPHE })
    expect((await lire(m)).avisTechnique).toBeNull()
    expect(await noterAdequationTechnique(m.deps)({ id: 'APP-001', avis: 'Bon', verdicts: [{ regle: 'REG-INT-01', niveau: 'conforme' }] })).toMatchObject({ ok: true })
  })

  it('importer un .md : premier bloc json, rejeté entier si invalide ou trop long', async () => {
    const m = await preparer()
    const md = `# Schéma\n\n\`\`\`json\n${JSON.stringify(GRAPHE)}\n\`\`\`\n`
    expect(await importerGrapheMarkdownApplication(m.deps)({ id: 'APP-001', markdown: md })).toMatchObject({ ok: true })
    expect((await lire(m)).conformite.graphe.echanges).toHaveLength(3)
    expect(await importerGrapheMarkdownApplication(m.deps)({ id: 'APP-001', markdown: 'rien' })).toMatchObject({ ok: false, erreur: { detail: 'source_invalide' } })
    expect(await importerGrapheMarkdownApplication(m.deps)({ id: 'APP-001', markdown: 'x'.repeat(200_001) })).toMatchObject({ ok: false, erreur: { detail: 'trop_long' } })
  })

  it('réservé à l\'architecte', async () => {
    const m = await preparer(['lecteur'])
    expect(await modifierGrapheApplication(m.deps)({ id: 'APP-001', graphe: GRAPHE })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await validerGrapheApplication(m.deps)({ id: 'APP-001' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('schémas de l\'application en slide', () => {
  it('pptx du C2 par le service de rendu ; schema_indisponible sans graphe ; niveau invalide', async () => {
    const m = await preparer(['lecteur'])
    expect(await exporterSchemaApplication(m.deps)({ id: 'APP-001', niveau: 'c1' })).toMatchObject({ ok: false, erreur: { detail: 'schema_indisponible' } })
    const a = await preparer()
    await modifierGrapheApplication(a.deps)({ id: 'APP-001', graphe: GRAPHE })
    expect(await exporterSchemaApplication(a.deps)({ id: 'APP-001', niveau: 'c2' })).toMatchObject({ ok: true, valeur: { nom: 'APP-001-C2.pptx' } })
    expect(a.rendu.schemas.at(-1)).toMatchObject({ niveau: 'c2' })
    expect(await exporterSchemaApplication(a.deps)({ id: 'APP-001', niveau: 'c3' })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
    expect(await exporterSchemaApplication(a.deps)({ id: 'APP-404', niveau: 'c2' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})

describe('NC depuis un verdict', () => {
  const noter = (m: Monde) => noterAdequationTechnique(m.deps)({
    id: 'APP-001', avis: 'Écarts relevés.', verdicts: [
      { regle: 'REG-INT-01', niveau: 'non_conforme', explication: 'Échange par fichier plat' }, { regle: 'REG-DON-01', niveau: 'moyennement_conforme' },
    ],
  })

  it('crée une NC par verdict non conforme sans NC : source notation, gravité choisie, liens, ID noté dans le verdict', async () => {
    const m = await preparer()
    await noter(m)
    const r = await ouvrirNcDepuisVerdict(m.deps)({ id: 'APP-001', gravite: 'majeure', responsable: 'p.morel', echeance: '2027-06-30' })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const nc: Nc | undefined = r.valeur.nc[0]
    expect(r.valeur.nc).toHaveLength(1)
    expect(nc).toMatchObject({ statut: 'ouverte', source: 'notation', gravite: 'majeure', responsable: 'p.morel', echeance: '2027-06-30' })
    // Le titre dit la règle une seule fois, avec l'application.
    expect(nc?.titre).toMatch(/^Échanges par API \(.+\)$/)
    expect(nc?.titre.match(/Échanges par API/g)).toHaveLength(1)
    expect(nc?.liens).toEqual([{ type: 'viole', cible: 'REG-INT-01' }, { type: 'concerne', cible: 'APP-001' }])
    expect(nc?.corps).toContain('Échange par fichier plat')
    expect((await lire(m)).conformite.verdicts.find((v) => v.regle === 'REG-INT-01')?.nc).toBe(nc?.id)
    expect((await m.depot.versions('APP-001' as ObjetId)).at(-1)?.note?.action).toBe('ouvrirNcDepuisVerdict')
  })

  it('la fiche de la règle montre les applications qui la notent et la NC qui la viole (rejeu 19/12, B3)', async () => {
    const m = await preparer()
    await noter(m)
    await ouvrirNcDepuisVerdict(m.deps)({ id: 'APP-001', gravite: 'majeure' })
    const f = await lireFiche(m.deps)({ id: 'REG-INT-01' as ObjetId })
    expect(f.ok).toBe(true)
    if (!f.ok) return
    expect(f.valeur.notations).toEqual([{ application: 'APP-001', titre: expect.any(String), niveau: 'non_conforme' }])
    expect(f.valeur.entrants.filter((e) => e.lien.type === 'viole').map((e) => e.source.id)).toHaveLength(1)
  })

  it('relancer ne crée pas de doublon ; un verdict qui a sa NC ne peut plus être retiré ni changé de niveau', async () => {
    const m = await preparer()
    await noter(m)
    await ouvrirNcDepuisVerdict(m.deps)({ id: 'APP-001', gravite: 'mineure' })
    expect(await ouvrirNcDepuisVerdict(m.deps)({ id: 'APP-001', gravite: 'mineure' })).toMatchObject({ ok: false, erreur: { detail: 'aucune_nc_a_creer' } })
    expect(await noterAdequationTechnique(m.deps)({ id: 'APP-001', avis: 'Bon', verdicts: [{ regle: 'REG-INT-01', niveau: 'conforme' }] })).toMatchObject({ ok: false, erreur: { detail: 'nc_creee' } })
    expect(await noterAdequationTechnique(m.deps)({ id: 'APP-001', avis: 'Bon', verdicts: [{ regle: 'REG-INT-01', niveau: null }] })).toMatchObject({ ok: false, erreur: { detail: 'nc_creee' } })
  })

  it('refus : gravité invalide, règle citée sans verdict non conforme, extension inactive, rôle', async () => {
    const m = await preparer()
    await noter(m)
    expect(await ouvrirNcDepuisVerdict(m.deps)({ id: 'APP-001', gravite: 'enorme' })).toMatchObject({ ok: false, erreur: { chemin: 'gravite' } })
    expect(await ouvrirNcDepuisVerdict(m.deps)({ id: 'APP-001', gravite: 'majeure', regles: ['REG-DON-01'] })).toMatchObject({ ok: false, erreur: { detail: 'aucune_nc_a_creer' } })
    expect(await ouvrirNcDepuisVerdict({ ...m.deps, extensions: [] })({ id: 'APP-001', gravite: 'majeure' })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
    const lecteur = await preparer(['lecteur'])
    expect(await ouvrirNcDepuisVerdict(lecteur.deps)({ id: 'APP-001', gravite: 'majeure' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})
