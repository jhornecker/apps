import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import OngletHistorique from '~/components/fiches/OngletHistorique.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import Historique from '~/components/socle/Historique.vue'
import { creerI18n } from '~/i18n/options'
import type { Formateur } from '~/utils/budget'
import { historiqueAssistant } from './modification-fixtures'
import { noteDocument, noteQualification, noteTexteColle } from './source-l3-fixtures'
import { estChampCampagne, libelleAction, libelleChamp, nomCampagneCourt, sourceModification, valeurHistorique, type EntreeHistoriqueApi, type FormateurHistorique } from '~/utils/historique'

const i18n = creerI18n()
const f: FormateurHistorique = { n: (v, fmt) => i18n.global.n(v, fmt), t: (c, p) => i18n.global.t(c, p ?? {}), te: (c) => i18n.global.te(c) }
const ff: Formateur = f
const sansEspace = (s: string): string => s.replace(new RegExp('[\\u00a0\\u202f]', 'g'), ' ')
const texte = (w: { html: () => string }): string => sansEspace(w.html().replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;|&#8239;/g, ' ')).replace(/\s+/g, ' ').trim()
const global = { plugins: [i18n], components: { EtatVide, Chargement, Erreur } }

describe('utils historique : valeurs, champs et sources', () => {
  it('un montant en k€ : le nombre seul dans un tableau, l\'unité une seule fois dans une phrase', () => {
    expect(sansEspace(valeurHistorique('coutTotalAlloue', 1_000_000, f, 'tableau'))).toBe('1 000')
    expect(sansEspace(valeurHistorique('coutTotalAlloue', 1_000_000, f, 'phrase'))).toBe('1 000 k€')
    expect(valeurHistorique('enveloppe', 600_000, f, 'phrase')).not.toContain('k€k€')
    expect(valeurHistorique('run', 45_000, f, 'phrase')).not.toContain('k€k€')
  })
  it('un champ personne montre le nom de l\'annuaire (liste comprise), l\'identifiant ou le texte libre sinon (annuaire partout, suite)', () => {
    const noms = { 'l.petit': { nom: 'Laure Petit', direction: null }, 'u-lea': { nom: 'Léa Moreau', direction: null } }
    expect(valeurHistorique('responsableMetier', 'l.petit', f, 'phrase', noms)).toBe('Laure Petit')
    expect(valeurHistorique('responsableMetier', 'u-lea', f, 'phrase', noms)).toBe('Léa Moreau')
    expect(valeurHistorique('membres', 'l.petit,x.inconnu', f, 'phrase', noms)).toBe('Laure Petit, x.inconnu')
    expect(valeurHistorique('porteur', 'Direction générale', f, 'phrase', noms)).toBe('Direction générale')
    expect(valeurHistorique('responsableMetier', 'l.petit', f, 'phrase')).toBe('l.petit')
    expect(valeurHistorique('titre', 'l.petit', f, 'phrase', noms)).toBe('l.petit')
  })
  it('vide, booléen, pourcentage, nombre, code neutre traduit', () => {
    expect(valeurHistorique('rang', null, f, 'tableau')).toBe('—')
    expect(valeurHistorique('active', true, f, 'tableau')).toBe('oui')
    expect(valeurHistorique('active', false, f, 'tableau')).toBe('non')
    expect(sansEspace(valeurHistorique('plafondMonteeChargePct', 20, f, 'tableau'))).toBe('20 %')
    expect(valeurHistorique('rang', 3, f, 'tableau')).toBe('3')
    expect(valeurHistorique('priorite', 'p1', f, 'tableau')).toBe('P1')
    expect(valeurHistorique('statutBudget', 'qualifiee', f, 'tableau')).toBe('qualifiée')
    expect(valeurHistorique('statut', 'ouvert', f, 'tableau')).toBe('Ouvert')
    expect(valeurHistorique('titre', 'Refonte du portail', f, 'tableau')).toBe('Refonte du portail')
  })
  it('UX-E34 : la photo des TJM d\'un exercice se lit par sa raison, avec son libellé de champ et d\'action', () => {
    expect(valeurHistorique('tjmFige', 'cloture', f, 'tableau')).toBe('à la clôture de l\'exercice')
    expect(valeurHistorique('tjmFige', 'conversion', f, 'tableau')).toBe('à la conversion des TJM')
    expect(libelleChamp('tjmFige', f)).toBe('TJM figés de l\'exercice')
    expect(libelleAction('heriterTjmExercice', f)).toBe('retour aux TJM du Paramétrage')
  })
  it('campagnes (UX-E04-F11) : état traduit, nom court de la campagne, libellés des sous-champs (cadence retirée en L9)', () => {
    expect(valeurHistorique('etat', 'en_cours', f, 'tableau')).toBe('en cours')
    expect(valeurHistorique('etat', 'cloturee', f, 'tableau')).toBe('clôturée')
    expect(['annuelle', 't1', 't2', 't3', 't4', 's1', 's2'].map((p) => nomCampagneCourt(p, f))).toEqual(['Annuelle', 'T1', 'T2', 'T3', 'T4', 'S1', 'S2'])
    expect(nomCampagneCourt('inconnue', f)).toBe('inconnue')
    expect(estChampCampagne('etat') && estChampCampagne('portefeuilles') && !estChampCampagne('enveloppe')).toBe(true)
    for (const c of ['etat', 'portefeuilles', 'campagneRetenue']) expect(f.te(`historique.champ.${c}`), c).toBe(true)
    expect(libelleChamp('etat', f)).toBe('état de la campagne')
  })
  it('libellé d\'un champ : celui de l\'historique, sinon celui de la fiche, sinon la clé', () => {
    expect(libelleChamp('coutTotalAlloue', f)).toBe('coût total alloué')
    expect(libelleChamp('sponsor', f)).toBe('Sponsor')
    expect(libelleChamp('champInconnu', f)).toBe('champInconnu')
  })
  it('source : le use case, le motif devant entre guillemets, la restauration d\'un snapshot', () => {
    expect(libelleAction('definirPriorite', f)).toBe('priorité')
    expect(libelleAction('unAutreUseCase', f)).toBe('unAutreUseCase')
    expect(sourceModification(null, f)).toBe('—')
    expect(sourceModification({ action: 'definirSousEnveloppes', motif: null, snapshot: null, canal: null, saisie: null, source: null }, f)).toBe('sous-enveloppes')
    expect(sourceModification({ action: 'definirSousEnveloppes', motif: 'Lot 3 décalé en 2028', snapshot: null, canal: null, saisie: null, source: null }, f)).toBe('« Lot 3 décalé en 2028 » · sous-enveloppes')
    expect(sourceModification({ action: 'restaurerSnapshot', motif: null, snapshot: 'CLI-2027-03', canal: null, saisie: null, source: null }, f, () => 'Avant council')).toBe('restauration de « Avant council »')
    expect(sourceModification({ action: 'restaurerSnapshot', motif: null, snapshot: 'CLI-2027-03', canal: null, saisie: null, source: null }, f)).toBe('restauration de « CLI-2027-03 »')
  })
  it('formateur : aucun type en dur, le même que celui des montants', () => {
    expect(ff.n(1, 'entier')).toBe('1')
  })
})

const ENTREES: readonly EntreeHistoriqueApi[] = [
  {
    instant: '2027-01-10T09:12:00.000Z', auteur: 'c.lemaire', horsApplication: false,
    note: { action: 'definirParametresPortefeuilleExercice', motif: null, snapshot: null, canal: null, saisie: null, source: null },
    changements: [{ champ: 'enveloppe', cle: 'data', avant: 600_000, apres: 550_000 }], corpsModifie: false,
  },
  {
    instant: '2027-01-09T17:30:00.000Z', auteur: 'c.lemaire', horsApplication: false,
    note: { action: 'definirSousEnveloppes', motif: 'Lot 3 décalé en 2028', snapshot: null, canal: null, saisie: null, source: null },
    changements: [{ champ: 'coutTotalAlloue', cle: null, avant: 1_000_000, apres: 800_000 }], corpsModifie: true,
  },
  { instant: '2027-01-08T08:00:00.000Z', auteur: 'inconnu', horsApplication: true, note: null, changements: [], corpsModifie: false },
]

describe('Historique d\'un objet : changements et note par version', () => {
  const monterHistorique = (entrees: readonly EntreeHistoriqueApi[] = ENTREES) => mount(Historique, { props: { entrees, libelleCle: (c: string) => (c === 'data' ? 'Data' : c) }, global })

  it('une entrée par écriture, la plus récente d\'abord, avec auteur et avatar', () => {
    const w = monterHistorique()
    const lignes = w.findAll('[data-testid="entree-historique"]')
    expect(lignes).toHaveLength(3)
    expect(lignes[0]?.text()).toContain('c.lemaire')
    expect(lignes[0]?.find('.avatar').text()).toBe('CL')
  })
  it('champ, avant → après, en k€ sans doublon d\'unité, ligne de tableau par son libellé', () => {
    const w = monterHistorique()
    const c = w.findAll('[data-testid="changement"]').map((x) => texte(x))
    expect(c[0]).toBe('enveloppe · Data 600 k€ → devient 550 k€')
    expect(c[1]).toBe('coût total alloué 1 000 k€ → devient 800 k€')
    for (const ligne of c) expect(ligne).not.toContain('k€k€')
  })
  it('la source et le motif de la note ; un corps modifié signalé ; hors application en pastille', () => {
    const w = monterHistorique()
    const sources = w.findAll('[data-testid="source"]').map((x) => x.text())
    expect(sources).toEqual(['paramètres du portefeuille', '« Lot 3 décalé en 2028 » · sous-enveloppes'])
    expect(w.findAll('[data-testid="corps-modifie"]')).toHaveLength(1)
    expect(w.text()).toContain('modifié hors application')
  })
  it('état vide', () => {
    expect(monterHistorique([]).text()).toContain('Aucune version enregistrée')
  })
})

describe('Onglet Historique d\'une fiche : GET /objets/:id/historique', () => {
  beforeEach(() => vi.unstubAllGlobals())
  const installer = (reponse: unknown | Error) => {
    const lire = vi.fn(async (): Promise<unknown> => {
      if (reponse instanceof Error) throw reponse
      return reponse
    })
    vi.stubGlobal('useApi', () => ({ lire }))
    vi.stubGlobal('useParametrage', () => ({ charger: async () => undefined, libelle: (c: string) => (c === 'data' ? 'Data' : c) }))
    vi.stubGlobal('useState', (_c: string, init: () => unknown) => ref(init()))
    return lire
  }
  const monterOnglet = async () => {
    const w = mount(OngletHistorique, { props: { id: 'INI-012' }, global: { plugins: [i18n], components: { Chargement, Erreur, EtatVide, Historique } } })
    await flushPromises()
    return w
  }
  it('lit l\'historique de l\'objet et l\'affiche', async () => {
    const lire = installer({ entrees: ENTREES, noms: {} })
    const w = await monterOnglet()
    expect(lire).toHaveBeenCalledWith('objets/INI-012/historique')
    expect(w.findAll('[data-testid="entree-historique"]')).toHaveLength(3)
    expect(texte(w)).toContain('enveloppe · Data')
  })
  it('annuaire : l\'auteur se montre par son nom complet, l\'identifiant inconnu tel quel', async () => {
    installer({ entrees: [historiqueAssistant, { ...ENTREES[0], auteur: 'x.inconnu' }], noms: { 'a.durand': { nom: 'Camille Durand', direction: null } } })
    const w = await monterOnglet()
    const lignes = w.findAll('[data-testid="entree-historique"]')
    expect(lignes[0]?.text()).toContain('Camille Durand')
    expect(texte(w.find('[data-testid="canal-assistant"]') as never)).toBe('Saisie de Camille Durand, via l\'assistant · repère PRO-2')
    expect(lignes[1]?.text()).toContain('x.inconnu')
    expect(lignes[1]?.find('.avatar').text()).toBe('XI')
  })
  it('UX-E13-F03 : « Saisie de a.durand, via l\'assistant » et le repère ; rien pour une saisie à la main', async () => {
    installer({ entrees: [historiqueAssistant, ENTREES[0]], noms: {} })
    const w = await monterOnglet()
    const canal = w.findAll('[data-testid="canal-assistant"]')
    expect(canal).toHaveLength(1)
    expect(texte(canal[0] as never)).toBe('Saisie de a.durand, via l\'assistant · repère PRO-2')
    expect(w.findAll('[data-testid="entree-historique"]')[1]?.find('[data-testid="canal-assistant"]').exists()).toBe(false)
    expect(texte(w)).toContain('priorité')
  })
  it('UX-E13-L3 : « source : … » par genre, le nom du fichier en texte ; rien sans source', async () => {
    const avec = (note: typeof noteDocument) => ({ ...historiqueAssistant, note })
    installer({ entrees: [avec(noteTexteColle), avec(noteDocument), avec({ ...noteQualification, source: noteQualification.source }), historiqueAssistant], noms: {} })
    const w = await monterOnglet()
    const canal = w.findAll('[data-testid="canal-assistant"]').map((c) => texte(c as never))
    expect(canal[0]).toContain('source : texte collé dans le chat')
    expect(canal[1]).toContain('source : document « CR comité 3 décembre.docx »')
    expect(canal[2]).toContain('source : réponses de la Qualification')
    expect(canal[3]).not.toContain('source :')
  })
  it('UX-E13-F03 : le filtre « Via l\'assistant seulement » relit l\'historique avec ?canal=assistant', async () => {
    const lire = installer({ entrees: [historiqueAssistant], noms: {} })
    const w = await monterOnglet()
    const case_ = w.find('input[type=checkbox]')
    expect(w.find('label.filtre').text()).toBe('Via l\'assistant seulement')
    await case_.setValue(true)
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('objets/INI-012/historique?canal=assistant')
    await case_.setValue(false)
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('objets/INI-012/historique')
  })
  it('erreur de lecture : message et nouvel essai', async () => {
    installer(new Error('x'))
    const w = await monterOnglet()
    expect(w.findComponent(Erreur).exists()).toBe(true)
  })
})
