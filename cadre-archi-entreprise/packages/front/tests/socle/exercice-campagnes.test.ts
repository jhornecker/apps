import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ExerciceCampagnes from '~/components/budget/exercice/ExerciceCampagnes.vue'
import GrapheAtterrissage from '~/components/budget/exercice/GrapheAtterrissage.vue'
import { creerI18n } from '~/i18n/options'
import {
  choixDePeriode, estTypeOuverture, geometrieGraphe, lignesCampagnes, parametresOuverture, placeDansFrise, requeteApercu, sensEcartCampagne,
  type ApercuOuvertureApi, type SynthesesCampagnesApi,
} from '~/utils/exercice-campagnes'
import { exercice2027 } from './budget-fixtures'

// Écran « Exercice et campagnes » (UX-E04-F16) : tout vient de `listerSynthesesCampagnes` et de l'aperçu d'ouverture ; le front range et formate.
const K = 1_000
const i18n = creerI18n()
const global = { plugins: [i18n], stubs: { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } }
const net = (t: string): string => t.replace(/[\u00a0\u202f]/g, ' ')
const libelle = (code: string): string => ({ digital: 'Digital', data: 'Data', socle: 'Socle' })[code] ?? code

const syntheses = (surcharge: Partial<SynthesesCampagnesApi> = {}): SynthesesCampagnesApi => ({
  exercice: 'EXE-2027',
  disponible: 2_205 * K,
  budget: { disponible: 2_205 * K, enveloppes: 0, retenu: 0, projete: 0, arbitre: 0, ecart: { etat: 'dedans', depassement: 0, reste: 2_205 * K }, portefeuilles: [], portefeuillesEnDepassement: 0, nonRetenues: 0, entete: { initiatives: 0, enveloppe: null, engage: 0, projete: 0, atterrissage: 0, ecart: null } },
  campagnes: [
    { campagne: 'EXE-2027-A', periode: 'annuelle', nature: 'annuelle', etat: 'en_cours', trimestres: ['2027-T1', '2027-T2', '2027-T3', '2027-T4'], base: 2_205 * K, retenu: 1_900 * K, ecart: -305 * K,
      annuelle: { retenu: 1_200 * K, projete: 700 * K, resteAAffecter: 305 * K }, portefeuilles: [] },
    { campagne: 'EXE-2027-T1', periode: 't1', nature: 'periode', etat: 'cloturee', trimestres: ['2027-T1'], base: 500 * K, retenu: 650 * K, ecart: 150 * K, annuelle: null,
      portefeuilles: [{ portefeuille: 'digital', enveloppe: 1_000 * K, passe: 0, base: 500 * K, retenu: 650 * K, ecart: 150 * K }] },
    { campagne: 'EXE-2027-T2', periode: 't2', nature: 'periode', etat: 'en_cours', trimestres: ['2027-T2'], base: 120 * K, retenu: 100 * K, ecart: -20 * K, annuelle: null,
      portefeuilles: [{ portefeuille: 'digital', enveloppe: 1_000 * K, passe: 650 * K, base: 120 * K, retenu: 100 * K, ecart: -20 * K }] },
  ],
  atterrissage: { disponible: 2_205 * K, engage: 750 * K, restant: 1_400 * K, sansEnveloppe: 0, reserve: 305 * K, reserveComptee: 305 * K, total: 2_455 * K, ecart: 250 * K, ecartPart: 0.1134, projection: 1_900 * K },
  aOuvrir: [{ campagne: 'EXE-2027-T3', periode: 't3', trimestres: ['2027-T3'], portefeuilles: [{ portefeuille: 'digital', base: 125 * K }], base: 125 * K }],
  portefeuilles: [
    { portefeuille: 'digital', enveloppe: 1_000 * K, campagne: 'EXE-2027-T2', periode: 't2', base: 120 * K, retenu: 750 * K, ecart: 630 * K, projete: 400 * K, atterrissage: 1_100 * K, ecartAtterrissage: 100 * K },
    { portefeuille: 'data', enveloppe: 900 * K, campagne: null, periode: null, base: null, retenu: 0, ecart: null, projete: 300 * K, atterrissage: 1_050 * K, ecartAtterrissage: 150 * K },
  ],
  dernierTraite: 2,
  ordre: ['EXE-2027-A', 'EXE-2027-T1', 'EXE-2027-T2', 'EXE-2027-T3'],
  ...surcharge,
})
const apercu = (surcharge: Partial<ApercuOuvertureApi> = {}): ApercuOuvertureApi => ({
  campagne: 'EXE-2027-T3', periode: 't3', trimestres: ['2027-T3'], proposes: ['digital'], portefeuilles: ['digital'], enveloppes: 1_000 * K, passe: 750 * K, base: 125 * K,
  mois: 3, moisRestants: 6, disponible: 2_205 * K, conflit: null, ...surcharge,
})

const montes: { unmount: () => void }[] = []
afterEach(() => {
  for (const w of montes.splice(0)) w.unmount()
  document.body.innerHTML = ''
})
const installer = (s: SynthesesCampagnesApi, a: (url: string) => ApercuOuvertureApi = () => apercu()) => {
  const lire = vi.fn(async (url: string): Promise<unknown> => (url.includes('apercu-ouverture') ? a(url) : url.startsWith('equipes/ecart') ? { trimestre: '2027-T1', portefeuilles: [], horsTrimestre: [] } : s))
  const ecrire = vi.fn(async (...appel: unknown[]): Promise<unknown> => {
    void appel
    return { campagne: 'EXE-2027-T3' }
  })
  vi.stubGlobal('useApi', () => ({ lire, ecrire }))
  return { lire, ecrire }
}
const monter = async (modifiable = true) => {
  const w = mount(ExerciceCampagnes, { props: { lecture: exercice2027({ capacite: false, modifiable }), annee: 2027, modifiable, libelle }, global, attachTo: document.body })
  montes.push(w)
  await flushPromises()
  return w
}

describe('utils/exercice-campagnes', () => {
  it('range les campagnes et les périodes prévues dans l\'ordre du serveur', () => {
    expect(lignesCampagnes(syntheses({ ordre: ['EXE-2027-T3', 'EXE-2027-A', 'EXE-2027-T2', 'EXE-2027-T1'] })).map((x) => x.periode)).toEqual(['t3', 'annuelle', 't2', 't1'])
    const l = lignesCampagnes(syntheses())
    expect(l.map((x) => [x.periode, x.etat])).toEqual([['annuelle', 'en_cours'], ['t1', 'cloturee'], ['t2', 'en_cours'], ['t3', 'prevue']])
    expect(l[0]?.ecart).toBeNull()
    expect(l[0]?.resteAAffecter).toBe(305 * K)
    expect(l[3]?.retenu).toBeNull()
    expect(l[3]?.bases).toEqual({ digital: 125 * K })
  })
  it('place une campagne dans la frise de douze mois', () => {
    const ex = ['2027-T1', '2027-T2', '2027-T3', '2027-T4']
    expect(placeDansFrise(['2027-T3', '2027-T4'], ex)).toEqual({ debut: 6, duree: 6 })
    expect(placeDansFrise(['2027-T1'], ex)).toEqual({ debut: 0, duree: 3 })
  })
  it('traduit un choix du dialogue en paramètres et en requête d\'aperçu', () => {
    expect(parametresOuverture('semestre', 3)).toEqual({ nature: 'periode', debut: 3, dureeTrimestres: 2 })
    expect(parametresOuverture('annuelle', 2)).toEqual({ nature: 'annuelle', debut: 1, dureeTrimestres: 4 })
    expect(choixDePeriode('s2')).toEqual({ type: 'semestre', debut: 3 })
    expect(choixDePeriode('t4')).toEqual({ type: 'trimestre', debut: 4 })
    expect(requeteApercu('trimestre', 3, null)).toBe('nature=periode&debut=3&duree=1')
    expect(requeteApercu('trimestre', 3, ['digital', 'data'])).toContain('portefeuilles=digital%2Cdata')
  })
  it('géométrie du graphe : la fin du trait plein suit le dernier trimestre traité', () => {
    const g = geometrieGraphe(2_000, 2_400, 2)
    expect(g.fin).toBe(6)
    expect(g.x(0)).toBe(g.gauche)
    expect(g.x(12)).toBe(g.largeur - g.droite)
    expect(g.y(0)).toBe(g.bas)
    expect(g.y(2_400)).toBeLessThan(g.y(2_000))
  })
  it('type du dialogue et sens d\'un écart', () => {
    expect([estTypeOuverture('semestre'), estTypeOuverture('mois')]).toEqual([true, false])
    expect([sensEcartCampagne(10), sensEcartCampagne(-1), sensEcartCampagne(0), sensEcartCampagne(null)]).toEqual(['depasse', 'sous', 'nul', 'nul'])
  })
})

describe('ExerciceCampagnes', () => {
  it('lit les synthèses de l\'exercice et affiche cartouche, frise, campagnes, atterrissage et portefeuilles', async () => {
    const { lire } = installer(syntheses())
    const w = await monter()
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2027/syntheses-campagnes')
    for (const id of ['cartouche-campagnes', 'frise', 'tableau-campagnes', 'carte-atterrissage', 'portefeuilles-exercice']) expect(w.find(`[data-testid="${id}"]`).exists()).toBe(true)
    const t = net(w.text())
    expect(t).toContain('Campagne annuelle 2027')
    expect(t).toContain('reste 305')
    expect(t).toContain('dépassement 150')
    expect(t).toContain('dépassement 250 · 11 %')
    expect(t).toContain('Campagnes de l\'exercice')
    expect(t).toContain('la campagne annuelle couvre l\'année')
    expect(t).toContain('reste 20')
    expect(t).toContain('Réserve non affectée')
    expect(t).toContain('Digital')
    expect(t.split('enveloppe − passé, au prorata')).toHaveLength(2) // T2 seulement : ni l'annuelle, ni T1 (début d'exercice), ni la prévue T3
  })

  it('gestes : Arbitrer et Projeter mènent à la grille, Clôturer et Voir la clôture à l\'étape Clôturer (L11), Ouvrir sur une période prévue', async () => {
    installer(syntheses())
    const w = await monter()
    const tableau = w.get('[data-testid="tableau-campagnes"]')
    const liens = tableau.findAll('a.bouton.principal')
    expect(liens.map((l) => l.text())).toEqual(['Projeter', 'Arbitrer'])
    expect(liens.map((l) => l.attributes('href'))).toEqual(['/budget?exercice=EXE-2027&etape=arbitrage&campagne=EXE-2027-A&vue=grille', '/budget?exercice=EXE-2027&etape=arbitrage&campagne=EXE-2027-T2&vue=grille'])
    const cloture = tableau.findAll('a[data-cloturer], a[data-voir-cloture]')
    expect(cloture.map((b) => b.text())).toEqual(['Clôturer', 'Voir la clôture', 'Clôturer'])
    expect(cloture.map((b) => b.attributes('href'))).toEqual(['A', 'T1', 'T2'].map((c) => `/budget?exercice=EXE-2027&etape=cloture&campagne=EXE-2027-${c}`))
    expect(tableau.find('button[disabled]').exists()).toBe(false)
    expect(tableau.find('[data-ouvrir="t3"]').exists()).toBe(true)
    const frise = w.get('[data-testid="frise"]')
    expect(frise.get('[data-portefeuille="digital"] [data-campagne="EXE-2027-T2"]').text()).toBe('T2 · base 120')
    expect(frise.get('[data-campagne="EXE-2027-T2"]').attributes('href')).toBe('/budget?exercice=EXE-2027&etape=arbitrage&campagne=EXE-2027-T2&vue=grille')
    expect(frise.get('[data-campagne="EXE-2027-T1"]').element.tagName).toBe('SPAN')
  })

  it('le graphe trace le retenu en trait plein jusqu\'au dernier trimestre traité, puis la projection en pointillé', () => {
    const w = mount(GrapheAtterrissage, { props: { annee: 2027, debutMois: 1, disponible: 2_000 * K, engage: 750 * K, total: 2_400 * K, ecart: 400 * K, dernierTraite: 2 }, global })
    const g = geometrieGraphe(2_000 * K, 2_400 * K, 2)
    expect(w.get('[data-testid="graphe-reel"]').attributes('points')).toBe(`${g.x(0)},${g.y(0)} ${g.x(6)},${g.y(750 * K)}`)
    expect(w.get('[data-testid="graphe-projection"]').attributes('points')).toBe(`${g.x(6)},${g.y(750 * K)} ${g.x(12)},${g.y(2_400 * K)}`)
    expect(w.html()).not.toContain('style=')
    const sans = mount(GrapheAtterrissage, { props: { annee: 2027, debutMois: 1, disponible: 2_000 * K, engage: 0, total: 2_100 * K, ecart: 100 * K, dernierTraite: 0 }, global })
    expect(sans.find('[data-testid="graphe-reel"]').exists()).toBe(false)
  })

  it('tri (RG-VEX-08) : les portefeuilles se trient, la réserve et la ligne « Exercice » restent en bas', async () => {
    installer(syntheses())
    const w = await monter()
    const carte = w.get('[data-testid="portefeuilles-exercice"]')
    const bouton = () => carte.findAll('th[scope="col"] button').find((x) => x.text().startsWith('Atterrissage'))
    await bouton()?.trigger('click')
    expect(carte.findAll('table').slice(0, 1).flatMap((tb) => tb.findAll('tbody th')).map((x) => x.text())).toEqual(['Data', 'Digital', 'Réserve non affectée', 'Exercice'])
    await bouton()?.trigger('click')
    expect(carte.findAll('table').slice(0, 1).flatMap((tb) => tb.findAll('tbody th')).map((x) => x.text())).toEqual(['Digital', 'Data', 'Réserve non affectée', 'Exercice'])
  })

  it('stylo par portefeuille : proposé quand le serveur permet la saisie, il mène aux paramètres ; absent en lecture seule', async () => {
    installer(syntheses())
    const w = await monter(true)
    const bouton = w.get('[data-testid="portefeuilles-exercice"] [data-testid="modifier-digital"]')
    expect(bouton.attributes('aria-label')).toContain('Digital')
    await bouton.trigger('click')
    expect(w.emitted('modifier')?.[0]).toEqual(['digital'])
    installer(syntheses())
    const lecture = await monter(false)
    expect(lecture.find('[data-testid="modifier-digital"]').exists()).toBe(false)
  })

  it('accessibilité : équivalent textuel de la frise (base par portefeuille), graphe décrit par le détail du calcul', async () => {
    installer(syntheses())
    const w = await monter()
    const eq = net(w.get('[data-testid="frise-equivalent"]').text())
    expect(eq).toContain('Digital : T1 (clôturée, base 500 k€) ; T2 (en cours, base 120 k€) ; T3 (prévue, base 125 k€)')
    expect(eq).toContain('Data : aucune campagne de période')
    const svg = w.get('[data-testid="graphe-atterrissage"] svg')
    const id = svg.attributes('aria-describedby')
    expect(id).toBeTruthy()
    const description = net(document.getElementById(String(id))?.textContent ?? '')
    expect(description).toContain('Retenu jusqu\'à la fin de T2, dernier trimestre traité')
    expect(description).toContain('Écart projeté')
  })

  it('dialogue : changer de type re-pré-coche les portefeuilles proposés par le serveur pour ce type ; l\'annuelle porte tous les portefeuilles', async () => {
    const proposes: Record<string, string[]> = { '1': ['digital'], '2': ['data'] }
    const { lire } = installer(syntheses(), (url) => {
      const q = new URL(url, 'http://x').searchParams
      if (q.get('nature') === 'annuelle') return apercu({ campagne: 'EXE-2027-A', periode: 'annuelle', portefeuilles: [], proposes: [], base: 2_205 * K, conflit: { code: 'annuelle_existante', campagne: 'EXE-2027-A', portefeuille: null } })
      const p = q.get('portefeuilles')?.split(',') ?? proposes[q.get('duree') ?? '1'] ?? []
      return apercu({ portefeuilles: p, proposes: proposes[q.get('duree') ?? '1'] ?? [] })
    })
    const w = await monter()
    await w.get('[data-ouvrir="t3"]').trigger('click')
    await flushPromises()
    const dlg = () => document.body.querySelector('[data-testid="dialogue-ouvrir-campagne"]')
    const coches = () => [...(dlg()?.querySelectorAll<HTMLInputElement>('[data-portefeuille]') ?? [])].filter((x) => x.checked).map((x) => x.dataset['portefeuille'])
    expect(coches()).toEqual(['digital'])
    // On décoche, puis on change de type : la proposition du serveur pour un semestre remplace le choix manuel.
    ;(dlg()?.querySelector('[data-portefeuille="digital"]') as HTMLInputElement).click()
    await flushPromises()
    expect(coches()).toEqual([])
    const segment = (libelle: string) => [...(dlg()?.querySelectorAll<HTMLButtonElement>('button') ?? [])].find((b) => b.textContent?.trim() === libelle)
    segment('Semestre')?.click()
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2027/apercu-ouverture?nature=periode&debut=3&duree=2')
    expect(coches()).toEqual(['data'])
    segment('Trimestre')?.click()
    await flushPromises()
    expect(coches()).toEqual(['digital'])
    segment('Annuelle')?.click()
    await flushPromises()
    expect(dlg()?.querySelector('[data-portefeuille]')).toBeNull()
    expect(net(dlg()?.querySelector('[data-testid="tous-portefeuilles"]')?.textContent ?? '')).toContain('Tous les portefeuilles (projection)')
    const calcul = net(dlg()?.querySelector('[data-testid="calcul-base"]')?.textContent ?? '')
    expect(calcul).toContain('Disponible de l\'exercice')
    expect(calcul).toContain('Base de la projection')
    expect(net(dlg()?.querySelector('[data-testid="conflit-ouverture"]')?.textContent ?? '')).toContain('La campagne annuelle est déjà ouverte.')
    expect((dlg()?.querySelector('[data-testid="confirmer-ouverture"]') as HTMLButtonElement).disabled).toBe(true)
  })

  it('sans droit d\'écriture : ni « + Ouvrir une campagne » ni « Ouvrir »', async () => {
    installer(syntheses())
    const w = await monter(false)
    expect(w.find('[data-testid="ouvrir-campagne"]').exists()).toBe(false)
    expect(w.find('[data-ouvrir]').exists()).toBe(false)
  })

  it('dialogue : pré-coche les portefeuilles proposés, affiche le calcul du serveur, puis ouvre la campagne', async () => {
    const { lire, ecrire } = installer(syntheses())
    const w = await monter()
    await w.get('[data-ouvrir="t3"]').trigger('click')
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2027/apercu-ouverture?nature=periode&debut=3&duree=1')
    const dlg = document.body.querySelector('[data-testid="dialogue-ouvrir-campagne"]')
    expect(dlg).not.toBeNull()
    expect((dlg?.querySelector('[data-portefeuille="digital"]') as HTMLInputElement).checked).toBe(true)
    expect((dlg?.querySelector('[data-portefeuille="data"]') as HTMLInputElement).checked).toBe(false)
    expect(net(document.body.querySelector('[data-testid="calcul-base"]')?.textContent ?? '')).toContain('125')
    // le pré-cochage ne relance pas l'aperçu
    expect(lire.mock.calls.filter(([u]) => String(u).includes('apercu-ouverture'))).toHaveLength(1)
    ;(document.body.querySelector('[data-testid="confirmer-ouverture"]') as HTMLButtonElement).click()
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/ouvrirCampagne', 'POST', { exercice: 'EXE-2027', empreinte: 'emp-exe', nature: 'periode', debut: 3, dureeTrimestres: 1, portefeuilles: ['digital'] })
    expect(w.emitted('change')?.[0]).toEqual(['Campagne EXE-2027-T3 ouverte.'])
  })

  it('dialogue : un conflit rendu par le serveur s\'affiche et empêche d\'ouvrir', async () => {
    installer(syntheses(), () => apercu({ conflit: { code: 'chevauchement_campagne', campagne: 'EXE-2027-S2', portefeuille: 'digital' } }))
    const w = await monter()
    await w.get('[data-testid="ouvrir-campagne"]').trigger('click')
    await flushPromises()
    expect(net(document.body.querySelector('[data-testid="conflit-ouverture"]')?.textContent ?? '')).toContain('Le portefeuille Digital a déjà une campagne ouverte')
    expect((document.body.querySelector('[data-testid="confirmer-ouverture"]') as HTMLButtonElement).disabled).toBe(true)
  })
})
