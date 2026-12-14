import type { DonneeMaitre, ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AssistantFactice, creerDonneeMaitre, enregistrerCirculation, JournalIaMemoire, reconstruireCirculationDepuisFichier, retirerDonneeMaitre } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// UX-E23 × UX-E22 lot 5 : refaire la circulation d'une donnée maître depuis une image. Adaptateurs en mémoire, données fictives.

const PNG_B64 = 'iVBORw0KGgoBAg=='
const boite = (cle: string, nom: string, type: string, position: { x: number; y: number } | null = null) => ({ cle, nom, type, description: '', technologies: '', position })
const flux = (de: string, vers: string, libelle = 'Lit') => ({ de, vers, libelle, technologie: '', mode: null })
const sortie = (surcharge: object = {}) => JSON.stringify({
  boites: [boite('crm', 'CRM client', 'application', { x: 40, y: 80 }), boite('portail', 'Portail', 'application', { x: 400, y: 80 }), boite('ext', 'Courtier', 'personne', { x: 40, y: 280 })],
  flux: [flux('crm', 'portail', 'Crée'), flux('ext', 'portail')], marques: [{ marque: 'maitre', boites: ['crm'] }], explication: 'Trois boîtes lues.', ...surcharge,
})

const prepare = async (assistant: AssistantFactice | undefined, roles: Parameters<typeof monde>[0] = ['architecte']) => {
  const m = monde(roles)
  await m.poser(objets.application({ id: 'APP-031', titre: 'Portail' }))
  await creerDonneeMaitre(m.deps)({ titre: 'Client', domaine: 'Distribution' })
  const traces = new JournalIaMemoire()
  return { m, traces, deps: { ...m.deps, assistant, traces } }
}
const lue = async (m: Monde): Promise<DonneeMaitre> => {
  const r = await m.depot.lire('DM-01' as ObjetId)
  if (!r.ok || r.valeur.type !== 'donnee_maitre') throw new Error('donnée absente')
  return r.valeur
}
const importer = async (assistant: AssistantFactice | undefined, extra: object = {}, roles?: Parameters<typeof monde>[0]) => {
  const p = await prepare(assistant, roles)
  return { ...p, r: await reconstruireCirculationDepuisFichier(p.deps)({ id: 'DM-01', fichier: PNG_B64, ...extra }) }
}

describe('reconstruireCirculationDepuisFichier', () => {
  it('sans boîte système : ajoute la boîte centrale (clé donnee, nom = titre, emplacement libre), types ramenés à la circulation, maître proposé, rapprochement par le code', async () => {
    const a = new AssistantFactice([sortie()])
    const { r, m, traces } = await importer(a)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const els = r.valeur.contenu.elements
    expect(els.map((e) => [e.cle, e.type, e.application])).toEqual([['crm', 'application', null], ['portail', 'application', 'APP-031'], ['ext', 'externe', null], ['donnee', 'systeme', null]])
    expect(els.find((e) => e.cle === 'donnee')).toMatchObject({ nom: 'Client', x: expect.any(Number), y: expect.any(Number) })
    const centre = els.find((e) => e.cle === 'donnee')
    const autres = els.filter((e) => e.cle !== 'donnee')
    expect(autres.some((e) => Math.abs((e.x ?? 0) - (centre?.x ?? 0)) < 190 && Math.abs((e.y ?? 0) - (centre?.y ?? 0)) < 88)).toBe(false)
    expect(r.valeur.marques).toEqual({ maitre: ['crm'] })
    expect(r.valeur.rapprochees).toEqual(['portail'])
    expect(a.demandes[0]?.usage).toBe('schema_depuis_image')
    expect(a.demandes[0]?.donnees[0]?.contenu).toContain('Marques demandées : maitre')
    expect(a.demandes[0]?.donnees[0]?.contenu).toContain('C2')
    expect(traces.traces).toEqual([expect.objectContaining({ usage: 'schema_depuis_image', objet: 'DM-01', statut: 'ok' })])
    // rien n'est écrit : la donnée garde sa seule boîte centrale
    expect((await lue(m)).circulation).toMatchObject({ revision: 0, relations: [], maitres: [] })
  })

  it('la proposition est enregistrable telle quelle par enregistrerCirculation (cohérence, maîtres compris)', async () => {
    const { r, m } = await importer(new AssistantFactice([sortie()]))
    if (!r.ok) throw new Error('proposition attendue')
    const e = await enregistrerCirculation(m.deps)({ id: 'DM-01', face: 'actuel', revision: 0, contenu: r.valeur.contenu, maitres: r.valeur.marques['maitre'] ?? [] })
    expect(e).toEqual({ ok: true, valeur: { revision: 1 } })
  })

  it('une seule boîte système : elle devient la boîte centrale (clé et nom), flux et marques suivent ; une marque sur la donnée est écartée', async () => {
    const a = new AssistantFactice([sortie({
      boites: [boite('s', 'Mon système', 'systeme', { x: 400, y: 80 }), boite('crm', 'CRM', 'application', { x: 40, y: 80 })],
      flux: [flux('crm', 's', 'Crée')], marques: [{ marque: 'maitre', boites: ['crm', 's'] }],
    })])
    const { r } = await importer(a)
    if (!r.ok) throw new Error('proposition attendue')
    expect(r.valeur.contenu.elements.map((e) => [e.cle, e.nom, e.type])).toEqual([['donnee', 'Client', 'systeme'], ['crm', 'CRM', 'application']])
    expect(r.valeur.contenu.relations).toEqual([expect.objectContaining({ de: 'crm', vers: 'donnee' })])
    expect(r.valeur.marques).toEqual({ maitre: ['crm'] })
  })

  it('une autre boîte qui portait la clé donnee est renommée, la centrale la prend', async () => {
    const a = new AssistantFactice([sortie({ boites: [boite('donnee', 'Ma base', 'base', { x: 40, y: 80 }), boite('crm', 'CRM', 'composant', { x: 400, y: 80 })], flux: [flux('crm', 'donnee')], marques: [{ marque: 'maitre', boites: ['donnee'] }] })])
    const { r } = await importer(a)
    if (!r.ok) throw new Error('proposition attendue')
    expect(r.valeur.contenu.elements.map((e) => [e.cle, e.type])).toEqual([['donnee_2', 'application'], ['crm', 'application'], ['donnee', 'systeme']])
    expect(r.valeur.contenu.relations).toEqual([expect.objectContaining({ de: 'crm', vers: 'donnee_2' })])
    expect(r.valeur.marques).toEqual({ maitre: ['donnee_2'] })
  })

  it('plusieurs boîtes système : refusé (systeme_unique)', async () => {
    const a = new AssistantFactice([sortie({ boites: [boite('s1', 'A', 'systeme'), boite('s2', 'B', 'systeme'), boite('crm', 'CRM', 'application')], flux: [], marques: [] })])
    expect((await importer(a)).r).toMatchObject({ ok: false, erreur: { chemin: 'sortie', detail: 'systeme_unique' } })
  })

  it('refus : rôle, extension inactive, donnée absente ou retirée, fichier illisible ou démesuré, sans assistant', async () => {
    expect((await importer(new AssistantFactice([sortie()]), {}, ['lecteur'])).r).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const p = await prepare(new AssistantFactice([sortie(), sortie()]))
    const c = reconstruireCirculationDepuisFichier(p.deps)
    expect(await reconstruireCirculationDepuisFichier({ ...p.deps, extensions: [] })({ id: 'DM-01', fichier: PNG_B64 })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
    expect(await c({ id: 'DM-09', fichier: PNG_B64 })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await c({ id: 'DM-01', fichier: '***' })).toMatchObject({ ok: false, erreur: { detail: 'fichier_illisible' } })
    expect(await c({ id: 'DM-01', fichier: 'A'.repeat(28 * 1024 * 1024) })).toMatchObject({ ok: false, erreur: { detail: 'fichier_trop_gros' } })
    expect((await importer(undefined)).r).toMatchObject({ ok: false, erreur: { detail: 'assistant_inactif' } })
    await retirerDonneeMaitre(p.m.deps)({ id: 'DM-01' })
    expect(await c({ id: 'DM-01', fichier: PNG_B64 })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})
