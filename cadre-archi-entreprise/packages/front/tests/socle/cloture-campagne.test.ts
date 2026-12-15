import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EtapeCloturer from '~/components/budget/campagne/EtapeCloturer.vue'
import { creerI18n } from '~/i18n/options'
import type { ApercuClotureApi } from '~/utils/cloture-campagne'
import { corpsCloture, corpsRevue } from '~/utils/cloture-campagne'
import { trierAvecFixes } from '~/utils/tableau'
import { LIBELLES_PORTEFEUILLES } from './budget-fixtures'
import { apercuClotureAnnuelle, apercuClotureT1, ligneResteAFaire } from './cloture-fixtures'

// Étape « 3 · Clôturer » (UX-E04-F19) : mise en forme de l'aperçu servi, commandes envoyées telles que le serveur les attend.
const global = {
  plugins: [creerI18n()],
  stubs: { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' }, ReferenceRecherche: { props: ['modelValue', 'id'], emits: ['update:modelValue'], template: '<input :id="id" data-testid="seance" :value="modelValue">' } },
}
const libelle = (c: string): string => LIBELLES_PORTEFEUILLES[c] ?? c
const net = (t: string): string => t.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim()
const cellules = (r: { findAll: (s: string) => { text: () => string }[] }): string => r.findAll('th, td').map((c) => net(c.text())).join(' ')

const installer = (apercu: ApercuClotureApi, reponses: Record<string, unknown> = {}) => {
  const ecritures: { chemin: string; corps: unknown }[] = []
  const lire = vi.fn(async (chemin: string): Promise<unknown> => {
    if (chemin.endsWith('/cloture')) return apercu
    throw new Error(`lecture inattendue : ${chemin}`)
  })
  const ecrire = vi.fn(async (chemin: string, _m: string, corps?: unknown): Promise<unknown> => {
    ecritures.push({ chemin, corps })
    return reponses[chemin] ?? {}
  })
  vi.stubGlobal('useApi', () => ({ lire, ecrire }))
  return { lire, ecritures }
}
const monter = async (apercu: ApercuClotureApi, reponses: Record<string, unknown> = {}) => {
  const api = installer(apercu, reponses)
  const annuelle = apercu.synthese.nature === 'annuelle'
  const w = mount(EtapeCloturer, {
    props: { campagne: apercu.synthese.campagne, exercice: 'EXE-2027', annee: 2027, nom: annuelle ? 'Campagne annuelle 2027' : 'Campagne T1 2027', court: annuelle ? 'Annuelle' : 'T1', portee: annuelle ? 'tous les portefeuilles' : 'Digital, Data', libelle, version: 0 },
    global, attachTo: document.body,
  })
  await flushPromises()
  return { w, ...api }
}
beforeEach(() => {
  vi.stubGlobal('useState', (_c: string, init: () => unknown) => ref(init()))
  document.body.innerHTML = ''
})

describe('utils de la clôture', () => {
  it('corpsCloture omet la séance et le motif vides ; corpsRevue part de l\'aperçu et applique le changement', () => {
    expect(corpsCloture({ campagne: 'EXE-2027-T1' }, 'e', 'Titre', '', '  ')).toEqual({ campagne: 'EXE-2027-T1', empreinte: 'e', titre: 'Titre' })
    expect(corpsCloture({ exercice: 'EXE-2027' }, 'e', 'Titre', 'INS-004', ' motif ')).toEqual({ exercice: 'EXE-2027', empreinte: 'e', titre: 'Titre', seance: 'INS-004', motif: 'motif' })
    expect(corpsRevue(ligneResteAFaire(), 'EXE-2027', 'EXE-2027-T1', { featuresLivreesPct: 40 })).toEqual({
      id: 'INI-004', empreinte: 'emp-INI-004', exercice: 'EXE-2027', campagne: 'EXE-2027-T1', resteAFaire: 400_000, dureeRestante: 2, featuresLivreesPct: 40,
    })
    expect(corpsRevue(ligneResteAFaire({ apercu: null }), 'EXE-2027', 'EXE-2027-T1', {})).toBeNull()
  })
  it('trierAvecFixes : les lignes fixes restent en bas, dans leur ordre', () => {
    const lignes = [{ n: 2, f: false }, { n: 9, f: true }, { n: 1, f: false }, { n: 0, f: true }]
    expect(trierAvecFixes(lignes, { cle: 'n', sens: 'asc' }, (l) => l.f).map((l) => l.n)).toEqual([1, 2, 9, 0])
    expect(trierAvecFixes(lignes, null, (l) => l.f).map((l) => l.n)).toEqual([2, 1, 9, 0])
  })
})

describe('EtapeCloturer : campagne de période', () => {
  it('lit l\'aperçu ; bilan par portefeuille, la période en bas, l\'écart positif en rouge ; effets ; reste à faire ; et après', async () => {
    const { w, lire } = await monter(apercuClotureT1())
    expect(lire).toHaveBeenCalledWith('budget/campagnes/EXE-2027-T1/cloture')
    const bilan = w.get('[data-testid="cloture-bilan"]')
    expect(bilan.findAll('tbody tr').map(cellules)).toEqual(['Digital 300 340 +40', 'Data 200 180 −20', 'T1 500 520 +20'])
    expect(bilan.findAll('.depasse')).toHaveLength(2)
    expect(net(bilan.text())).not.toContain('figé à l\'image figée finale')
    expect(w.findAll('[data-testid="cloture-acte"] ol li')).toHaveLength(5)
    expect(net(w.get('[data-testid="cloture-acte"]').text())).toContain('Projection après T1')
    const reste = net(w.get('[data-testid="cloture-reste"] tbody tr').text())
    expect(reste).toContain('INI-004')
    expect(reste).toContain('600')
    expect(reste).toContain('200 33 %')
    expect(reste).toContain('=')
    expect((w.get('[data-reste="INI-004"]').element as HTMLInputElement).value).toBe('400000')
    const apres = net(w.get('[data-testid="cloture-apres"]').text())
    expect(apres).toContain('Et après : Campagne T2 2027')
    expect(apres).toContain('327')
    expect(apres).toContain('+127')
    expect(w.find('[data-testid="apres-depasse"]').exists()).toBe(false)
    expect(w.get('[data-testid="ouvrir-suivante"]').attributes('href')).toBe('/budget')
  })

  it('« Clôturer et acter » envoie cloturerCampagne (empreinte, titre composé, motif), relit l\'aperçu et prévient la page', async () => {
    const { w, ecritures, lire } = await monter(apercuClotureT1())
    await w.get('[data-testid="cloture-motif"]').setValue('Portail avancé à la demande du comité')
    const lectures = lire.mock.calls.length
    await w.get('[data-testid="cloturer"]').trigger('click')
    await flushPromises()
    expect(ecritures).toEqual([{ chemin: 'commandes/cloturerCampagne', corps: { campagne: 'EXE-2027-T1', empreinte: 'emp-EXE-2027', titre: 'Arbitrage budgétaire : clôture Campagne T1 2027', motif: 'Portail avancé à la demande du comité' } }])
    expect(lire.mock.calls.length).toBe(lectures + 1)
    expect(w.emitted('modifie')).toHaveLength(1)
  })

  it('créer la réunion d\'un geste (planifierRevue, date modifiable) ; la décision y est rattachée', async () => {
    const { w, ecritures } = await monter(apercuClotureT1(), { 'commandes/planifierRevue': { id: 'INS-012' } })
    await w.get('[data-testid="cloture-date"]').setValue('2027-03-28')
    expect(net(w.get('[data-testid="creer-seance"]').text())).toBe('+ Créer « Comité d\'arbitrage budgétaire du 28/03/2027 »')
    await w.get('[data-testid="creer-seance"]').trigger('click')
    await flushPromises()
    expect(ecritures[0]).toEqual({ chemin: 'commandes/planifierRevue', corps: { typeInstance: 'comite_dsi', date: '2027-03-28', dureeMin: 60, titre: 'Comité d\'arbitrage budgétaire du 28/03/2027' } })
    expect(w.text()).toContain('Réunion créée : INS-012')
    await w.get('[data-testid="cloturer"]').trigger('click')
    await flushPromises()
    expect(ecritures[1]?.corps).toEqual(expect.objectContaining({ seance: 'INS-012' }))
  })

  it('chaque changement du reste à faire est une revue (reviserResteAFaire, en euros), puis l\'aperçu est relu', async () => {
    const { w, ecritures, lire } = await monter(apercuClotureT1())
    const lectures = lire.mock.calls.length
    await w.get('[data-duree="INI-004"]').setValue('3')
    await flushPromises()
    const reste = w.get('[data-reste="INI-004"]')
    ;(reste.element as HTMLInputElement).value = '450000'
    await reste.trigger('change')
    await flushPromises()
    expect(ecritures.map((e) => e.corps)).toEqual([
      { id: 'INI-004', empreinte: 'emp-INI-004', exercice: 'EXE-2027', campagne: 'EXE-2027-T1', resteAFaire: 400_000, dureeRestante: 3, featuresLivreesPct: null },
      { id: 'INI-004', empreinte: 'emp-INI-004', exercice: 'EXE-2027', campagne: 'EXE-2027-T1', resteAFaire: 450_000, dureeRestante: 2, featuresLivreesPct: null },
    ])
    expect(lire.mock.calls.length).toBe(lectures + 2)
    expect(w.get('[data-duree="INI-004"]').findAll('option').map((o) => o.text())[1]).toBe('2 trim. (plan)')
    expect(w.get('[data-testid="cloture-reste"] a').attributes('target')).toBe('_blank')
  })

  it('sans le droit annoncé par le serveur : « Clôturer et acter » est grisé ; une ligne non modifiable ne se saisit pas', async () => {
    const apercu = apercuClotureT1({ cloturer: false })
    const { w } = await monter({ ...apercu, aRevoir: [ligneResteAFaire({ modifiable: false })] })
    expect(w.get('[data-testid="cloturer"]').attributes('disabled')).toBeDefined()
    expect(w.get('[data-reste="INI-004"]').attributes('disabled')).toBeDefined()
  })

  it('clôturée : bilan figé à l\'image figée finale, plus de bouton ni de réunion, la décision et le snapshot nommés', async () => {
    const { w } = await monter(apercuClotureT1({ cloturee: true }))
    expect(net(w.get('[data-testid="cloture-bilan"]').text())).toContain('figé à l\'image figée finale')
    expect(w.find('[data-testid="cloturer"]').exists()).toBe(false)
    expect(w.find('[data-testid="creer-seance"]').exists()).toBe(false)
    expect(w.get('[data-testid="cloture-motif"]').attributes('disabled')).toBeDefined()
    expect(net(w.get('[data-testid="cloture-faite"]').text())).toContain('DEC-040')
    expect(w.get('[data-testid="cloture-faite"] a[href="/fiches/DEC-040"]').text()).toBe('DEC-040')
    expect(w.get('[data-testid="cloture-faite"]').text()).toContain('CLI-012')
    expect(w.get('[data-testid="cloture-faite"]').text()).not.toContain('séance')
    const avecSeance = apercuClotureT1({ cloturee: true })
    const { w: w2 } = await monter({ ...avecSeance, cloture: avecSeance.cloture && { ...avecSeance.cloture, seance: 'INS-01' } })
    expect(w2.get('[data-testid="cloture-faite"] a[href="/fiches/INS-01"]').text()).toBe('INS-01')
  })

  it('date de la séance : la date locale du jour, pas la date UTC (audit L11)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2027, 2, 28, 23, 30))
    try {
      const { w } = await monter(apercuClotureT1())
      expect((w.get('[data-testid="cloture-date"]').element as HTMLInputElement).value).toBe('2027-03-28')
    } finally {
      vi.useRealTimers()
    }
  })

  it('« Et après » (M6) : le dépassement chiffré par le serveur', async () => {
    const apercu = apercuClotureT1()
    const { w } = await monter({ ...apercu, etApres: apercu.etApres && { ...apercu.etApres, dejaPris: 400_000, marge: -73_333, depasse: true, depassement: 73_333 } })
    expect(net(w.get('[data-testid="apres-depasse"]').text())).toBe('Ça dépasse de 73 k€ avant toute nouvelle initiative.')
  })

  it('reste à faire : une saisie refusée revient à la valeur du serveur ; le tableau se trie', async () => {
    const { w, ecritures } = await monter(apercuClotureT1({}), {})
    const reste = w.get('[data-reste="INI-004"]')
    ;(reste.element as HTMLInputElement).value = '-5'
    await reste.trigger('change')
    await flushPromises()
    expect(ecritures).toHaveLength(0)
    expect((w.get('[data-reste="INI-004"]').element as HTMLInputElement).value).toBe('400000')
    expect(w.findAll('[data-testid="cloture-reste"] th button').length).toBeGreaterThan(5)
  })

  it('« Revenir à l\'arbitrage » est annoncé à la page', async () => {
    const { w } = await monter(apercuClotureT1())
    await w.get('[data-testid="revenir"]').trigger('click')
    expect(w.emitted('revenir')).toHaveLength(1)
  })
})

describe('EtapeCloturer : campagne annuelle', () => {
  it('bilan provisoire de l\'exercice, réserve et exercice en bas ; périodes ; à clôturer d\'abord ; jamais ouvertes ; bouton grisé', async () => {
    const { w } = await monter(apercuClotureAnnuelle())
    const bilan = w.get('[data-testid="cloture-bilan-exercice"]')
    expect(net(bilan.text())).toContain('provisoire')
    const entetes = bilan.findAll('[data-testid="entete-budget"]').map((e) => e.findAll(':scope > strong, :scope > span:not(.extra), :scope > b').map((x) => net(x.text())).join(' '))
    expect(entetes).toEqual([
      'Digital 4 initiatives enveloppe 900 k€ engagé 800 k€ projeté 240 k€ atterrissage 1 040 k€ dépassement 140 k€ à l\'atterrissage',
      'Data 2 initiatives enveloppe 600 k€ engagé 400 k€ projeté 185 k€ atterrissage 585 k€ reste 15 k€ à l\'atterrissage',
      'Réserve non affectée enveloppe 705 k€ engagé 0 k€ projeté 0 k€ atterrissage 705 k€ reste 0 k€ à l\'atterrissage',
      'Exercice 6 initiatives enveloppe 2 205 k€ engagé 1 200 k€ projeté 425 k€ atterrissage 2 330 k€ dépassement 125 k€ à l\'atterrissage',
    ])
    const lignes = bilan.findAll('tbody tr').map(cellules)
    expect(lignes[0]).toBe('Campagne T1 2027 Digital, Data en cours à définir à définir')
    expect(bilan.findAll('table').at(0)?.findAll('th button').map((b) => net(b.text()))).toEqual(['Campagne de période', 'Portée', 'État', 'Projection tracée à sa clôture', 'Atterrissage alors'])
    expect(net(w.get('[data-testid="cloture-restent"]').text())).toBe('Se clôture en fin d\'exercice : 1 campagne de période à clôturer d\'abord (T1).')
    expect(net(w.get('[data-testid="cloture-jamais"]').text())).toContain('Jamais ouvertes (T2, T3, T4)')
    expect(w.get('[data-testid="cloturer"]').text()).toBe('Clôturer l\'exercice 2027')
    expect(w.get('[data-testid="cloturer"]').attributes('disabled')).toBeDefined()
    expect(w.find('[data-testid="cloture-reste"]').exists()).toBe(false)
    expect(w.find('[data-testid="cloture-apres"]').exists()).toBe(false)
  })

  it('quand le serveur le permet : cloturerExercice avec l\'empreinte et le titre de l\'exercice', async () => {
    const apercu = apercuClotureAnnuelle()
    const { w, ecritures } = await monter({ ...apercu, droits: { cloturer: true, creerSeance: false }, annuelle: apercu.annuelle && { ...apercu.annuelle, enCours: [], definitif: true } })
    expect(w.find('[data-testid="creer-seance"]').exists()).toBe(false)
    await w.get('[data-testid="cloturer"]').trigger('click')
    await flushPromises()
    expect(ecritures).toEqual([{ chemin: 'commandes/cloturerExercice', corps: { exercice: 'EXE-2027', empreinte: 'emp-EXE-2027', titre: 'Arbitrage budgétaire : clôture de l\'exercice 2027' } }])
  })
})
