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
import type { ValidationApi } from '~/utils/validation'
import type { RevuesApi } from '~/api/revues.types'
import { couleurEtatRevue } from '~/utils/revues-engagement'
import { attendu, PERMIS, REFUSE, revueA, revueB, revues as revuesDe } from './revues-fixtures'
import { couleurNiveauAlerte } from '~/utils/statuts'

const i18n = creerI18n()

const donnees = (surcharge: Partial<ValidationApi> = {}): ValidationApi => ({
  initiative: 'INI-001', validation: 'avant_projet', modifiable: true,
  complexite: { valeur: 'complexe', proposee: 'complexe', validePar: 'a.durand', choix: ['simple', 'moyenne', 'complexe'] }, maturiteChiffrage: 'macro',
  parcours: [{ code: 'idee', etat: 'fait' }, { code: 'porte_a', etat: 'fait' }, { code: 'avant_projet', etat: 'courant' }, { code: 'porte_b', etat: 'a_venir' }, { code: 'construction', etat: 'a_venir' }, { code: 'livree', etat: 'a_venir' }],
  alertes: [{ code: 'porte_b_sans_avis', niveau: 'rouge' }, { code: 'chiffrage_non_ferme', niveau: 'orange' }],
  gouvernance: { etape: 'avant_projet', prochaine: { porte: 'b', date: '2027-06-10', jours: 190, pourcent: 50 }, meteo: 'orage', raison: 'alerte_rouge' },
  valeurDeclaree: { valeur: null, comptees: 0, total: 4, decrite: false },
  ...surcharge,
} as ValidationApi)

const monterAvec = (composant: object, props: object) =>
  mount(composant, { props, global: { plugins: [i18n], components: { Carte }, stubs: { IdLink: { props: ['id'], template: '<a class="id">{{ id }}</a>' }, NuxtLink: { template: '<a><slot /></a>' }, Infobulle: { template: '<span><slot /></span>' }, Chargement: true, Erreur: true } } })

describe('utilitaires de validation', () => {
  it('couleurs : revue franchie verte, prévue orange, refusée rouge ; niveau d\'alerte', () => {
    expect(['franchie', 'ajournee', 'refusee', 'prevue', 'a_planifier', 'x'].map((e) => couleurEtatRevue(e as never))).toEqual(['conforme', 'attente', 'ecart', 'attente', 'attente', 'brouillon'])
    expect(['rouge', 'orange', 'x'].map(couleurNiveauAlerte)).toEqual(['ecart', 'attente', 'brouillon'])
  })
})

describe('parcours et alertes', () => {
  it('parcours : six étapes, losanges des portes, étape courante signalée, porte franchie datée', () => {
    const w = monterAvec(ParcoursValidation, { parcours: donnees().parcours, revues: revuesDe([revueA(), revueB()]), maturite: 'macro' })
    const etapes = w.findAll('li.etape')
    expect(etapes).toHaveLength(6)
    expect(etapes.map((e) => e.find('strong').text())).toEqual(['Idée', 'Porte A', 'Avant-projet', 'Porte B', 'Construction', 'Livrée'])
    expect(etapes[2]?.attributes('aria-current')).toBe('step')
    expect(w.findAll('.marque.losange')).toHaveLength(2)
    expect(w.findAll('.marque.losange.plein')).toHaveLength(1)
    expect(etapes[1]?.text()).toContain('Franchie le')
    expect(etapes[1]?.text()).toContain('DEC-031')
    expect(etapes[3]?.text()).toContain('À préparer')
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

describe('onglet Gouvernance (revues d\'engagement)', () => {
  const lire = vi.fn()
  const ecrire = vi.fn<(url: string, methode: string, corps: unknown) => Promise<unknown>>(async () => ({ id: 'DEC-001' }))
  let roles: string[] = ['architecte']
  let validation: ValidationApi
  let revues: RevuesApi
  const AGENDA = [{ typeInstance: 'comite_dsi', portefeuille: null, prochaine: null, seances: [{ id: 'S-1', titre: 'Comité DSI', date: '2027-01-26', statut: 'planifiee', dureeMin: 60, decisions: 0 }] }]
  const DOCUMENTS = { documents: [{ type: 'hld', lien: { url: 'https://x.test/h', libelle: 'HLD', par: 'a', le: '2026-10-01' } }, { type: 'securite', lien: null }], gestes: { documents: true } }
  beforeEach(() => {
    lire.mockReset(); ecrire.mockClear(); roles = ['architecte']; validation = donnees(); revues = revuesDe([revueA(), revueB()])
    lire.mockImplementation(async (url: string) => {
      if (url.endsWith('/validation')) return validation
      if (url === 'initiatives/INI-001/reviews') return revues
      if (url.startsWith('agenda')) return AGENDA
      if (url.endsWith('/mises-en-production')) return DOCUMENTS
      if (url.startsWith('jurisprudence/')) return { cible: { type: 'initiative', id: 'INI-001' }, regles: [], comparables: [] }
      if (url === 'objets/INI-001') return { objet: { id: 'INI-001', lots: [{ id: 'L1', titre: 'Lot un' }, { id: 'L2', titre: 'Lot deux' }] } }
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

  it('lit les revues du serveur ; revue tranchée repliée sur une ligne, revue ouverte dépliée ; ni code RG ; une seule appellation « Design Authority »', async () => {
    const w = await monter()
    expect(lire).toHaveBeenCalledWith('initiatives/INI-001/reviews')
    const repliee = w.find('details.porte--repliee')
    expect(repliee.attributes('open')).toBeUndefined()
    expect(repliee.text()).toContain('Porte A · Opportunité')
    expect(repliee.text()).not.toContain('Porte Porte')
    expect(repliee.text()).toContain('Go le 15/09/2026')
    expect(w.find('section.porte--ouverte').text()).toContain('Porte B · Lancement')
    expect(w.text()).not.toMatch(/RG-|design authority|Jurisprudence|Complexité :/)
    expect(w.text()).toContain('Design Authority')
  })
  it('une porte jamais passée alors que le parcours est plus loin : grisée, sans bouton ; sinon « Préparer » vient du geste du serveur', async () => {
    validation = donnees({ parcours: [{ code: 'idee', etat: 'fait' }, { code: 'porte_a', etat: 'a_venir' }, { code: 'avant_projet', etat: 'fait' }, { code: 'porte_b', etat: 'a_venir' }, { code: 'construction', etat: 'courant' }, { code: 'livree', etat: 'a_venir' }] })
    revues = revuesDe([])
    const w = await monter()
    const a = w.find('[data-testid="porte-a-a-preparer"]')
    expect(a.classes()).toContain('a-preparer--ignoree')
    expect(a.find('button').exists()).toBe(false)
    validation = donnees()
    revues = revuesDe([revueA()])
    const b = (await monter()).find('[data-testid="porte-b-a-preparer"]')
    await b.find('button').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/preparerRevue', 'POST', { id: 'INI-001', type: 'b' })
  })
  it('la séance se choisit dans la liste du serveur, jamais saisie ; aucun champ date libre', async () => {
    const w = await monter()
    expect(w.find('input[type="date"]').exists()).toBe(false)
    const select = w.find('section.porte select')
    expect(select.findAll('option').map((o) => o.text())).toEqual(['Choisir une séance…', 'Comité DSI du 26/01/2027'])
    await select.setValue('S-1')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/modifierRevue', 'POST', { id: 'INI-001', revue: 'REV-B1', seance: 'S-1' })
  })
  it('séance : pas de liste quand le serveur refuse le geste', async () => {
    revues = revuesDe([revueB({ gestes: { ...revueB().gestes, changerSeance: REFUSE('role') } })])
    const w = await monter()
    expect(w.find('.date-gros select').exists()).toBe(false)
  })
  it('attendus : « n sur total », badge « auto » rendu par le serveur ; la case calculée n\'est pas modifiable ; une case libre écrit', async () => {
    const w = await monter()
    const texte = w.find('section.porte').text()
    expect(texte).toContain('Recueil des éléments')
    expect(texte).toContain('2 sur 3')
    expect(texte).toContain('auto')
    const cases = w.findAll('ul.attendus input')
    // Après les attendus du serveur : l'avis préalable et la complexité, deux lignes de lecture (cases non modifiables).
    expect(cases.slice(0, 3).map((c) => (c.element as HTMLInputElement).checked)).toEqual([true, false, true])
    expect(cases[2]?.attributes('disabled')).toBeDefined()
    expect(cases[1]?.attributes('disabled')).toBeUndefined()
    await cases[1]?.setValue(true)
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/renseignerAttenduRevue', 'POST', { id: 'INI-001', revue: 'REV-B1', code: 'hld', statut: 'fourni' })
  })
  it('forcer un attendu : seulement si le serveur le permet, avec un motif', async () => {
    revues = revuesDe([revueB({ attendus: [attendu('hld', 'non_demarre', { forcer: PERMIS })] })])
    const w = await monter()
    await w.find('ul.attendus button').trigger('click')
    await w.find('form.forcer input').setValue('Document reçu par courriel')
    await w.find('form.forcer').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/forcerAttendu', 'POST', { id: 'INI-001', revue: 'REV-B1', code: 'hld', motif: 'Document reçu par courriel' })
  })
  it('avis préalable en une ligne ; « Demander » appelle la commande de la revue et relit', async () => {
    revues = revuesDe([revueA(), revueB({ avisPrealable: { seance: { id: 'S-0', typeInstance: 'design_authority', date: '2027-01-12', statut: 'planifiee', jours: 20 }, etat: 'a_demander', position: 'avant', decision: null } })])
    const w = await monter()
    const ligne = w.find('ul.attendus').text()
    expect(ligne).toContain('Design Authority du 12/01/2027')
    expect(ligne).toContain('avant la porte')
    await w.find('ul.attendus button.completer').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/demanderAvisArchitectureRevue', 'POST', { id: 'INI-001', revue: 'REV-B1' })
    expect(w.text()).toContain('Avis demandé.')
  })
  it('porte B : un seul bouton « Ouvrir un dossier de décision » ; ni menu des issues ni bloc budget (tout se fait dans le dossier)', async () => {
    revues = revuesDe([revueB()])
    const w = await monter()
    expect(w.find('[data-testid="dossier-decision-porte"]').text()).toContain('Ouvrir un dossier de décision')
    expect(w.find('.proposer').exists()).toBe(false)
    expect(w.find('section.porte .gestes').exists()).toBe(false)
  })
  it('« Préparer le dossier » est désactivé avec la raison du serveur (à venir), sans commande', async () => {
    revues = revuesDe([revueB({ type: 'intermediaire' })])
    const w = await monter()
    const bouton = w.find('section.porte .gestes button[data-raison]')
    expect(bouton.text()).toContain('Préparer le dossier de la revue')
    expect(bouton.attributes('aria-disabled')).toBe('true')
    await bouton.trigger('click')
    expect(ecrire).not.toHaveBeenCalled()
  })
  it('lecteur : le serveur refuse les gestes, aucune liste ni case active', async () => {
    roles = ['lecteur']
    const refuse = { modifier: REFUSE('role'), changerSeance: REFUSE('role'), proposerDecision: REFUSE('role'), demanderAvis: REFUSE('role'), issuesProposables: [] }
    revues = revuesDe([revueA(), revueB({ gestes: { ...revueB().gestes, ...refuse } })], { preparer: REFUSE('role') })
    validation = donnees({ modifiable: false })
    const l = await monter()
    expect(l.findAll('section.porte dl select')).toHaveLength(0)
    expect(l.findAll('ul.attendus input').every((i) => i.attributes('disabled') !== undefined)).toBe(true)
  })
  it('proposer la décision : issues annoncées par le serveur, la commande porte la revue', async () => {
    revues = revuesDe([revueB({ type: 'intermediaire' })])
    const w = await monter()
    const bouton = w.find('.proposer > button')
    expect(bouton.text()).toBe('Proposer la décision ▾')
    await bouton.trigger('click')
    expect(w.findAll('.proposer [role="menuitem"]').map((o) => o.text())).toEqual(['À fixer par l\'instance', 'Go', 'Go avec réserves', 'Ajourné', 'No-go'])
    await w.findAll('.proposer [role="menuitem"]')[2]?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/proposerDecisionRevue', 'POST', { id: 'INI-001', revue: 'REV-B1', issue: 'go_reserves' })
    expect(w.text()).toContain('Décision de porte créée en brouillon : DEC-001.')
  })
  it('décision déjà ouverte : « Ouvrir DEC-xxx » remplace le menu', async () => {
    revues = revuesDe([revueB({ type: 'intermediaire', decision: { id: 'DEC-040', statut: 'brouillon', titre: 'Lancement' } })])
    const w = await monter()
    expect(w.find('.proposer').exists()).toBe(false)
    expect(w.find('[data-testid="decision-ouverte"]').text()).toContain('DEC-040')
  })
  it('complexité : une ligne quand elle est validée ; sinon proposition de l\'assistant en brouillon, validation humaine', async () => {
    const w = await monter()
    expect(w.find('ul.attendus').text()).toContain('Complexe')
    expect(w.find('ul.attendus').text()).toContain('validée par')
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
  it('demander une revue intermédiaire : motif et précision envoyés au serveur, périmètre = toute l\'initiative', async () => {
    const w = await monter()
    await w.find('details.demander summary').trigger('click')
    await w.find('details.demander select').setValue('perimetre')
    await w.find('details.demander input').setValue('Ajout du lot L3')
    await w.find('details.demander form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/preparerRevue', 'POST', { id: 'INI-001', type: 'intermediaire', motif: 'perimetre', perimetre: { portee: 'initiative' }, precision: 'Ajout du lot L3' })
  })
  it('alertes en phrases sur toute la largeur ; bas : Décisions et Séances tirées des revues', async () => {
    revues = revuesDe([revueA(), revueB({ seance: { id: 'S-1', typeInstance: 'comite_dsi', date: '2027-01-26', statut: 'planifiee', jours: 40 } })])
    const w = await monter()
    expect(w.findAll('li.alerte')).toHaveLength(2)
    const bas = w.find('.bas').text()
    expect(bas).toContain('Décisions')
    expect(bas).toContain('DEC-031')
    expect(bas).toContain('Séances')
    expect(bas).toContain('26/01/2027')
  })
  it('un refus du serveur s\'affiche avec son message, rien n\'est perdu', async () => {
    ecrire.mockRejectedValueOnce({ data: { code: 'validation', detail: 'avis_deja_demande' }, statusCode: 400 })
    const w = await monter()
    await w.find('ul.attendus button.completer').trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
    expect(w.text()).toContain('Porte B · Lancement')
  })
})
