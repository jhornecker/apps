import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { creerI18n } from '~/i18n/options'
import { useEditeurSchema, type DemandeMiseEnPage } from '~/composables/useEditeurSchema'
import { cleDe, contenuDe, depuisSource, ecartApercu, erreursDe, miseEnPage, teinteDe, traitDe, type EtatSchema } from '~/utils/editeur-schema'
import type { EcartApi, PropositionMiseEnPageApi, VueSchemaApi } from '~/utils/schemas'

const at = <T,>(l: readonly T[], i = 0): T => {
  const v = l[i]
  if (v === undefined) throw new Error(`absent : ${String(i)}`)
  return v
}
const el = (cle: string, type: string, x = 0, y = 0) => ({ cle, nom: cle.toUpperCase(), type, description: '', application: null, technologies: '', x, y })
const etat = (): EtatSchema => ({
  elements: [el('p', 'personne', 40, 100), el('web', 'application', 410, 40), el('api', 'composant', 410, 300), el('erp', 'externe', 990, 150)],
  relations: [{ de: 'p', vers: 'web', libelle: 'Commande', technologie: 'HTTPS', mode: null }, { de: 'web', vers: 'api', libelle: 'Appelle', technologie: '', mode: 'api_synchrone' }],
})
const ECART_SERVI: EcartApi = {
  boitesAjoutees: [{ cle: 'cache', nom: 'Cache' }], boitesRetirees: [], boitesModifiees: [], fluxAjoutes: [], fluxRetires: [], fluxModifies: [],
}
const vue = (niveau: 'c1' | 'c2' = 'c2', plus: Partial<VueSchemaApi> = {}): VueSchemaApi => ({
  source: {
    niveau, titre: 'C2 · Portail', origine: 'manuel', genereLe: '2026-12-13', face: 'actuel', genese: { origine: 'assistant', le: '2026-12-12' }, revision: 3,
    elements: etat().elements, relations: etat().relations,
  },
  disposition: { largeur: 900, hauteur: 600, noeuds: [], perimetre: null, liens: [] }, pptx: null, fichierSource: { nom: 's.md', chemin: 's.md', ajoutePar: 'a.durand', date: '2026-12-13' },
  revision: 3, derniereVersion: { genese: { origine: 'assistant', le: '2026-12-12' }, le: '2026-12-13', origine: 'manuel', par: 'a.durand' }, cible: null, ecart: null,
  ...plus,
})
const avecCible = (): VueSchemaApi => {
  const base = vue()
  const cible = { ...base.source, face: 'cible' as const, revision: 7, elements: [...base.source.elements, { ...el('cache', 'base', 700, 500), x: 700, y: 500 }] }
  return { ...base, cible: { source: cible, disposition: base.disposition, fichier: base.fichierSource, revision: 7, derniereVersion: base.derniereVersion }, ecart: ECART_SERVI }
}

describe('contrôles de cohérence de l\'éditeur (mêmes codes que le domaine)', () => {
  it('un schéma C2 cohérent n\'a aucune erreur', () => expect(erreursDe('c2', etat())).toEqual([]))
  it('schéma libre : un flux vers soi et deux flux identiques ne sont pas refusés', () => {
    const e = etat()
    e.relations.push({ de: 'web', vers: 'web', libelle: 'Boucle', technologie: '', mode: null }, { ...at(e.relations) })
    expect(erreursDe('c2', e)).toEqual([])
  })
  it('refuse une boîte absente et un nom vide', () => {
    const e = etat()
    e.relations.push({ de: 'p', vers: 'absente', libelle: 'x', technologie: '', mode: null })
    at(e.elements).nom = ''
    expect(erreursDe('c2', e)).toEqual(expect.arrayContaining(['relation_inconnue', 'nom_vide']))
  })
  it('C1 : un seul système étudié ; pas d\'application', () => {
    expect(erreursDe('c1', etat())).toEqual(expect.arrayContaining(['systeme_unique', 'type_interdit']))
  })
  it('clé d\'une boîte : normalisée et unique', () => {
    expect(cleDe('Portail Évolué', new Set())).toBe('portail_evolue')
    expect(cleDe('Portail', new Set(['portail']))).toBe('portail_2')
    expect(cleDe('1 API', new Set())).toMatch(/^[a-z]/)
  })
  it('le contenu enregistré garde positions, technologies et mode d\'échange', () => {
    const e = etat()
    at(e.elements).technologies = 'PostgreSQL'
    const c = contenuDe(e)
    expect(at(c.elements)).toMatchObject({ x: 40, y: 100, technologies: 'PostgreSQL' })
    expect(c.relations.map((r) => r.mode)).toEqual([null, 'api_synchrone'])
  })
})

describe('lecture de la source servie', () => {
  it('garde les positions enregistrées, sinon celles de la disposition servie', () => {
    const v = vue()
    v.source.elements = [{ ...at(v.source.elements), x: 70, y: 90 }, { ...at(v.source.elements, 1), x: null, y: null }]
    v.disposition.noeuds = [{ cle: 'web', nom: 'W', type: 'application', description: '', technologies: '', application: null, interne: true, x: 300, y: 220, l: 190, h: 88 }]
    const lu = depuisSource(v.source, v.disposition)
    expect([at(lu.elements).x, at(lu.elements).y]).toEqual([70, 90])
    expect([at(lu.elements, 1).x, at(lu.elements, 1).y]).toEqual([300, 220])
  })
  it('un flux vers soi se dessine en boucle au-dessus du coin haut droit', () => {
    const boite = { x: 400, y: 200 }
    const t = traitDe(boite, boite)
    expect(t.via).not.toBeNull()
    expect(t.via?.y).toBeLessThan(200)
    expect(t.x1).toBeLessThan(t.x2)
    expect(traitDe(boite, { x: 800, y: 200 }).via).toBeNull()
  })
})

describe('mise en page classique et aperçu d\'écart', () => {
  it('ne change que les positions : personnes à gauche, système au centre, externes à droite', () => {
    const e = etat()
    const m = miseEnPage('c2', e)
    expect(contenuDe(m).relations).toEqual(contenuDe(e).relations)
    const au = (cle: string): { x: number; y: number } => m.elements.find((v) => v.cle === cle) ?? { x: -1, y: -1 }
    expect(au('p').x).toBeLessThan(au('web').x)
    expect(au('web').x).toBe(au('api').x)
    expect(au('web').y).toBeLessThan(au('api').y)
    expect(au('api').x).toBeLessThan(au('erp').x)
  })
  it('l\'aperçu nomme boîtes ajoutées, retirées, modifiées et flux changés', () => {
    const a = etat()
    const c = etat()
    c.elements.push(el('nouv', 'base'))
    c.elements = c.elements.filter((x) => x.cle !== 'erp')
    at(c.elements).nom = 'Distributeur'
    c.relations.pop()
    const e = ecartApercu(a, c)
    expect(e.boitesAjoutees).toEqual([{ cle: 'nouv', nom: 'NOUV' }])
    expect(e.boitesRetirees).toEqual([{ cle: 'erp', nom: 'ERP' }])
    expect(e.boitesModifiees).toEqual([{ cle: 'p', nom: 'Distributeur', champs: ['nom'] }])
    expect(e.fluxRetires).toHaveLength(1)
    expect(at(e.fluxRetires)).toMatchObject({ deNom: 'WEB', versNom: 'API' })
  })
  it('un flux de mêmes extrémités dont le libellé change est modifié ; deux flux identiques comptent deux fois', () => {
    const a = etat()
    const c = etat()
    at(c.relations).libelle = 'Passe commande'
    expect(ecartApercu(a, c).fluxModifies).toHaveLength(1)
    expect(ecartApercu(a, c).fluxAjoutes).toHaveLength(0)
    const doublon = etat()
    doublon.relations.push({ ...at(doublon.relations) })
    expect(ecartApercu(doublon, etat()).fluxRetires).toHaveLength(1)
  })
  it('un flux gardé dont la technologie ou le mode change est modifié, comme au serveur', () => {
    const c = etat()
    at(c.relations, 1).mode = 'evenement'
    const e = ecartApercu(etat(), c)
    expect(e.fluxModifies).toHaveLength(1)
    expect(at(e.fluxModifies).apres).toMatchObject({ de: 'web', vers: 'api', mode: 'evenement' })
    expect(e.fluxAjoutes).toHaveLength(0)
    expect(e.fluxRetires).toHaveLength(0)
  })
  it('calque : ton selon la valeur, rien pour une boîte non liée', () => {
    expect(teinteDe('time', { time: 'invest', criticite: null, fin: null })?.ton).toBe('ok')
    expect(teinteDe('fin_support', { time: null, criticite: null, fin: 'hors_support' })?.ton).toBe('ecart')
    expect(teinteDe('time', undefined)?.ton).toBe('libre')
    expect(teinteDe('time', { time: null, criticite: null, fin: null })?.ton).toBe('libre')
    expect(teinteDe('aucun', { time: 'invest', criticite: null, fin: null })).toBeNull()
  })
})

const proposition = (positions: { cle: string; x: number; y: number }[], plus: Partial<PropositionMiseEnPageApi> = {}): PropositionMiseEnPageApi => ({ degrade: false, positions, explication: 'Colonnes alignées.', ...plus })

describe('état de l\'éditeur (composable)', () => {
  const nouveau = (proposer?: (d: DemandeMiseEnPage) => Promise<PropositionMiseEnPageApi>, v = vue()) => useEditeurSchema(v, 'c2', proposer)
  it('ajoute une boîte, annule, rétablit', () => {
    const e = nouveau()
    e.ajouterBoite('base', { nom: 'Base portail' })
    expect(e.actuel.value.elements.map((x) => x.cle)).toContain('base_portail')
    e.annuler()
    expect(e.actuel.value.elements).toHaveLength(4)
    e.retablir()
    expect(e.actuel.value.elements).toHaveLength(5)
  })
  it('supprimer une boîte retire ses flux', () => {
    const e = nouveau()
    e.selection.value = { genre: 'boite', cle: 'web' }
    e.supprimerSelection()
    expect(e.actuel.value.relations).toEqual([])
  })
  it('schéma libre : un flux vers soi et un doublon sont ajoutés ; seul un libellé vide est refusé ; le mode par défaut est « non précisé »', () => {
    const e = nouveau()
    expect(e.ajouterFlux({ de: 'api', vers: 'api', libelle: 'x', technologie: '' }, null)).toBeNull()
    expect(e.ajouterFlux({ de: 'p', vers: 'web', libelle: 'Commande', technologie: '' }, null)).toBeNull()
    expect(e.ajouterFlux({ de: 'p', vers: 'erp', libelle: ' ', technologie: '' }, null)).toBe('libelle_vide')
    expect(e.actuel.value.relations).toHaveLength(4)
    expect(e.actuel.value.relations.at(-1)?.mode).toBeNull()
    expect(e.erreurs.value).toEqual([])
  })
  it('relâcher un flux ouvre toujours le formulaire', () => {
    const e = nouveau()
    e.proposerFlux('p', 'web')
    expect(e.selection.value).toEqual({ genre: 'nouveau_flux', de: 'p', vers: 'web' })
  })
  it('le schéma cible est une copie : l\'actuel ne bouge pas, et rien n\'est modifié tant qu\'on n\'y touche pas', () => {
    const e = nouveau()
    e.basculer('cible')
    expect(e.modifie.value).toBe(false)
    e.ajouterBoite('base', { nom: 'Nouvelle' })
    expect(e.actuel.value.elements).toHaveLength(4)
    expect(e.cible.value?.elements).toHaveLength(5)
    expect(e.ecart.value?.boitesAjoutees).toEqual([{ cle: 'nouvelle', nom: 'Nouvelle' }])
  })
  it('lit la cible et l\'écart du serveur ; l\'écart servi vaut tant que rien n\'est modifié', () => {
    const e = nouveau(undefined, avecCible())
    expect(e.cible.value?.elements.map((x) => x.cle)).toContain('cache')
    expect(e.ecart.value).toEqual(ECART_SERVI)
    e.basculer('cible')
    e.majBoite('cache', { nom: 'Cache Redis' })
    expect(e.ecart.value).not.toEqual(ECART_SERVI)
    expect(e.ecart.value?.boitesAjoutees).toEqual([{ cle: 'cache', nom: 'Cache Redis' }])
  })
  it('enregistre chaque face modifiée avec sa révision, l\'actuel d\'abord ; une modification annulée n\'en est plus une', () => {
    const e = nouveau(undefined, avecCible())
    expect(e.aEnregistrer()).toEqual([])
    e.deplacer('web', 500, 60)
    e.basculer('cible')
    e.majBoite('cache', { nom: 'Cache Redis' })
    expect(e.aEnregistrer().map((f) => [f.face, f.revision])).toEqual([['actuel', 3], ['cible', 7]])
    expect(at(e.aEnregistrer()).contenu.elements.find((x) => x.cle === 'web')).toMatchObject({ x: 500, y: 60 })
    e.annuler()
    expect(e.aEnregistrer().map((f) => f.face)).toEqual(['actuel'])
  })
  it('une cible jamais enregistrée part avec la révision 0', () => {
    const e = nouveau()
    e.basculer('cible')
    e.ajouterBoite('base', { nom: 'Nouvelle' })
    expect(e.aEnregistrer().map((f) => [f.face, f.revision])).toEqual([['cible', 0]])
  })
  it('la mise en page de l\'assistant : aperçu, explication, autre proposition (avec la précédente), refus rend l\'état d\'avant', async () => {
    const demandes: DemandeMiseEnPage[] = []
    const e = nouveau(async (d) => { demandes.push(d); return proposition([{ cle: 'web', x: 200, y: 20 }, { cle: 'api', x: 200, y: 200 }]) })
    const avant = JSON.stringify(e.actuel.value)
    expect(await e.proposerMiseEnPage('Flux de gauche à droite')).toBeNull()
    expect(at(demandes)).toMatchObject({ consigne: 'Flux de gauche à droite', precedente: null })
    expect(e.actuel.value.elements.find((x) => x.cle === 'web')).toMatchObject({ x: 200, y: 20 })
    expect(e.actuel.value.elements.find((x) => x.cle === 'p')).toMatchObject({ x: 40, y: 100 })
    expect(e.proposition.value).toMatchObject({ degrade: false, explication: 'Colonnes alignées.' })
    await e.proposerMiseEnPage('')
    expect(at(demandes, 1).precedente).toEqual([{ cle: 'web', x: 200, y: 20 }, { cle: 'api', x: 200, y: 200 }])
    e.refuserProposition()
    expect(JSON.stringify(e.actuel.value)).toBe(avant)
    expect(e.proposition.value).toBeNull()
  })
  it('appliquer garde les positions proposées, que « Annuler » défait', async () => {
    const e = nouveau(async () => proposition([{ cle: 'web', x: 200, y: 20 }], { degrade: true, explication: '' }))
    await e.proposerMiseEnPage('')
    expect(e.proposition.value?.degrade).toBe(true)
    e.appliquerProposition()
    expect(e.proposition.value).toBeNull()
    expect(e.modifieActuel.value).toBe(true)
    e.annuler()
    expect(e.modifieActuel.value).toBe(false)
  })
  it('un refus du serveur est rendu et ne change rien', async () => {
    const refus = new Error('sortie_assistant_invalide')
    const e = nouveau(async () => { throw refus })
    expect(await e.proposerMiseEnPage('')).toBe(refus)
    expect(e.proposition.value).toBeNull()
    expect(e.modifie.value).toBe(false)
  })
})

describe('EditeurSchema (composant)', () => {
  const monter = async (v: VueSchemaApi, plus: Record<string, unknown> = {}, ecrire: (...a: unknown[]) => unknown = vi.fn()) => {
    vi.stubGlobal('useApi', () => ({ lire: vi.fn(), ecrire }))
    const { default: EditeurSchema } = await import('~/components/schemas/EditeurSchema.vue')
    return mount(EditeurSchema, { props: { vue: v, niveau: 'c2', occupe: false, erreur: '', meta: '', initiative: 'INI-001', titreInitiative: 'Portail', niveauxDispo: { c1: true, c2: true }, ...plus }, global: { plugins: [creerI18n()], stubs: { RechercheApplication: true } } })
  }
  const bouton = (w: Awaited<ReturnType<typeof monter>>, texte: string) => w.findAll('button').filter((b) => b.text() === texte)[0] ?? w.get('nope')

  it('enregistre le contenu avec positions, désactivé tant que rien ne change', async () => {
    const w = await monter(vue())
    expect(bouton(w, 'Enregistrer').attributes('disabled')).toBeDefined()
    // Une boîte sans nom bloque l'enregistrement et le dit.
    await at(w.findAll('button.entree')).trigger('click')
    await nextTick()
    expect(bouton(w, 'Enregistrer').attributes('disabled')).toBeDefined()
    expect(w.get('ul.erreurs').text()).toContain('nom')
    // Le clavier déplace la boîte choisie ; on retire la boîte sans nom puis on enregistre.
    await w.findAll('button').filter((b) => b.text().includes('Annuler'))[0]?.trigger('click')
    await nextTick()
    await at(w.findAll('g.element')).trigger('keydown', { key: 'ArrowRight' })
    await nextTick()
    const b2 = bouton(w, 'Enregistrer')
    expect(b2.attributes('disabled')).toBeUndefined()
    await b2.trigger('click')
    const [faces] = w.emitted('enregistrer')?.[0] as [{ face: string; revision: number; contenu: { elements: Record<string, unknown>[] } }[]]
    expect(faces).toHaveLength(1)
    expect(at(faces)).toMatchObject({ face: 'actuel', revision: 3 })
    expect(at(at(faces).contenu.elements)).toMatchObject({ x: 50, y: 100, technologies: '' })
  })
  it('« Enregistrer » marche aussi sur la face Cible, avec la révision de la cible', async () => {
    const w = await monter(avecCible())
    await bouton(w, 'Cible').trigger('click')
    await at(w.findAll('g.element')).trigger('keydown', { key: 'ArrowRight' })
    await nextTick()
    expect(bouton(w, 'Enregistrer').attributes('disabled')).toBeUndefined()
    await bouton(w, 'Enregistrer').trigger('click')
    const [faces] = w.emitted('enregistrer')?.[0] as [{ face: string; revision: number }[]]
    expect(faces).toEqual([expect.objectContaining({ face: 'cible', revision: 7 })])
  })
  it('l\'écart servi s\'affiche sur la face Cible, sans le mot « simulé » nulle part', async () => {
    const w = await monter(avecCible())
    await bouton(w, 'Cible').trigger('click')
    expect(w.text()).toContain('Écart actuel')
    expect(w.text()).toContain('Cache')
    expect(w.text().toLowerCase()).not.toContain('simul')
  })
  it('un flux vers soi s\'affiche en boucle sur la toile', async () => {
    const v = vue()
    v.source.relations = [...v.source.relations, { de: 'web', vers: 'web', libelle: 'Rejeu', technologie: '', mode: null }]
    const w = await monter(v)
    expect(w.findAll('g.relation').some((g) => g.text().includes('Rejeu') && g.find('polyline').attributes('points')?.split(' ').length === 3)).toBe(true)
  })
  it('conflit de version : le message est montré avec une proposition de recharger', async () => {
    const w = await monter(vue(), { erreur: 'Ce schéma a été modifié', conflit: true })
    await bouton(w, 'Recharger la dernière version').trigger('click')
    expect(w.emitted('recharger')).toHaveLength(1)
  })
  it('mise en page par l\'IA : appelle le serveur avec la consigne, affiche l\'explication ; dégradé : « mise en page automatique »', async () => {
    let reponse = proposition([{ cle: 'web', x: 200, y: 20 }])
    const ecrire = vi.fn(async () => reponse)
    const w = await monter(vue(), {}, ecrire)
    await bouton(w, '✦ Mise en page par l\'IA').trigger('click')
    await vi.waitFor(() => expect(w.text()).toContain('Colonnes alignées.'))
    expect(ecrire).toHaveBeenCalledWith('commandes/proposerMiseEnPageSchema', 'POST', expect.objectContaining({ initiative: 'INI-001', niveau: 'c2' }))
    reponse = proposition([{ cle: 'web', x: 300, y: 20 }], { degrade: true, explication: '' })
    await bouton(w, 'Autre proposition').trigger('click')
    await vi.waitFor(() => expect(w.get('.etiq-assistant').text()).toBe('Mise en page automatique'))
    const dernier = ecrire.mock.calls.at(-1) as unknown as [string, string, { precedente: unknown }]
    expect(dernier[2].precedente).toEqual([{ cle: 'web', x: 200, y: 20 }])
    await bouton(w, 'Refuser').trigger('click')
    expect(w.find('.etiq-assistant').exists()).toBe(false)
  })
  it('demande confirmation avant de quitter un niveau avec des modifications non enregistrées', async () => {
    const w = await monter(vue())
    const onglet = (): ReturnType<typeof w.get> => w.findAll('[role="tab"]')[0] ?? w.get('nope')
    await onglet().trigger('click')
    expect(w.emitted('niveau')).toHaveLength(1)
    await at(w.findAll('g.element')).trigger('keydown', { key: 'ArrowRight' })
    await nextTick()
    await onglet().trigger('click')
    expect(w.get('.confirmation').text()).toContain('ne sont pas enregistrées')
    expect(w.emitted('niveau')).toHaveLength(1)
    await w.findAll('.confirmation button').filter((b) => b.text() === 'Rester')[0]?.trigger('click')
    expect(w.find('.confirmation').exists()).toBe(false)
    await onglet().trigger('click')
    await w.findAll('.confirmation button').filter((b) => b.text() === 'Abandonner')[0]?.trigger('click')
    expect(w.emitted('niveau')).toHaveLength(2)
  })
  it('l\'en-tête dit quel schéma on modifie', async () => {
    const w = await monter(vue())
    expect(w.get('header').text()).toContain('INI-001 · Portail')
    expect(w.findAll('[role=tab]').map((b) => b.text())).toEqual(['Schéma général', 'Schéma détaillé'])
  })
})
