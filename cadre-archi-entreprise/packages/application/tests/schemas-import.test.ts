import type { IniId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AssistantFactice, JournalIaMemoire, reconstruireSchema, reconstruireSchemaDepuisFichier, type DiapositiveLue } from '../src/index.ts'
import { decoderBase64 } from '../src/schemas/import-fichier.ts'
import { monde, objets } from './outils.ts'

const INI = 'INI-001' as IniId
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2])
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1])
const PPTX = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0, 0])
const PNG_B64 = 'iVBORw0KGgoBAg=='

const boite = (cle: string, nom: string, type: string, position: { x: number; y: number } | null = null) => ({ cle, nom, type, description: '', technologies: '', position })
const flux = (de: string, vers: string, libelle = 'appelle') => ({ de, vers, libelle, technologie: '', mode: null })
const sortie = (surcharge: object = {}) => JSON.stringify({
  boites: [boite('dist', 'Distributeur', 'personne', { x: 40, y: 80 }), boite('portail', 'Portail web', 'application', { x: 304, y: 80 }), boite('suivi', 'Outil de suivi', 'externe', { x: 600, y: 80 })],
  flux: [flux('dist', 'portail'), flux('portail', 'suivi')], marques: [], explication: 'Trois boîtes lues.', ...surcharge,
})

const diapo = (surcharge: Partial<DiapositiveLue> = {}): DiapositiveLue => ({
  largeur: 12_192_000, hauteur: 6_858_000, nombreDiapositives: 3,
  formes: [{ id: 2, texte: 'Distributeur', forme: 'rectangle', x: 500_000, y: 1_000_000, l: 1_800_000, h: 800_000 }, { id: 3, texte: 'Portail web', forme: 'rectangle', x: 4_000_000, y: 1_000_000, l: 1_800_000, h: 800_000 }],
  connecteurs: [{ depart: 2, arrivee: 3, texte: 'Commande', sens: 'avant', liaisonDepart: 'accroche', liaisonArrivee: 'proximite', texteVoisin: '' }], images: [], ...surcharge,
})

const avec = async (assistant: AssistantFactice | undefined, applications: object[] = [objets.application({ id: 'APP-031', titre: 'Portail Web' })], roles: Parameters<typeof monde>[0] = ['architecte']) => {
  const m = monde(roles)
  const traces = new JournalIaMemoire()
  await m.poser(objets.initiative())
  for (const a of applications) await m.poser(a as never)
  return { m, traces, deps: { ...m.deps, assistant, traces } }
}
const lire = (deps: Awaited<ReturnType<typeof avec>>['deps'], extra: object = {}) =>
  reconstruireSchema(deps, { auteur: 'u', objet: INI, fichier: { octets: PNG }, niveau: 'c2', ...extra })

describe('reconstruireSchema', () => {
  it('image : envoie l\'image, rapproche par le titre normalisé, laisse libre sans candidat, positions arrondies, rien d\'écrit', async () => {
    const a = new AssistantFactice([sortie()])
    const { m, deps, traces } = await avec(a)
    const avant = JSON.stringify(await m.depot.lire(INI))
    const r = await lire(deps)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.rapprochees).toEqual(['portail'])
    expect(r.valeur.contenu.elements.map((e) => [e.cle, e.application, e.x, e.y])).toEqual([['dist', null, 40, 80], ['portail', 'APP-031', 300, 80], ['suivi', null, 600, 80]])
    expect(r.valeur).toMatchObject({ marques: {}, explication: 'Trois boîtes lues.' })
    expect(a.demandes[0]?.usage).toBe('schema_depuis_image')
    expect(a.demandes[0]?.images).toEqual([{ nom: 'schema', image: { type: 'image/png', octets: PNG } }])
    expect(JSON.stringify(await m.depot.lire(INI))).toBe(avant)
    expect(m.rendu.schemas).toHaveLength(0)
    expect(traces.traces).toEqual([expect.objectContaining({ usage: 'schema_depuis_image', objet: INI, statut: 'ok' })])
  })

  it('deux applications de même titre : aucun rapprochement (un seul candidat exigé) ; une personne n\'en a jamais', async () => {
    const { deps } = await avec(new AssistantFactice([sortie({ boites: [boite('dist', 'Portail web', 'personne'), boite('portail', 'Portail web', 'application')] , flux: [] })]), [
      objets.application({ id: 'APP-031', titre: 'Portail web' }), objets.application({ id: 'APP-032', titre: '  portail   WEB ' }),
    ])
    const r = await lire(deps)
    expect(r).toMatchObject({ ok: true, valeur: { rapprochees: [] } })
  })

  it('sans position lisible, ou boîtes qui se recouvrent : mise en page classique', async () => {
    for (const boites of [
      [boite('dist', 'Distributeur', 'personne'), boite('portail', 'Portail web', 'application', { x: 300, y: 80 })],
      [boite('dist', 'Distributeur', 'personne', { x: 300, y: 80 }), boite('portail', 'Portail web', 'application', { x: 310, y: 90 })],
    ]) {
      const { deps } = await avec(new AssistantFactice([sortie({ boites, flux: [] })]))
      const r = await lire(deps)
      expect(r.ok && r.valeur.contenu.elements.every((e) => e.x !== null && e.y !== null)).toBe(true)
      expect(r.ok && r.valeur.contenu.elements.map((e) => e.x)).not.toEqual([300, 310])
    }
  })

  it('positions hors bornes ramenées dans [0, 20000]', async () => {
    const { deps } = await avec(new AssistantFactice([sortie({ boites: [boite('portail', 'Portail web', 'application', { x: -30, y: 25_000 })], flux: [] })]))
    const r = await lire(deps)
    expect(r.ok && r.valeur.contenu.elements[0]).toMatchObject({ x: 0, y: 20_000 })
  })

  it('marques demandées : clés rendues par marque ; marque non demandée ou clé inconnue : tout refusé', async () => {
    const bonne = sortie({ marques: [{ marque: 'maitre', boites: ['portail', 'portail'] }] })
    expect(await lire((await avec(new AssistantFactice([bonne]))).deps, { marques: ['maitre'] })).toMatchObject({ ok: true, valeur: { marques: { maitre: ['portail'] } } })
    for (const marques of [[{ marque: 'maitre', boites: ['portail'] }], [{ marque: 'maitre', boites: ['inconnue'] }]]) {
      const { deps } = await avec(new AssistantFactice([sortie({ marques })]))
      expect(await lire(deps, { marques: marques[0]?.boites[0] === 'inconnue' ? ['maitre'] : [] })).toMatchObject({ ok: false, erreur: { detail: 'sortie_assistant_invalide' } })
    }
    expect(await lire((await avec(undefined)).deps, { marques: ['Maître!'] })).toMatchObject({ ok: false, erreur: { detail: 'marques_invalides' } })
  })

  it('sortie refusée entière : identifiant d\'application, champ en plus, JSON illisible, règle du niveau, clé dupliquée, flux inconnu', async () => {
    const mauvaises = [
      sortie({ boites: [{ ...boite('portail', 'Portail web', 'application'), application: 'APP-031' }] }),
      sortie({ extra: 1 }),
      'pas du json',
      sortie({ boites: [boite('s', 'Système', 'systeme')], flux: [] }),
      sortie({ boites: [boite('portail', 'A', 'application'), boite('portail', 'B', 'application')], flux: [] }),
      sortie({ flux: [flux('dist', 'absent')] }),
    ]
    for (const brut of mauvaises) {
      const { deps, traces } = await avec(new AssistantFactice([brut]))
      expect(await lire(deps), brut).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'sortie_assistant_invalide' } })
      expect(traces.traces.length).toBe(1)
    }
  })

  it('sans niveau : structure et flux seulement', async () => {
    const { deps } = await avec(new AssistantFactice([sortie()]))
    expect((await reconstruireSchema(deps, { auteur: 'u', objet: 'DMA-001', fichier: { octets: PNG } })).ok).toBe(true)
  })

  it('sans assistant : assistant_inactif, aucun appel ; assistant « aucun » aussi', async () => {
    expect(await lire((await avec(undefined)).deps)).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'assistant_inactif' } })
    const inactif = new AssistantFactice([sortie()], false)
    expect(await lire((await avec(inactif)).deps)).toMatchObject({ ok: false, erreur: { detail: 'assistant_inactif' } })
    expect(inactif.demandes).toHaveLength(0)
  })

  it('consigne de 500 caractères au plus, transmise comme donnée', async () => {
    const a = new AssistantFactice([sortie()])
    const { deps } = await avec(a)
    expect(await lire(deps, { consigne: 'x'.repeat(501) })).toMatchObject({ ok: false, erreur: { detail: 'consigne_trop_longue' } })
    expect((await lire(deps, { consigne: 'garde les couleurs' })).ok).toBe(true)
    expect(a.demandes[0]?.donnees.map((d) => d.nom)).toEqual(['consigne', 'consigne_architecte'])
  })

  it('fichier : type reconnu à la signature, plafonds 5 Mo (image) et 20 Mo (pptx), vide refusé', async () => {
    const { deps } = await avec(new AssistantFactice([]))
    expect(await lire(deps, { fichier: { octets: new Uint8Array([1, 2, 3]) } })).toMatchObject({ ok: false, erreur: { detail: 'fichier_non_pris_en_charge' } })
    expect(await lire(deps, { fichier: { octets: new Uint8Array(0) } })).toMatchObject({ ok: false, erreur: { detail: 'fichier_non_pris_en_charge' } })
    const gros = (tete: Uint8Array, n: number): Uint8Array => { const o = new Uint8Array(n); o.set(tete); return o }
    expect(await lire(deps, { fichier: { octets: gros(PNG, 5 * 1024 * 1024 + 1) } })).toMatchObject({ ok: false, erreur: { detail: 'fichier_trop_gros' } })
    expect(await lire(deps, { fichier: { octets: gros(PPTX, 20 * 1024 * 1024 + 1) } })).toMatchObject({ ok: false, erreur: { detail: 'fichier_trop_gros' } })
    expect(m_rendu(deps).lectures).toHaveLength(0)
  })

  it('jpeg accepté (image/jpeg)', async () => {
    const a = new AssistantFactice([sortie()])
    await lire((await avec(a)).deps, { fichier: { octets: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1]) } })
    expect(a.demandes[0]?.images?.[0]?.image.type).toBe('image/jpeg')
  })
})

const m_rendu = (deps: { rendu: unknown }) => deps.rendu as { lectures: unknown[]; diapositive: DiapositiveLue }

describe('reconstruireSchema : pptx', () => {
  it('formes reliées : description structurée au modèle (positions à l\'échelle de l\'éditeur), pas d\'image', async () => {
    const a = new AssistantFactice([sortie()])
    const { deps } = await avec(a)
    m_rendu(deps).diapositive = diapo()
    expect((await lire(deps, { fichier: { octets: PPTX, diapositive: 3 } })).ok).toBe(true)
    expect(m_rendu(deps).lectures).toEqual([{ diapositive: 3, octets: PPTX.byteLength }])
    const d = a.demandes[0]
    expect(d?.images).toBeUndefined()
    const texte = d?.donnees.find((x) => x.nom === 'diapositive')?.contenu ?? ''
    expect(texte).toContain('f1 | rectangle | Distributeur | x=40 y=40')
    expect(texte).toMatch(/f2 \| rectangle \| Portail web \| x=\d+ y=40/)
    expect(texte).toContain('f1 > f2 | Commande | flèche de f1 vers f2 | départ accroché, arrivée rattaché par proximité (moins sûr)')
    expect(texte).toContain('suit la pointe')
  })

  it('sens et libellé voisin : deux pointes, trait sans pointe, libellé probable, traits ignorés comptés', async () => {
    const a = new AssistantFactice([sortie()])
    const { deps } = await avec(a)
    const c = { depart: 2, arrivee: 3, texte: '', sens: 'avant', liaisonDepart: 'accroche', liaisonArrivee: 'accroche', texteVoisin: '' } as const
    m_rendu(deps).diapositive = diapo({ connecteurs: [
      { ...c, sens: 'deux' }, { ...c, sens: 'aucun', texteVoisin: 'Lit les fiches' }, { ...c, depart: null, liaisonDepart: 'aucune' },
    ] })
    expect((await lire(deps, { fichier: { octets: PPTX } })).ok).toBe(true)
    const texte = a.demandes[0]?.donnees.find((x) => x.nom === 'diapositive')?.contenu ?? ''
    expect(texte).toContain('f1 > f2 |  | flèche à deux pointes entre f1 et f2 (flux dans les deux sens) | départ accroché, arrivée accroché')
    expect(texte).toContain('f1 > f2 | libellé probable (zone de texte voisine) : Lit les fiches | trait sans pointe (sens inconnu)')
    expect(texte).toContain('1 trait(s) dont une extrémité ne touche aucune forme lisible')
  })

  it('diapositive avec seulement une image : l\'image part au modèle, la plus grande des png/jpeg reconnus à leur signature', async () => {
    const a = new AssistantFactice([sortie()])
    const { deps } = await avec(a)
    m_rendu(deps).diapositive = diapo({ formes: [], connecteurs: [], images: [
      { type: 'image/png', octets: PNG, x: 0, y: 0, l: 10, h: 10 }, { type: 'image/gif', octets: JPEG, x: 0, y: 0, l: 500, h: 400 },
      // Annoncée png mais sans la signature (un gif) : écartée
      { type: 'image/png', octets: new Uint8Array([0x47, 0x49, 0x46, 0x38]), x: 0, y: 0, l: 900, h: 900 },
    ] })
    expect((await lire(deps, { fichier: { octets: PPTX } })).ok).toBe(true)
    expect(a.demandes[0]?.images).toEqual([{ nom: 'schema', image: { type: 'image/jpeg', octets: JPEG } }])
    expect(a.demandes[0]?.donnees.map((x) => x.nom)).toEqual(['consigne'])
  })

  it('diapositive vide, inconnue ou fichier illisible : refus avec un code neutre ; service absent : rendu_indisponible', async () => {
    const { deps } = await avec(new AssistantFactice([]))
    const rendu = m_rendu(deps) as unknown as { diapositive: DiapositiveLue; erreur: unknown }
    rendu.diapositive = diapo({ formes: [], connecteurs: [] })
    expect(await lire(deps, { fichier: { octets: PPTX } })).toMatchObject({ ok: false, erreur: { detail: 'diapositive_sans_schema' } })
    rendu.erreur = { code: 'rendu_refuse', raison: 'diapositive_inconnue' }
    expect(await lire(deps, { fichier: { octets: PPTX, diapositive: 9 } })).toMatchObject({ ok: false, erreur: { detail: 'diapositive_inconnue' } })
    rendu.erreur = { code: 'rendu_refuse', raison: 'pptx_illisible' }
    expect(await lire(deps, { fichier: { octets: PPTX } })).toMatchObject({ ok: false, erreur: { detail: 'fichier_illisible' } })
    rendu.erreur = { code: 'rendu_indisponible' }
    expect(await lire(deps, { fichier: { octets: PPTX } })).toEqual({ ok: false, erreur: { code: 'rendu_indisponible' } })
    rendu.erreur = undefined
    expect(await lire(deps, { fichier: { octets: PPTX, diapositive: 0 } })).toMatchObject({ ok: false, erreur: { detail: 'diapositive_invalide' } })
  })

  it('contenu relu invalide (trop de formes, texte démesuré) : refusé', async () => {
    const { deps } = await avec(new AssistantFactice([]))
    m_rendu(deps).diapositive = diapo({ formes: [{ id: 1, texte: 'x'.repeat(501), forme: 'r', x: 0, y: 0, l: 1, h: 1 }] })
    expect(await lire(deps, { fichier: { octets: PPTX } })).toMatchObject({ ok: false, erreur: { detail: 'fichier_illisible' } })
  })
})

describe('reconstruireSchemaDepuisFichier', () => {
  const commande = async (roles: Parameters<typeof monde>[0], assistant: AssistantFactice | undefined = new AssistantFactice([sortie()])) => {
    const { deps } = await avec(assistant, [], roles)
    return reconstruireSchemaDepuisFichier(deps)
  }

  it('décode le fichier en base64 et trace l\'initiative', async () => {
    const r = await (await commande(['architecte']))({ initiative: INI, niveau: 'c2', fichier: PNG_B64 })
    expect(r.ok).toBe(true)
  })

  it('architecte seulement ; niveau et initiative contrôlés ; base64 illisible ou démesuré refusé', async () => {
    expect(await (await commande(['lecteur']))({ initiative: INI, niveau: 'c2', fichier: PNG_B64 })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const c = await commande(['architecte'])
    expect(await c({ initiative: INI, niveau: 'c3' as never, fichier: PNG_B64 })).toMatchObject({ ok: false, erreur: { detail: 'niveau_inconnu' } })
    expect(await c({ initiative: 'INI-099' as IniId, niveau: 'c2', fichier: PNG_B64 })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await c({ initiative: INI, niveau: 'c2', fichier: '***' })).toMatchObject({ ok: false, erreur: { detail: 'fichier_illisible' } })
    expect(await c({ initiative: INI, niveau: 'c2', fichier: 'A'.repeat(28 * 1024 * 1024) })).toMatchObject({ ok: false, erreur: { detail: 'fichier_trop_gros' } })
  })
})

describe('decoderBase64', () => {
  it('décode avec ou sans remplissage, refuse tout le reste', () => {
    const texte = (b: Uint8Array | undefined): string | undefined => (b === undefined ? undefined : String.fromCharCode(...b))
    expect([texte(decoderBase64('TWFu')), texte(decoderBase64('TWE=')), texte(decoderBase64('TQ=='))]).toEqual(['Man', 'Ma', 'M'])
    for (const mauvais of ['', 'TWF', 'TW=u', 'TWF*', 'T===', 'TWFu\n']) expect(decoderBase64(mauvais), mauvais).toBeUndefined()
  })
})
