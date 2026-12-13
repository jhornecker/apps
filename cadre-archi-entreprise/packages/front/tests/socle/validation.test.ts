import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref, watch } from 'vue'
// Les documents de gouvernance (simulés en maquette, `mep.test.ts`) ont leur propre appel : on les écarte de ces tests de l'onglet.
vi.mock('~/components/mep/DocumentsGouvernance.vue', () => ({ default: { template: '<div />' } }))
import AlertesValidation from '~/components/validation/AlertesValidation.vue'
import OngletValidation from '~/components/validation/OngletValidation.vue'
import ParcoursValidation from '~/components/validation/ParcoursValidation.vue'
import Carte from '~/components/socle/Carte.vue'
import { creerI18n } from '~/i18n/options'
import { avisManquant, couleurAvis, couleurEtatPorte, symboleAttendu, type PorteApi, type ValidationApi } from '~/utils/validation'
import { couleurNiveauAlerte } from '~/utils/statuts'

const i18n = creerI18n()

const PERMIS = { permis: true, raison: null }
const issues = (codes: string[]) => codes.map((issue) => ({ issue, geste: PERMIS }))
const porteA = (surcharge: Partial<PorteApi> = {}): PorteApi => ({
  code: 'a', libelle: 'Opportunité', etat: 'franchie', issue: 'go', issuesPermises: ['go', 'ajourne', 'no_go'], proposer: PERMIS, issuesProposables: issues(['go', 'ajourne', 'no_go']), prevue: '2026-09-15', franchieLe: '2026-09-15', instance: 'comite_portefeuille',
  decision: 'DEC-031', decisionOuverte: null,
  attendus: [{ code: 'valeur', statut: 'fourni', calcule: true, note: null }, { code: 'macro_chiffrage', statut: 'partiel', calcule: false, note: 'Taille L' }],
  score: { fournis: 1, total: 2, pourcent: 50 }, avis: null, ...surcharge,
})
const porteB = (surcharge: Partial<PorteApi> = {}): PorteApi => ({
  code: 'b', libelle: 'Lancement', etat: 'prevue', issue: null, issuesPermises: ['go', 'go_reserves', 'ajourne', 'no_go'], proposer: PERMIS, issuesProposables: issues(['go', 'go_reserves', 'ajourne', 'no_go']), prevue: '2027-06-10', franchieLe: null, instance: 'comite_dsi',
  decision: null, decisionOuverte: null,
  attendus: [{ code: 'cadrage', statut: 'fourni', calcule: false, note: null }, { code: 'hld', statut: 'non_demarre', calcule: false, note: null }],
  score: { fournis: 1, total: 2, pourcent: 50 },
  avis: { requis: true, decision: null, avis: null, demande: null, prochaineSeance: { id: 'REV-2027-01', date: '2027-01-12' } }, ...surcharge,
})
const donnees = (surcharge: Partial<ValidationApi> = {}): ValidationApi => ({
  initiative: 'INI-001', validation: 'avant_projet', modifiable: true,
  complexite: { valeur: 'complexe', proposee: 'complexe', validePar: 'a.durand', choix: ['simple', 'moyenne', 'complexe'] }, maturiteChiffrage: 'macro',
  parcours: [{ code: 'idee', etat: 'fait' }, { code: 'porte_a', etat: 'fait' }, { code: 'avant_projet', etat: 'courant' }, { code: 'porte_b', etat: 'a_venir' }, { code: 'construction', etat: 'a_venir' }, { code: 'livree', etat: 'a_venir' }],
  portes: [porteA(), porteB()],
  alertes: [{ code: 'porte_b_sans_avis', niveau: 'rouge' }, { code: 'chiffrage_non_ferme', niveau: 'orange' }],
  gouvernance: { etape: 'avant_projet', prochaine: { porte: 'b', date: '2027-06-10', jours: 190, pourcent: 50 }, meteo: 'orage', raison: 'alerte_rouge' },
  valeurDeclaree: { valeur: null, comptees: 0, total: 4, decrite: false },
  ...surcharge,
})

const monterAvec = (composant: object, props: object) =>
  mount(composant, { props, global: { plugins: [i18n], components: { Carte }, stubs: { IdLink: { props: ['id'], template: '<a class="id">{{ id }}</a>' }, Chargement: true, Erreur: true } } })

describe('utilitaires de validation', () => {
  it('couleurs : porte franchie verte, prévue orange ; alerte rouge et orange ; avis ; symboles d\'attendu', () => {
    expect(['franchie', 'ajournee', 'refusee', 'prevue', 'a_preparer', 'x'].map(couleurEtatPorte)).toEqual(['conforme', 'attente', 'ecart', 'attente', 'attente', 'brouillon'])
    expect(['rouge', 'orange', 'x'].map(couleurNiveauAlerte)).toEqual(['ecart', 'attente', 'brouillon'])
    expect(['favorable', 'avec_reserves', 'defavorable'].map(couleurAvis)).toEqual(['conforme', 'attente', 'ecart'])
    expect(['fourni', 'partiel', 'non_demarre'].map(symboleAttendu)).toEqual(['coche', 'points', 'cercle'])
  })
  it('l\'avis est « manquant » quand il est requis, ni demandé ni rendu', () => {
    expect(avisManquant(porteB())).toBe(true)
    expect(avisManquant(porteB({ avis: { requis: true, decision: null, avis: null, demande: { id: 'DEC-040', statut: 'soumise' }, prochaineSeance: null } }))).toBe(false)
    expect(avisManquant(porteA())).toBe(false)
  })
})

describe('parcours et alertes', () => {
  it('parcours : six étapes, losanges des portes, étape courante signalée, porte franchie datée', () => {
    const w = monterAvec(ParcoursValidation, { parcours: donnees().parcours, portes: [porteA(), porteB()], maturite: 'macro' })
    const etapes = w.findAll('li.etape')
    expect(etapes).toHaveLength(6)
    expect(etapes.map((e) => e.find('strong').text())).toEqual(['Idée', 'Porte A', 'Avant-projet', 'Porte B', 'Construction', 'Livrée'])
    expect(etapes[2]?.attributes('aria-current')).toBe('step')
    expect(w.findAll('.marque.losange')).toHaveLength(2)
    expect(w.findAll('.marque.losange.plein')).toHaveLength(1)
    expect(etapes[1]?.text()).toContain('Franchie le')
    expect(etapes[1]?.text()).toContain('DEC-031')
    expect(etapes[2]?.text()).toContain('Cadrage en cours · 50 %')
    expect(etapes[3]?.text()).toContain('Prévue le')
    expect(w.text()).toContain('Confiance du chiffrage : macro (± 30 %)')
  })
  it('alertes : titre, niveau, explication ; rien n\'est bloqué ; état vide explicite', () => {
    const w = monterAvec(AlertesValidation, { alertes: [{ code: 'porte_b_sans_avis', niveau: 'rouge' }, { code: 'chiffrage_non_ferme', niveau: 'orange' }] })
    expect(w.findAll('li.alerte')).toHaveLength(2)
    expect(w.find('li.alerte--rouge').text()).toContain('L\'avis de la Design Authority n\'est pas encore rendu.')
    expect(w.text()).not.toContain('RG-')
    const vide = monterAvec(AlertesValidation, { alertes: [] })
    expect(vide.text()).toContain('Aucune alerte de validation.')
    expect(vide.findAll('li.alerte')).toHaveLength(0)
  })
  it('un code d\'alerte inconnu s\'affiche tel quel, sans casser', () => {
    const w = monterAvec(AlertesValidation, { alertes: [{ code: 'futur', niveau: 'orange' }] })
    expect(w.find('li.alerte').text()).toContain('futur')
  })
})

describe('onglet Gouvernance', () => {
  const lire = vi.fn()
  const ecrire = vi.fn<(url: string, methode: string, corps: unknown) => Promise<unknown>>(async () => ({ id: 'DEC-001' }))
  let roles: string[] = ['architecte']
  let validation: ValidationApi
  const AGENDA = [{ typeInstance: 'comite_dsi', portefeuille: null, prochaine: null, seances: [{ id: 'S-1', titre: 'Comité DSI', date: '2027-01-26', statut: 'planifiee', dureeMin: 60, decisions: 0 }] }]
  const DOCUMENTS = { documents: [{ type: 'hld', lien: { url: 'https://x.test/h', libelle: 'HLD', par: 'a', le: '2026-10-01' } }, { type: 'securite', lien: null }], gestes: { documents: true } }
  beforeEach(() => {
    lire.mockReset(); ecrire.mockClear(); roles = ['architecte']; validation = donnees()
    lire.mockImplementation(async (url: string) => {
      if (url.endsWith('/validation')) return validation
      if (url.startsWith('agenda')) return AGENDA
      if (url.endsWith('/mises-en-production')) return DOCUMENTS
      if (url.startsWith('jurisprudence/')) return { cible: { type: 'initiative', id: 'INI-001' }, regles: [], comparables: [{ adr: 'ADR-003', titre: 'Adopter FHIR', statut: 'acceptee', dateDecision: null, initiative: null, score: 3, raisons: [] }] }
      return {}
    })
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    vi.stubGlobal('useSession', () => ({ aRole: (...r: string[]) => r.some((x) => roles.includes(x)) }))
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
    vi.stubGlobal('useFormat', () => ({ date: (iso: string) => { const [a, m, j] = iso.split('-'); return `${j}/${m}/${a}` } }))
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const monter = async (props = { id: 'INI-001' }) => {
    const w = monterAvec(OngletValidation, props)
    await flushPromises()
    return w
  }

  it('porte validée repliée sur une ligne, porte suivante dépliée ; ni frise, ni météo, ni code RG ; une seule appellation « Design Authority »', async () => {
    const w = await monter()
    expect(lire).toHaveBeenCalledWith('objets/INI-001/validation')
    expect(w.find('details.porte--repliee').attributes('open')).toBeUndefined()
    expect(w.find('details.porte--repliee').text()).toContain('Porte A · Opportunité')
    expect(w.find('details.porte--repliee').text()).toContain('Go le 15/09/2026')
    expect(w.find('details.porte--repliee').text()).toContain('repliée car validée')
    expect(w.find('section.porte--ouverte').text()).toContain('Porte B · Lancement')
    expect(w.find('ol.parcours, li.etape').exists()).toBe(false)
    expect(w.text()).not.toMatch(/RG-|design authority|Jurisprudence|Complexité :/)
    expect(w.text()).toContain('Design Authority')
  })
  it('une porte jamais passée alors que le parcours est plus loin : grisée, sans statut', async () => {
    validation = donnees({
      portes: [porteA({ etat: 'prevue', issue: null, decision: null, franchieLe: null }), porteB()],
      parcours: [{ code: 'idee', etat: 'fait' }, { code: 'porte_a', etat: 'a_venir' }, { code: 'avant_projet', etat: 'fait' }, { code: 'porte_b', etat: 'a_venir' }, { code: 'construction', etat: 'courant' }, { code: 'livree', etat: 'a_venir' }],
    })
    const w = await monter()
    const a = w.find('details.porte--ignoree')
    expect(a.text()).toContain('Porte A · Opportunité')
    expect(a.text()).not.toMatch(/Go|Prévue|À préparer|Franchie/)
  })
  it('la séance se choisit dans le calendrier (liste), jamais saisie ; aucun champ date libre', async () => {
    const w = await monter()
    expect(w.find('input[type="date"]').exists()).toBe(false)
    const select = w.find('section.porte select')
    expect(select.findAll('option').map((o) => o.text())).toEqual(['Choisir une séance…', 'Comité DSI du 26/01/2027'])
    await select.setValue('S-1')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/planifierPorte', 'POST', { id: 'INI-001', porte: 'b', prevue: '2027-01-26' })
  })
  it('attendus : « n sur total », cases cochées toutes seules avec badge « auto » (HLD déduit du document, simulé) ; la case calculée n\'est pas modifiable', async () => {
    validation = donnees({ portes: [porteA(), porteB({ attendus: [{ code: 'lots', statut: 'fourni', calcule: true, note: null }, { code: 'hld', statut: 'non_demarre', calcule: false, note: null }, { code: 'analyse_secu', statut: 'non_demarre', calcule: false, note: null }, { code: 'cadrage', statut: 'non_demarre', calcule: false, note: null }, { code: 'chiffrage_ferme', statut: 'non_demarre', calcule: false, note: null }, { code: 'charge_transverse', statut: 'non_demarre', calcule: false, note: null }] })] })
    const w = await monter()
    const texte = w.find('section.porte').text()
    expect(texte).toContain('Attendus : 3 sur 6')
    expect(texte).toContain('confiance actuelle : macro (± 30 %)')
    expect(texte).not.toContain('Chiffrage fermé sur 2 trimestres à fournir')
    expect(texte).toContain('auto · onglet Réalisation')
    expect(texte).toContain('auto · lien dans Architecture · simulé')
    const cases = w.findAll('ul.attendus input')
    expect(cases.map((c) => (c.element as HTMLInputElement).checked)).toEqual([true, true, false, false, false, true])
    expect(cases[0]?.attributes('disabled')).toBeDefined()
    expect(cases[3]?.attributes('disabled')).toBeUndefined()
    await cases[3]?.setValue(true)
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/renseignerAttendu', 'POST', { id: 'INI-001', porte: 'b', code: 'cadrage', statut: 'fourni' })
  })
  it('avis préalable en une ligne ; « Demander » appelle la commande et relit l\'onglet', async () => {
    const w = await monter()
    const ligne = w.find('section.porte dl').text()
    expect(ligne).toContain('non demandé')
    expect(ligne).toContain('prochaine séance le 12/01/2027')
    expect(ligne).not.toContain('avant la porte')
    await w.find('section.porte dl button').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/demanderAvisArchitecture', 'POST', { id: 'INI-001' })
    expect(w.text()).toContain('Avis demandé.')
  })
  it('avis préalable : une séance passée n\'est pas proposée', async () => {
    validation = donnees({ portes: [porteA(), porteB({ avis: { requis: true, decision: null, avis: null, demande: null, prochaineSeance: { id: 'REV-2020', date: '2020-01-12' } } })] })
    const w = await monter()
    expect(w.find('section.porte dl').text()).toContain('aucune séance planifiée')
    expect(w.find('section.porte dl').text()).not.toContain('12/01/2020')
  })
  it('« Préparer le dossier de porte B » est dans la carte de la porte ; dossier joint en brouillon, mode dégradé signalé ; indicateur pendant la construction', async () => {
    let fin: (v: unknown) => void = () => undefined
    ecrire.mockReturnValueOnce(new Promise((r) => { fin = r }))
    const w = await monter()
    const bouton = w.find('section.porte button.principal')
    expect(bouton.text()).toBe('Préparer le dossier de porte B')
    await bouton.trigger('click')
    await flushPromises()
    expect(w.find('p.encours').text()).toContain('Dossier de porte B en cours de construction')
    expect(w.find('section.porte button.principal').attributes('disabled')).toBeDefined()
    fin({ degrade: true, version: 1, piece: { nom: 'dossier-porte-INI-001-b-v1.pptx' } })
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/preparerDossierPorte', 'POST', { initiative: 'INI-001', porte: 'b' })
    expect(w.text()).toContain('Dossier de porte B préparé : dossier-porte-INI-001-b-v1.pptx')
    expect(w.text()).toContain('L\'assistant n\'est pas disponible')
    expect(w.find('p.encours').exists()).toBe(false)
  })
  it('porte A non franchie et parcours en cours : le dossier préparé est celui de la porte A ; lecteur : aucun bouton de dossier ni de geste', async () => {
    validation = donnees({ portes: [porteA({ etat: 'a_preparer', issue: null, decision: null, franchieLe: null }), porteB()], parcours: [{ code: 'idee', etat: 'courant' }, { code: 'porte_a', etat: 'a_venir' }, { code: 'avant_projet', etat: 'a_venir' }, { code: 'porte_b', etat: 'a_venir' }, { code: 'construction', etat: 'a_venir' }, { code: 'livree', etat: 'a_venir' }] })
    const w = await monter()
    expect(w.findAll('section.porte')).toHaveLength(1)
    expect(w.find('button.principal').text()).toBe('Préparer le dossier de porte A')
    roles = ['lecteur']
    const refuse = { proposer: { permis: false, raison: 'role' as const } }
    validation = donnees({ modifiable: false, portes: [porteA(refuse), porteB(refuse)] })
    const l = await monter()
    expect(l.find('button.principal').exists()).toBe(false)
    expect(l.findAll('select')).toHaveLength(0)
    expect(l.findAll('input').every((i) => i.attributes('disabled') !== undefined)).toBe(true)
  })
  it('proposer la décision : issue choisie parmi les issues paramétrées ; refusée au porteur par le serveur', async () => {
    const w = await monter()
    const bouton = w.find('.proposer > button')
    expect(bouton.text()).toBe('Proposer la décision ▾')
    await bouton.trigger('click')
    expect(w.findAll('.proposer [role="menuitem"]').map((o) => o.text())).toEqual(['À fixer par l\'instance', 'Go', 'Go avec réserves', 'Ajourné', 'No-go'])
    await w.findAll('.proposer [role="menuitem"]')[2]?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/proposerPorte', 'POST', { id: 'INI-001', porte: 'b', issue: 'go_reserves' })
    expect(w.text()).toContain('Décision de porte créée en brouillon : DEC-001.')
    roles = ['porteur']
    validation = donnees({ portes: [porteA(), porteB({ proposer: { permis: false, raison: 'role' } })] })
    expect((await monter()).find('.proposer').exists()).toBe(false)
  })
  it('complexité : une ligne quand elle est validée ; sinon proposition de l\'assistant en brouillon, validation humaine', async () => {
    const w = await monter()
    expect(w.find('section.porte dl').text()).toContain('Complexe')
    expect(w.find('section.porte dl').text()).toContain('validée par')
    validation = donnees({ complexite: { valeur: null, proposee: null, validePar: null, choix: ['simple', 'moyenne', 'complexe'] } })
    ecrire.mockResolvedValueOnce({ propose: 'moyenne', justification: 'Deux intégrations.', mode: 'propose' })
    const v = await monter()
    expect(v.text()).toContain('Complexité non renseignée')
    const boutons = v.findAll('form.complexite button')
    await boutons[1]?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/proposerComplexite', 'POST', { id: 'INI-001' })
    expect(v.text()).toContain('Deux intégrations.')
    await v.find('form.complexite').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/validerComplexite', 'POST', { id: 'INI-001', complexite: 'moyenne' })
  })
  it('alertes en phrases sur toute la largeur, un seul bouton « Proposer un arbitrage » ; bas : Décisions, ligne comparable et Séances', async () => {
    const w = await monter()
    expect(w.findAll('li.alerte')).toHaveLength(2)
    const bas = w.find('.bas').text()
    expect(bas).toContain('Décisions')
    expect(bas).toContain('DEC-031')
    expect(bas).toContain('Séances')
    expect(bas).toContain('12/01/2027')
    expect(bas).toContain('Décision comparable')
    expect(bas).toContain('ADR-003')
  })
  it('un refus du serveur s\'affiche avec son message, rien n\'est perdu', async () => {
    ecrire.mockRejectedValueOnce({ data: { code: 'validation', detail: 'avis_deja_demande' }, statusCode: 400 })
    const w = await monter()
    await w.find('section.porte dl button').trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
    expect(w.text()).toContain('Porte B · Lancement')
  })
})
