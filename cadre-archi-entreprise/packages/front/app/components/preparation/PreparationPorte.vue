<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiBudget } from '~/api/budget'
import { useApiEnjeux } from '~/api/enjeux'
import { useApiMep } from '~/api/mep'
import { useApiObjets } from '~/api/objets'
import { useApiParametrage } from '~/api/parametrage'
import { useApiRevues } from '~/api/revues'
import { useApiRoadmap } from '~/api/roadmap'
import { useApiTjm } from '~/api/tjm'
import { useApiWizards } from '~/api/wizards'
import type { RevueApi, RevuesApi } from '~/api/revues.types'
import type { LotInitApi } from '~/api/roadmap.types'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useModeEdition } from '~/composables/useModeEdition'
import { usePreparationPorte } from '~/composables/usePreparationPorte'
import { prochaineRevue } from '~/utils/a-completer'
import { libelleTrimestre } from '~/utils/edition-rubriques'
import { lireMontantK } from '~/utils/fiches/atterrissage'
import type { FicheVue } from '~/utils/fiches/types'
import { base64 } from '~/utils/base64'
import { DOCUMENT_DE_ATTENDU, DOCUMENTS_GOUVERNANCE, GROUPE_DE, etapesDe, etapesPorteB, porteSuivante, rangDe, rangPorteB, revueAPreparer, type Etape } from '~/utils/preparation-porte'
import { AXES_VALEUR, brouillonValeurDe, corpsNoterValeur, type AxeValeur, type InitiativeValeur } from '~/utils/valeur'

/**
 * Parcours « Préparer la porte » (UX-E40), repris des maquettes `wizards-porteur/maquettes/porte-a.html` et `porte-b.html` : un seul moteur, qui ne montre que les attendus manquants
 * servis par la revue, écrit au fil de l'eau par les commandes existantes, se reprend là où on l'a quitté et se termine par l'inscription au comité. Il s'ouvre sur place, dans la Synthèse.
 * Rien n'est calculé ici : états, séances, gestes et montants viennent du serveur. Simulé dans la maquette : « Remplir avec l'assistant » (cadrage) ; les trois réponses de complexité ne
 * sont pas gardées, c'est la proposition du serveur (`proposerComplexite`) qui est validée.
 */
const props = defineProps<{ fiche: FicheVue; porte: 'a' | 'b' | null; etape: string | null; avecBudget?: boolean }>()
const emit = defineEmits<{ change: []; ouvrirFiche: [onglet: string] }>()
const { t, te } = useI18n()
const { date, nombre } = useFormat()
const objets = useApiObjets()
const revuesApi = useApiRevues()
const budget = useApiBudget()
/** Empreinte courante pour une commande hors budget (note de cadrage) : celle de l'atterrissage si l'extension est active, sinon celle de la fiche. */
const empreinteCourante = async (id: string): Promise<string> => { try { return await empreinteBudget(id) } catch { return props.fiche.empreinte ?? '' } }
/** Les commandes du budget reprennent l'empreinte courante de l'initiative (conflit refusé, jamais écrasé) : relue avant chaque commande, car la précédente la change. */
const wizards = useApiWizards()
const empreinteBudget = async (id: string): Promise<string> => (await budget.lireAtterrissage({ id })).empreinte
const mep = useApiMep()
const roadmap = useApiRoadmap()
const parametrageApi = useApiParametrage()
const preparation = usePreparationPorte()
const { erreur, executer, envoi } = useEnvoi({ generique: 'preparation.erreur.ecriture' })

// Le parcours écrit : le masque « Édition » des composants budget est levé le temps du parcours, puis remis (le serveur reste juge des droits).
const modeEdition = useModeEdition()
const modeAvant = modeEdition.mode.value
if (props.avecBudget === true) modeEdition.mode.value = 'edition'
onBeforeUnmount(() => { modeEdition.mode.value = modeAvant })

const vue = ref<RevuesApi | null>(null)
const chargee = ref(false)
const rang = ref(0)
const inscritLe = ref<string | null>(null)
const etapes = ref<readonly Etape[]>([])
type LimiteSeance = { id: string; limiteInscription: string; inscriptionsCloses: boolean }
const limites = ref<Record<string, LimiteSeance>>({})
type ChargeTransverseServeur = { exercice: string | null; proposePct: number | null; courantPct: number | null; proposeJours: number | null; courantJours: number | null }
type CadrageServeur = { note: { perimetre: string; horsPerimetre: string; origine: string } | null; enjeuxVises: readonly string[]; enjeuxMax: number; documentDepose: string | null }
/** Ce que le serveur calcule pour les étapes de la porte B (`gate-preparation`) : le front l'affiche, il ne le calcule pas. */
const chargeServeur = ref<ChargeTransverseServeur | null>(null)
const cadrageServeur = ref<CadrageServeur | null>(null)
const charger = async (): Promise<void> => {
  try { vue.value = await revuesApi.lireRevues({ id: props.fiche.id }) } catch { vue.value = null }
  // Dates limites d'inscription : calculées par le serveur (même lecture que les wizards, `gate-preparation`).
  try {
    const p = await wizards.lirePreparationPorte({ id: props.fiche.id, porte: vue.value === null ? (props.porte ?? 'a') : (revue.value?.type === 'b' ? 'b' : (props.porte ?? 'a')) })
    const seances = (p['seances'] ?? {}) as { porte?: readonly LimiteSeance[]; avis?: readonly LimiteSeance[] }
    limites.value = Object.fromEntries([...(seances.porte ?? []), ...(seances.avis ?? [])].map((x) => [x.id, x]))
    chargeServeur.value = (p['chargeTransverse'] ?? null) as ChargeTransverseServeur | null
    cadrageServeur.value = (p['cadrage'] ?? null) as CadrageServeur | null
  } catch { limites.value = {}; chargeServeur.value = null; cadrageServeur.value = null }
  chargee.value = true
}
const revue = computed<RevueApi | undefined>(() => revueAPreparer(vue.value?.revues ?? [], props.porte, prochaineRevue(vue.value ?? undefined)))
const figer = (): void => {
  if (revue.value === undefined) return
  const b = revue.value.type === 'b'
  etapes.value = b ? etapesPorteB(revue.value) : etapesDe(revue.value)
  rang.value = b ? rangPorteB(etapes.value, props.etape) : rangDe(etapes.value, props.etape)
}
/** Sur téléphone, le parcours s'ouvre sous l'en-tête de la fiche : on l'amène en haut de l'écran à l'ouverture et à chaque étape. */
const racine = ref<HTMLElement | null>(null)
const montrer = (): void => {
  const haut = racine.value?.getBoundingClientRect().top
  if (haut !== undefined && (haut < 0 || haut > window.innerHeight * 0.4)) racine.value?.scrollIntoView({ block: 'start', behavior: 'smooth' })
}
watch(rang, () => void nextTick(montrer))
onMounted(async () => {
  await charger()
  void nextTick(montrer)
  // « Préparer la porte X » ouvre la préparation : sans revue ouverte, on la crée tout de suite (commande habituelle), si le serveur le permet.
  if (revue.value === undefined && vue.value?.preparer.permis === true) { await creerPorte(); return }
  figer(); preparerEtape()
})

const porteB = computed(() => revue.value?.type === 'b')
const nomPorte = computed(() => (porteB.value ? 'B' : 'A'))
const libelleAttendu = (code: string): string => (te(`validation.attendu.${code}`) ? t(`validation.attendu.${code}`) : code)
const total = computed(() => etapes.value.length)
const enInscription = computed(() => rang.value >= total.value)
const etapeCourante = computed<Etape | undefined>(() => etapes.value[rang.value])
const dejaFournis = computed(() => (revue.value?.attendus ?? []).filter((a) => a.statut === 'fourni' && !etapes.value.some((e) => e.codes.includes(a.code))).map((a) => libelleAttendu(a.code)))
const titreEtape = (e: Etape): string => porteB.value && te(`preparation.etape_b.${e.code}`) ? t(`preparation.etape_b.${e.code}`) : (e.genre === 'document' || e.genre === 'fiche' ? libelleAttendu(e.code) : te(`preparation.etape.${e.genre}`) ? t(`preparation.etape.${e.genre}`) : e.code)
const groupe = computed(() => {
  const e = etapeCourante.value
  return porteB.value ? t(`preparation.groupe.${e === undefined ? 'inscription' : (GROUPE_DE[e.genre] ?? 'rappel')}`) : ''
})
const manquants = computed(() => (revue.value?.attendus ?? []).filter((a) => a.statut !== 'fourni'))
/** Sous-ligne d'une séance : date limite d'inscription servie par le serveur (hors délai : permis, signalé) et sujets déjà inscrits (charge servie). */
const sousLigneSeance = (sc: { id?: string; date: string; charge?: { points: number } }, cle: 'inscriptions' | 'demandes'): string => {
  const lim = sc.id === undefined ? undefined : limites.value[sc.id]
  const limite = lim === undefined ? '' : t(`preparation.seance.${cle}`, { date: new Date(`${lim.limiteInscription.slice(0, 10)}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) })
  const n = sc.charge?.points
  return [limite, lim?.inscriptionsCloses === true ? t('preparation.seance.hors_delai') : '', typeof n === 'number' ? t('preparation.seance.sujets', { n }, n) : ''].filter((x) => x !== '').join(' · ')
}
const dateLongue = (d: string): string => new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
/** Inscription porte B (maquette porte-b.html) : les huit étapes rangées par temps, puis le rappel de ce qui vient de la porte A (valeur déclarée, complexité). */
const groupesB = computed(() => {
  const r = revue.value
  if (r === undefined) return []
  const statutDe = (codes: readonly string[]): string => { const l = r.attendus.filter((a) => codes.includes(a.code)); return l.length === 0 ? 'non_demarre' : l.every((a) => a.statut === 'fourni') ? 'fourni' : l.some((a) => a.statut !== 'non_demarre') ? 'partiel' : 'non_demarre' }
  const groupes = ['decouper', 'chiffrer', 'documenter', 'architecture'].map((g) => ({ groupe: g, lignes: etapes.value.filter((e) => GROUPE_DE[e.genre] === g).map((e) => ({ code: e.code, libelle: titreEtape(e), statut: statutDe(e.codes) })) }))
  const valeur = AXES_VALEUR.some((x) => notesDeDepart.value[x] !== null) ? 'fourni' : 'non_demarre'
  const complexite = r.attendus.some((a) => a.code === 'complexite') ? statutDe(['complexite']) : 'fourni'
  return [...groupes, { groupe: 'rappel', lignes: [{ code: 'valeur', libelle: t('preparation.inscription.rappel_valeur'), statut: valeur }, { code: 'complexite', libelle: t('preparation.inscription.rappel_complexite'), statut: complexite }] }]
})
/** Charge transverse : 15 % est la valeur proposée (simulé) ; la conversion en j/h suit le pourcentage saisi : build × % ÷ TJM du portefeuille. */
const anneeExercice = computed(() => (demarrage.value.slice(0, 4) || String(new Date().getFullYear())))
const jhConverti = computed<number | null>(() => (pct.value.trim() === '' || Number(pct.value.replace(',', '.')) === (chargeServeur.value?.proposePct ?? -1) ? chargeServeur.value?.proposeJours ?? null : chargeServeur.value?.courantJours !== null && Number(pct.value.replace(',', '.')) === chargeServeur.value?.courantPct ? chargeServeur.value?.courantJours ?? null : null))
const avisDemande = computed(() => revue.value !== undefined && revue.value.avisPrealable.etat !== 'a_demander')
const statutLib = (s: string, code: string): string => (code === 'avis_da' && s !== 'fourni' && avisDemande.value ? t('preparation.inscription.attente') : t(s === 'fourni' ? 'preparation.inscription.fourni' : s === 'partiel' ? 'preparation.inscription.partiel' : 'preparation.inscription.a_faire'))

// ── Données de l'étape ──
const brut = computed(() => props.fiche.brut as InitiativeValeur & Readonly<Record<string, unknown>>)
const notes = ref<Record<AxeValeur, number | null>>({ valeurMetier: null, urgence: null, reductionRisque: null, effetLevier: null })
const notesDeDepart = ref<Record<AxeValeur, number | null>>({ valeurMetier: null, urgence: null, reductionRisque: null, effetLevier: null })
const valeurAttendue = ref('')
const taille = computed(() => brut.value.wsjf?.taille ?? null)
const build = ref('')
const run = ref('')
const demarrage = ref('')
const duree = ref(2)
const origine = ref('')
const origines = ref<readonly string[]>([])
const nomPortefeuille = ref('')
const proposee = ref<string | null>(null)
const justificationComplexite = ref('')
const texteArchi = ref('')
const nouveau = ref('marche')
const aideArchitecte = ref(false)
const pct = ref('')
const jours = ref('')
/** Lots du dispositif : ceux déjà créés (avec `id`, modifiés en place) et ceux à créer. Un début vide = à la suite du lot précédent (le premier : au démarrage). */
type LigneLot = { id?: string; titre: string; demarrage: string; duree: number; equipe: string; budget: string; supprimable?: boolean; depart?: string }
/** « Découper en lots ? » (porte-b.html) : avec lots, chaque lot a son budget et l'initiative en est le cumul ; sans lot, un lot unique porté par une équipe. */
const avecLots = ref(true)
const equipeUnique = ref('')
const lotsALister = ref<LigneLot[]>([])
const lotsRetires = ref<string[]>([])
const signatureLot = (l: LigneLot): string => JSON.stringify([l.titre.trim(), l.demarrage, l.duree, l.equipe, l.budget.trim()])
const debutLot = (i: number): string => {
  const l = lotsALister.value[i]
  if (l === undefined) return ''
  if (l.demarrage !== '') return l.demarrage
  if (i === 0) return demarrage.value
  const prec = debutLot(i - 1)
  if (prec === '') return ''
  let q = prec
  for (let k = 0; k < (lotsALister.value[i - 1]?.duree ?? 1); k++) q = trimestreSuivant(q)
  return q
}
const lotAvantChantier = (i: number): boolean => { const d = debutLot(i); return d !== '' && demarrage.value !== '' && rangTrimestre(d) < rangTrimestre(demarrage.value) }
const rangTrimestre = (q: string): number => { const [a, n] = q.split('-T').map(Number) as [number, number]; return a * 4 + n - 1 }
/** Lots qui finissent après la fin de l'initiative (démarrage + durée) : signal, rien n'est allongé tout seul. */
const depassementLots = computed<number>(() => {
  if (demarrage.value === '') return 0
  const fin = rangTrimestre(demarrage.value) + duree.value - 1
  let max = fin
  lotsALister.value.forEach((l, i) => { const d = debutLot(i); if (d !== '') max = Math.max(max, rangTrimestre(d) + l.duree - 1) })
  return max - fin
})
const chargerEquipes = async (): Promise<void> => {
  if (equipes.value.length > 0) return
  try {
    const x = await parametrageApi.lireEquipes()
    const pf = props.fiche.brut['portefeuille']
    const toutes = x.groupes.flatMap((g) => g.equipes.filter((q) => q.active).map((q) => ({ id: q.code, libelle: q.libelle, portefeuille: q.portefeuille, personnes: q.personnes })))
    equipes.value = [...toutes.filter((q) => q.portefeuille === pf), ...toutes.filter((q) => q.portefeuille !== pf)]
    nomPortefeuille.value = x.groupes.find((g) => g.portefeuille === pf)?.libelle ?? nomPortefeuille.value
  } catch { /* sans équipes, la charge n'est pas calculée */ }
}
const chargerLots = async (proposer: boolean): Promise<void> => {
  lotsRetires.value = []
  let lus: LigneLot[] = []
  await chargerEquipes()
  // Équipe d'un lot : le code déclaré, sinon l'équipe du Paramétrage qui porte le même nom (ancien texte libre), sinon aucune.
  const codeEquipe = (l: LotInitApi): string => {
    const e = l.equipePropre
    if (e?.genre === 'declaree') return e.code
    const texte = (e?.genre === 'non_reconnue' ? e.texte : l.equipe ?? '').trim().toLowerCase()
    return texte === '' ? '' : equipes.value.find((q) => aLibelleEquipe(q).trim().toLowerCase() === texte || q.id.toLowerCase() === texte)?.id ?? ''
  }
  try {
    const x = await roadmap.lireLotsInitiative({ id: props.fiche.id })
    lus = x.lots.map((l) => ({ id: l.id, titre: l.titre, demarrage: l.demarrage ?? '', duree: l.dureeTrimestres ?? 1, equipe: codeEquipe(l), budget: typeof l.budget === 'number' ? String(Math.round(l.budget / 1000)) : '', supprimable: l.supprimable }))
    for (const l of lus) l.depart = signatureLot(l)
  } catch { lus = [] }
  // Sans lot créé, Cadre propose deux lots à la suite sur la durée de l'initiative (maquette porte-b.html).
  lotsALister.value = lus.length > 0 || !proposer ? lus : [{ titre: t('preparation.lots.pilote'), demarrage: '', duree: 1, equipe: '', budget: '' }, { titre: t('preparation.lots.deploiement'), demarrage: '', duree: Math.max(1, duree.value - 1), equipe: '', budget: '' }]
  avecLots.value = lus.length > 0 || proposer
  const eq0 = props.fiche.brut['equipe']
  equipeUnique.value = typeof eq0 === 'string' ? eq0 : ''
  const q = equipes.value.find((x) => x.portefeuille === props.fiche.brut['portefeuille'])
  if (q !== undefined) for (const l of lotsALister.value) if (l.id === undefined && l.equipe === '') l.equipe = q.id
}
const retirerLot = (i: number): void => {
  const l = lotsALister.value[i]
  if (l?.id !== undefined) lotsRetires.value = [...lotsRetires.value, l.id]
  lotsALister.value = lotsALister.value.filter((_, j) => j !== i)
}
/** TJM interne résolu par le serveur pour le portefeuille de l'initiative (`GET /daily-rates`), sinon le global. */
const tjm = ref<number | null>(null)
const chargerTjm = async (): Promise<void> => {
  if (tjm.value !== null) return
  try {
    const l = await useApiTjm().lireTjm()
    tjm.value = l.portefeuilles.find((p) => p.code === props.fiche.brut['portefeuille'])?.resolu.interne.valeur ?? l.globalResolu.interne.valeur
  } catch { tjm.value = null }
}
/** Charge des équipes : calculée par le serveur (même calcul que la Roadmap capacitaire, toutes les initiatives de l'équipe), sur la saisie en cours. Rien n'est écrit. */
type CelluleCharge = { trimestre: string; joursProjet: number; joursAutres: number; capaciteJours: number; taux: number | null; niveau: string | null }
type ApercuCharge = { surcharge: boolean; joursProductifsTrimestre: number; equipes: readonly { libelle: string; personnes: number; surcharge: boolean; trimestres: readonly CelluleCharge[] }[]; build: { montant: number | null; origine: string; lotsSansBudget: number } }
const apercuCharge = ref<ApercuCharge | null>(null)
const chargeLots = computed<{ surcharge: boolean; lignes: readonly { texte: string; surcharge: boolean }[]; texte: string } | null>(() => {
  const a = apercuCharge.value
  if (a === null || a.equipes.length === 0) return null
  const lignes = a.equipes.map((q) => ({
    surcharge: q.surcharge,
    texte: t('preparation.lots.charge_ligne', {
      nom: q.libelle, n: q.personnes, jt: Math.round(q.trimestres[0]?.capaciteJours ?? 0),
      detail: q.trimestres.filter((c) => c.joursProjet > 0).map((c) => t('preparation.lots.charge_cellule', { trimestre: libelleTrimestre(c.trimestre), pct: c.taux ?? 0, autres: c.joursAutres, ici: c.joursProjet })).join(', '),
    }),
  }))
  return { surcharge: a.surcharge, lignes, texte: `${lignes.map((l) => l.texte).join(' ')} ${t(a.surcharge ? 'preparation.lots.surcharge' : 'preparation.lots.pas_surcharge')}` }
})
/** Cumul des budgets des lots, servi par le serveur (`build` de l'aperçu) en k€ ; nul tant qu'un lot n'a pas de budget. */
const cumulLotsK = computed(() => { const m = apercuCharge.value?.build; return m === undefined || m.montant === null || m.origine !== 'lots' ? null : Math.round(m.montant / 1000) })
/** Budget d'un lot saisi en k€ (texte) → euros ; vide ou illisible : non budgété. */
const budgetEuros = (v: string): number | null => { const m = lireMontantK(v); return typeof m === 'number' ? m : null }
const rafraichirCharge = async (): Promise<void> => {
  if (lotsALister.value.length === 0 && demarrage.value === '') { apercuCharge.value = null; return }
  try {
    apercuCharge.value = await wizards.previsualiserChargeEquipes({
      id: props.fiche.id, avecLots: avecLots.value && lotsALister.value.length > 0, demarrage: demarrage.value === '' ? null : demarrage.value, dureeTrimestres: duree.value,
      equipe: avecLots.value || equipeUnique.value === '' ? null : equipeUnique.value,
      lots: avecLots.value ? lotsALister.value.filter((l) => l.titre.trim() !== '').map((l) => ({ ...(l.id === undefined ? {} : { id: l.id }), titre: l.titre.trim(), debut: l.demarrage === '' ? 'a_la_suite' : l.demarrage, dureeTrimestres: l.duree, equipe: l.equipe === '' ? null : l.equipe, budget: budgetEuros(l.budget) })) : [],
    }) as unknown as ApercuCharge
  } catch { apercuCharge.value = null }
}
let pauseCharge: ReturnType<typeof setTimeout> | undefined
watch([lotsALister, demarrage, duree, avecLots, equipeUnique], () => { clearTimeout(pauseCharge); pauseCharge = setTimeout(() => { void rafraichirCharge() }, 300) }, { deep: true })
onBeforeUnmount(() => { clearTimeout(pauseCharge) })
const equipes = ref<readonly { id: string; libelle?: string; nom?: string; portefeuille?: string | null; personnes?: number }[]>([])
const url = ref('')
/** Documents de gouvernance (HLD, sécurité, conformité) : un lien par document, écrit par `definirDocumentGouvernance`. */
const urlsDocs = ref<Record<string, string>>({})
/** Fichiers déposés par document (le nom, tel que le serveur l'a gardé) : le dépôt est immédiat, il ne passe pas par « Enregistrer ». */
const nomsDeposes = ref<Record<string, string>>({})
const deposerFichier = async (code: string, fichier: File | undefined): Promise<void> => {
  const type = DOCUMENT_DE_ATTENDU[code]
  if (fichier === undefined || type === undefined) return
  const ok = await executer(async () => {
    const contenuBase64 = base64(new Uint8Array(await fichier.arrayBuffer()))
    await wizards.deposerDocumentGouvernance({ initiative: props.fiche.id, type, nom: fichier.name, contenuBase64 })
  })
  if (ok) { nomsDeposes.value = { ...nomsDeposes.value, [code]: fichier.name }; emit('change') }
}
// ── Porte B, Chiffrage (maquette porte-b.html) : build, run, écart à la porte A, répartition par trimestre case par case, sous-enveloppes ──
type LigneSE = { libelle: string; nature: 'capex' | 'opex'; source: 'interne' | 'externe'; k: string }
const refA = ref<{ build: number; run: number; demarrage: string; duree: number }>({ build: 0, run: 0, demarrage: '', duree: 2 })
const sousEnv = ref<LigneSE[]>([])
const grille = ref<{ trimestre: string; k: string }[]>([])
const trimestreSuivant = (q: string): string => { const [a, n] = q.split('-T').map(Number) as [number, number]; return n >= 4 ? `${a + 1}-T1` : `${a}-T${n + 1}` }
const kNombre = (v: string): number => { const m = lireMontantK(v); return typeof m === 'number' ? Math.round(m / 1000) : 0 }
const buildK = computed(() => cumulLotsK.value ?? kNombre(build.value))
const totalSousEnv = computed(() => sousEnv.value.reduce((x, l) => x + kNombre(l.k), 0))
/** Lots qui portent des trimestres de la grille : « Pilote site Nord · 90 » sous la case (budget du lot réparti sur sa durée). */
const lotsDuTrimestre = (q: string): string[] => lotsALister.value.flatMap((l, i) => {
  const d = debutLot(i); const b = kNombre(l.budget)
  if (d === '' || b === 0 || rangTrimestre(q) < rangTrimestre(d) || rangTrimestre(q) >= rangTrimestre(d) + l.duree) return []
  return [`${l.titre} · ${nombre(Math.round(b / l.duree))}`]
})
const totalGrille = computed(() => grille.value.reduce((x, c) => x + kNombre(c.k), 0))
const ecartA = computed(() => buildK.value - refA.value.build)
/** Grille du build : exactement la durée de l'initiative à partir de son démarrage ; elle ne change de taille que si l'on change le démarrage ou la durée. */
const casesGrille = (garder: ReadonlyMap<string, string>): { trimestre: string; k: string }[] => {
  const cases: { trimestre: string; k: string }[] = []
  let q = demarrage.value
  for (let i = 0; i < duree.value && q !== ''; i++) { cases.push({ trimestre: q, k: garder.get(q) ?? '0' }); q = trimestreSuivant(q) }
  return cases
}
const repartirGrille = (): void => {
  const n = grille.value.length
  if (n === 0) return
  const base = Math.floor(buildK.value / n)
  grille.value = grille.value.map((c, i) => ({ ...c, k: String(i === n - 1 ? buildK.value - base * (n - 1) : base) }))
}
const preparerChiffrageB = (): void => {
  const b = props.fiche.brut
  const lignes = (b['sousEnveloppes'] ?? []) as readonly { libelle: string | null; montant: number; nature: 'capex' | 'opex'; source: 'interne' | 'externe' }[]
  sousEnv.value = lignes.map((l) => ({ libelle: l.libelle ?? '', nature: l.nature, source: l.source, k: String(Math.round(l.montant / 1000)) }))
  const d = String(b['demarrage'] ?? trimestres.value[1] ?? '')
  const n = Number(b['dureeTrimestres'] ?? 0) || 2
  refA.value = { build: Math.round(sommeBuild.value / 1000), run: kNombre(run.value), demarrage: d, duree: n }
  const mod = (b['modulation'] ?? []) as readonly { trimestre: string; montant: number | null }[]
  const lues = new Map(mod.filter((m) => m.montant != null).map((m) => [m.trimestre, String(Math.round((m.montant as number) / 1000))]))
  grille.value = casesGrille(lues)
  if (lues.size === 0) repartirGrille()
  void chargerLots(false)
  void chargerTjm()
}
const retirerSousEnveloppe = (i: number): void => { sousEnv.value = sousEnv.value.filter((_, j) => j !== i) }
const ajouterSousEnveloppe = (): void => { sousEnv.value = [...sousEnv.value, { libelle: '', nature: 'capex', source: 'interne', k: '' }] }
const libelleDoc = ref('')
const perimetre = ref('')
const hors = ref('')
/** Enjeux visés (note de cadrage) : enjeux opérationnels de l'arbre, cochés d'après les liens directs `sert` de l'initiative ; écrits par `gererLien`. */
/** Note de cadrage : le dernier document déposé sur la fiche (pièce jointe), que l'assistant pourrait lire. */
const documentDepose = computed(() => cadrageServeur.value?.documentDepose ?? '')
/** Remplir avec l'assistant : le serveur lit le document déjà déposé et PROPOSE ; la personne relit, corrige, puis « Enregistrer » écrit (origine `assistant` tant qu'elle ne change rien). */
const remplie = ref(false)
const parAssistant = ref(false)
const remplirAvecAssistant = async (): Promise<void> => {
  remplie.value = false
  const ok = await executer(async () => {
    const r = await wizards.proposerNoteCadrage({ id: props.fiche.id })
    if (r.degrade) return
    perimetre.value = r.perimetre
    hors.value = r.horsPerimetre
    enjeuxVises.value = [...new Set([...enjeuxVises.value, ...r.enjeux])].slice(0, cadrageServeur.value?.enjeuxMax ?? 3)
    parAssistant.value = true
    remplie.value = true
  })
  if (ok && !remplie.value) erreur.value = t('preparation.cadrage.assistant_indisponible')
}
const enjeuxArbre = ref<readonly { id: string; code: string; titre: string }[]>([])
const enjeuxVises = ref<string[]>([])
const enjeuxDeDepart = computed(() => (((props.fiche.brut['liens'] ?? []) as readonly { type?: string; cible?: string }[]).filter((l) => l.type === 'sert' && typeof l.cible === 'string' && l.cible.startsWith('ENJ-')).map((l) => l.cible as string)))
const basculerEnjeu = (id: string): void => { enjeuxVises.value = enjeuxVises.value.includes(id) ? enjeuxVises.value.filter((x) => x !== id) : [...enjeuxVises.value, id] }
const chargerEnjeux = async (): Promise<void> => {
  try {
    const a = await useApiEnjeux().lireArbreEnjeux()
    enjeuxArbre.value = a.strategiques.flatMap((st) => st.operationnels.filter((o) => o.statut !== 'abandonne').map((o) => ({ id: o.id, code: o.code, titre: o.titre })))
  } catch { enjeuxArbre.value = [] }
}
/** Architecture simple : applications touchées (liens `touche` de la fiche) et ajout d'une application par la même commande que la fiche (`gererLien`). */
const applications = ref<readonly { id: string; titre: string }[]>([])
const applisDeDepart = computed(() => (((props.fiche.brut['liens'] ?? []) as readonly { type?: string; cible?: string }[]).filter((l) => l.type === 'touche' && typeof l.cible === 'string' && l.cible.startsWith('APP-')).map((l) => l.cible as string)))
const applisAjoutees = ref<string[]>([])
const ajoutAppli = ref(false)
const applisTouchees = computed(() => [...applisDeDepart.value, ...applisAjoutees.value])
const titreAppli = (id: string): string => applications.value.find((x) => x.id === id)?.titre ?? id
const ajouterAppli = (ev: Event): void => { const v = (ev.target as HTMLSelectElement).value; if (v !== '' && !applisTouchees.value.includes(v)) applisAjoutees.value = [...applisAjoutees.value, v]; ajoutAppli.value = false }
const chargerApplications = async (): Promise<void> => {
  try { applications.value = (await objets.listerObjets<{ id: string; titre?: string }>({ type: 'application' })).map((x) => ({ id: x.id, titre: x.titre ?? x.id })) } catch { applications.value = [] }
}
const seanceAvis = ref('')
const seance = ref('')

const sommeBuild = computed(() => (((brut.value['sousEnveloppes'] ?? []) as readonly { montant?: number }[]).reduce((s, x) => s + (x.montant ?? 0), 0)))
const trimestres = computed(() => {
  const d = new Date()
  const base = d.getFullYear() * 4 + Math.floor(d.getMonth() / 3)
  return Array.from({ length: 10 }, (_, i) => `${Math.floor((base + i) / 4)}-T${((base + i) % 4) + 1}`)
})
/** Trimestres proposés pour un démarrage : les dix prochains, plus le démarrage actuel s'il est ailleurs. */
const trimestresChoix = computed(() => (demarrage.value === '' || trimestres.value.includes(demarrage.value) ? trimestres.value : [demarrage.value, ...trimestres.value].sort((a, b) => rangTrimestre(a) - rangTrimestre(b))))
const DUREES_INITIATIVE: readonly number[] = Array.from({ length: 24 }, (_, i) => i + 1)
const axesManquants = computed(() => AXES_VALEUR.filter((a) => notesDeDepart.value[a] === null))
const axesNotes = computed(() => AXES_VALEUR.filter((a) => notesDeDepart.value[a] !== null))
const parDefautParDuree = computed(() => (duree.value > 0 && lireMontantK(build.value) !== null && typeof lireMontantK(build.value) === 'number' ? Math.round((lireMontantK(build.value) as number) / 1000 / duree.value * 10) / 10 : null))

const preparerEtape = (): void => {
  erreur.value = ''
  const e = etapeCourante.value
  const b = brouillonValeurDe(brut.value)
  notes.value = { ...b.notes }
  notesDeDepart.value = { ...b.notes }
  valeurAttendue.value = b.valeurAttendue
  // Note de cadrage : préremplie avec ce qui est déjà saisi (Qualification, valeur attendue) ; la personne corrige.
  const qualif = (props.fiche.brut['qualification'] ?? {}) as Readonly<Record<string, { reponse?: string | null } | undefined>>
  const rep = (q: string): string => (qualif[q]?.reponse ?? '').trim()
  if (perimetre.value === '') perimetre.value = rep('perimetre')
  if (e?.genre === 'charge' && pct.value === '') pct.value = String(chargeServeur.value?.courantPct ?? chargeServeur.value?.proposePct ?? 15)
  if (e?.genre === 'complexite') void nextTick(() => void calculer())
  if (e?.genre === 'archi') { applisAjoutees.value = []; ajoutAppli.value = false; if (applications.value.length === 0) void chargerApplications() }
  if (e?.genre === 'cadrage') { remplie.value = false; parAssistant.value = false; if (perimetre.value === '' && cadrageServeur.value?.note) { perimetre.value = cadrageServeur.value.note.perimetre; hors.value = cadrageServeur.value.note.horsPerimetre } enjeuxVises.value = [...enjeuxDeDepart.value]; if (enjeuxArbre.value.length === 0) void chargerEnjeux() }
  origine.value = String(props.fiche.brut['origine'] ?? '')
  proposee.value = null
  build.value = sommeBuild.value > 0 ? String(Math.round(sommeBuild.value / 1000)) : ''
  const r = props.fiche.brut['run'] as { annuel?: number } | null | undefined
  run.value = r?.annuel ? String(Math.round(r.annuel / 1000)) : ''
  demarrage.value = String(props.fiche.brut['demarrage'] ?? trimestres.value[1] ?? '')
  duree.value = Number(props.fiche.brut['dureeTrimestres'] ?? 2) || 2
  if (e?.genre === 'chiffrage' && porteB.value) preparerChiffrageB()
  url.value = ''; libelleDoc.value = ''; texteArchi.value = ''; aideArchitecte.value = false
  seanceAvis.value = revue.value?.avisPrealable.seancesPossibles?.[0]?.id ?? ''
  seance.value = revue.value?.seancesPossibles[0]?.id ?? revue.value?.seance?.id ?? ''
  if (e?.genre === 'origine' && origines.value.length === 0) {
    void parametrageApi.lirePortefeuilles().then((p) => {
      origines.value = p.origines
      const pf = p.portefeuilles.find((x) => x.code === props.fiche.brut['portefeuille'])
      nomPortefeuille.value = (pf as { libelle?: string; nom?: string } | undefined)?.libelle ?? (pf as { nom?: string } | undefined)?.nom ?? String(props.fiche.brut['portefeuille'] ?? '')
    }).catch(() => undefined)
  }
  if (e?.genre === 'lots' || e?.genre === 'charge') void chargerTjm()
  if (e?.genre === 'lots') void chargerLots(true)
  if (e?.genre === 'documents') { urlsDocs.value = {}; nomsDeposes.value = {} }

}
watch(rang, preparerEtape)

const avance = async (): Promise<void> => { await charger(); emit('change'); rang.value += 1 }
const enregistrer = async (quitter = false): Promise<void> => {
  const e = etapeCourante.value
  const r = revue.value
  if (e === undefined || r === undefined) return
  const id = props.fiche.id
  const ok = await executer(async () => {
    switch (e.genre) {
      case 'valeur': {
        const b = brouillonValeurDe(brut.value)
        await objets.noterValeur(corpsNoterValeur(id, { ...b, notes: notes.value, valeurAttendue: valeurAttendue.value }))
        return
      }
      case 'origine':
        if (origine.value !== '') await objets.modifierObjet({ id, champs: { origine: origine.value }, ...(props.fiche.empreinte ? { empreinte: props.fiche.empreinte } : {}) })
        return
      case 'complexite':
        await objets.validerComplexite({ id, complexite: niveauComplexite.value })
        return
      case 'archi':
        for (const app of applisAjoutees.value) await objets.gererLien({ id, action: 'ajouter', lien: { type: 'touche', cible: app, nature: 'modifie' } })
        if (aideArchitecte.value && r.avisPrealable.etat === 'a_demander') await revuesApi.demanderAvisArchitecture({ id, revue: r.id })
        if (texteArchi.value.trim() !== '') await objets.ajouterCommentaire({ id, texte: `${t('preparation.etape.archi')} : ${texteArchi.value.trim()}` })
        return
      case 'chiffrage': {
        if (porteB.value) {
          const lignes = sousEnv.value.filter((l) => kNombre(l.k) > 0).map((l) => ({ libelle: l.libelle.trim() === '' ? null : l.libelle.trim(), montant: kNombre(l.k) * 1000, nature: l.nature, source: l.source }))
          const somme = lignes.reduce((x, l) => x + l.montant, 0)
          if (lignes.length === 1 && buildK.value > 0 && somme !== buildK.value * 1000) (lignes[0] as { montant: number }).montant = buildK.value * 1000
          const avaitDesLignes = ((props.fiche.brut['sousEnveloppes'] ?? []) as readonly unknown[]).length > 0
          if (lignes.length > 0 || avaitDesLignes) await budget.definirSousEnveloppes({ id, empreinte: await empreinteBudget(id), sousEnveloppes: lignes })
          const ru = lireMontantK(run.value)
          if (typeof ru === 'number' && ru > 0) await budget.definirRunInitiative({ id, empreinte: await empreinteBudget(id), run: { annuel: ru, debut: 'livraison', nature: 'autre' } })
          // La durée et le démarrage sont ceux choisis explicitement ; la grille ne fait que répartir le build dessus.
          if (demarrage.value !== '') {
            await budget.definirDemarrage({ id, demarrage: demarrage.value, dureeTrimestres: duree.value })
            if (grille.value.length > 0) await budget.modulerTrimestres({ id, empreinte: await empreinteBudget(id), trimestres: grille.value.map((c) => ({ trimestre: c.trimestre, montant: kNombre(c.k) * 1000 })) })
          }
          return
        }
        const m = lireMontantK(build.value)
        if (typeof m === 'number' && m > 0) {
          const lignes = (props.fiche.brut['sousEnveloppes'] ?? []) as readonly { libelle: string | null; montant: number; nature: 'capex' | 'opex'; source: 'interne' | 'externe' }[]
          const reste = lignes.length === 1 ? [] : lignes
          await budget.definirSousEnveloppes({ id, empreinte: await empreinteBudget(id), sousEnveloppes: [...reste.map((l) => ({ libelle: l.libelle, montant: l.montant, nature: l.nature, source: l.source })), { libelle: lignes.length === 1 ? lignes[0]?.libelle ?? null : null, montant: m, nature: lignes.length === 1 ? lignes[0]?.nature ?? 'capex' : 'capex', source: lignes.length === 1 ? lignes[0]?.source ?? 'interne' : 'interne' }] })
        }
        const ru = lireMontantK(run.value)
        if (typeof ru === 'number' && ru > 0) await budget.definirRunInitiative({ id, empreinte: await empreinteBudget(id), run: { annuel: ru, debut: 'livraison', nature: 'autre' } })
        if (demarrage.value !== '') await budget.definirDemarrage({ id, demarrage: demarrage.value, dureeTrimestres: duree.value })
        return
      }
      case 'charge': {
        // Charge transverse : un total en pourcentage, réparti par le serveur au prorata des fonctions de l'exercice.
        const p = Number(pct.value.replace(',', '.'))
        const j = Number(jours.value.replace(',', '.'))
        if (porteB.value && jours.value.trim() !== '' && Number.isFinite(j) && j > 0) await wizards.definirChargeTransverse({ id, empreinte: await empreinteBudget(id), jours: j })
        else if (Number.isFinite(p) && pct.value.trim() !== '') await wizards.definirChargeTransverse({ id, empreinte: await empreinteBudget(id), pourcentage: Math.round(p) })
        return
      }
      case 'lots': {
        // Planning, lots et équipes : une écriture atomique (`enregistrerLots`) ; un lot absent de la liste est retiré par le serveur, jamais recréé.
        await wizards.enregistrerLots({
          id, avecLots: avecLots.value && lotsALister.value.some((l) => l.titre.trim() !== ''),
          ...(demarrage.value === '' ? {} : { calendrier: { debut: demarrage.value, duree: duree.value } }),
          lots: avecLots.value ? lotsALister.value.filter((l) => l.titre.trim() !== '').map((l) => ({
            ...(l.id === undefined ? {} : { id: l.id }), titre: l.titre.trim(), dureeTrimestres: l.duree,
            ...(l.demarrage === '' ? {} : { demarrage: l.demarrage }), ...(l.equipe === '' ? {} : { equipe: l.equipe }), budget: budgetEuros(l.budget),
          })) : [],
        })
        // Sans lot : l'équipe qui réalise est celle de l'initiative.
        if (!avecLots.value) await parametrageApi.affecterEquipeInitiative({ initiative: id, equipe: equipeUnique.value === '' ? null : equipeUnique.value })
        return
      }
      case 'documents':
        for (const code of DOCUMENTS_GOUVERNANCE) {
          const type = DOCUMENT_DE_ATTENDU[code]
          const lien = (urlsDocs.value[code] ?? '').trim()
          if (type !== undefined && lien !== '') await mep.definirDocumentGouvernance({ initiative: id, type, url: lien, libelle: t(`preparation.document_b.${code}`) })
        }
        return
      case 'cadrage':
      case 'document': {
        const type = DOCUMENT_DE_ATTENDU[e.code]
        if (type !== undefined && url.value.trim() !== '') await mep.definirDocumentGouvernance({ initiative: id, type, url: url.value.trim(), libelle: libelleDoc.value })
        if (e.genre === 'cadrage' && perimetre.value.trim() !== '') {
          // Note de cadrage : périmètre, hors périmètre et enjeux visés (liens `sert`) en une écriture.
          await wizards.redigerNoteCadrage({
            id, empreinte: await empreinteCourante(id), perimetre: perimetre.value.trim(), horsPerimetre: hors.value.trim(), origine: parAssistant.value ? 'assistant' : 'personne',
            enjeux: { ajouter: enjeuxVises.value.filter((x) => !enjeuxDeDepart.value.includes(x)), retirer: enjeuxDeDepart.value.filter((x) => !enjeuxVises.value.includes(x)) },
          })
        }
        return
      }
      case 'avis':
        if (r.avisPrealable.etat === 'a_demander') await revuesApi.demanderAvisArchitecture({ id, revue: r.id, ...(seanceAvis.value === '' ? {} : { seance: seanceAvis.value }) })
        return
      default:
    }
  })
  if (ok && quitter) { await charger(); emit('change'); preparation.fermer(); return }
  if (ok) await avance()
}
/** Complexité (C5) : proposée par Cadre à partir de la qualification, des lots et des applications, puis validée par la personne ; aucune règle de calcul dans l'écran. */
const niveauComplexite = computed(() => proposee.value ?? (typeof brut.value['complexiteProposee'] === 'string' ? brut.value['complexiteProposee'] : ''))
const calculer = async (): Promise<void> => {
  await executer(async () => { const r = await objets.proposerComplexite({ id: props.fiche.id }); proposee.value = r.propose; justificationComplexite.value = r.justification ?? '' })
}
const passer = (): void => { rang.value += 1 }
/** Frise cliquable : on va directement à une étape sans refaire tout le parcours (rien n'est enregistré en route). */
const allerA = (i: number): void => { if (inscritLe.value === null) rang.value = i }
const precedent = (): void => { rang.value = Math.max(0, rang.value - 1) }
/** Porte visée quand aucune revue n'est ouverte : celle demandée dans l'adresse, sinon la suivante (A, puis B après une porte A franchie). */
const porteACreer = computed<'a' | 'b'>(() => props.porte ?? porteSuivante(vue.value?.situation.code, prochaineRevue(vue.value ?? undefined)) ?? 'a')
const creerPorte = async (): Promise<void> => {
  if (await executer(() => revuesApi.preparerRevue({ id: props.fiche.id, type: porteACreer.value }))) { await charger(); figer(); preparerEtape(); emit('change') }
}
const inscrire = async (): Promise<void> => {
  const r = revue.value
  if (r === undefined || seance.value === '') return
  if (await executer(() => revuesApi.modifierRevue({ id: props.fiche.id, revue: r.id, seance: seance.value }))) {
    await charger()
    inscritLe.value = vue.value?.revues.find((x) => x.id === r.id)?.seance?.date ?? ''
    emit('change')
  }
}
const nbManquants = computed(() => manquants.value.length)
const peutInscrire = computed(() => revue.value?.gestes.changerSeance.permis === true)
const seancesOuvertes = computed(() => revue.value?.seancesPossibles ?? [])
const libelleSuivant = computed(() => {
  const e = etapeCourante.value
  if (e === undefined) return porteB.value && revue.value?.avisPrealable.etat !== 'favorable' ? t('preparation.inscription.demander') : t('preparation.inscription.inscrire')
  return e.genre === 'avis' && revue.value?.avisPrealable.etat === 'a_demander' ? t('preparation.demander_avis') : t('preparation.enregistrer')
})
const aLibelleEquipe = (q: { id: string; libelle?: string; nom?: string }): string => q.libelle ?? q.nom ?? q.id
</script>

<template>
  <div
    ref="racine"
    class="wz"
  >
    <section
      class="carte preparation"
      data-testid="preparation-porte"
      :aria-label="porteB ? t('preparation.porte_b') : t('preparation.porte_a')"
    >
      <header>
        <h2>{{ revue === undefined ? t('preparation.rien.titre') : (porteB ? t('preparation.porte_b') : t('preparation.porte_a')) }}</h2>
        <ol
          v-if="revue !== undefined && chargee"
          class="etapes"
          style="margin-left: auto"
          :aria-label="t('preparation.etapes')"
        >
          <li
            v-for="(e, i) in etapes"
            :key="e.cle"
            :aria-current="i === rang ? 'step' : undefined"
            :class="{ fait: i < rang || (e.fourni === true && i !== rang) }"
          >
            <button
              type="button"
              @click="allerA(i)"
            >
              <b>{{ i < rang || (e.fourni === true && i !== rang) ? '✓' : i + 1 }}</b>{{ titreEtape(e) }}
            </button>
          </li>
          <li
            :aria-current="enInscription ? 'step' : undefined"
            :class="{ fait: inscritLe !== null }"
          >
            <button
              type="button"
              @click="allerA(total)"
            >
              <b>{{ inscritLe !== null ? '✓' : total + 1 }}</b>{{ t('preparation.etape.inscription') }}
            </button>
          </li>
        </ol>
      </header>
      <div
        class="corps"
        aria-live="polite"
      >
        <p
          v-if="!chargee"
          class="m petit"
        >
          {{ t('preparation.chargement') }}
        </p>
        <template v-else-if="revue === undefined">
          <p class="m">
            {{ t('preparation.rien.texte') }}
          </p>
          <MessageErreur :message="erreur" />
          <div>
            <button
              v-if="vue?.preparer.permis"
              type="button"
              class="btn p"
              :disabled="envoi"
              @click="creerPorte"
            >
              {{ t('preparation.rien.creer') }}
            </button>
            <button
              v-else
              type="button"
              class="btn"
              @click="emit('ouvrirFiche', 'gouvernance')"
            >
              {{ t('preparation.rien.voir') }}
            </button>
          </div>
        </template>
        <template v-else>
          <div
            v-if="porteB && groupe !== ''"
            class="groupe"
          >
            {{ groupe }}
          </div>
          <p
            v-if="!porteB && rang === 0 && dejaFournis.length > 0 && !enInscription"
            class="petit m"
            style="margin: 0"
          >
            {{ t('preparation.deja', { liste: dejaFournis.join(', ') }) }}
          </p>
          <MessageErreur :message="erreur" />

          <template v-if="etapeCourante !== undefined">
            <!-- Valeur et ROI -->
            <template v-if="etapeCourante.genre === 'valeur'">
              <p
                class="m petit"
                style="margin: 0"
              >
                {{ axesNotes.length === 0 ? t('preparation.valeur.toutes') : axesManquants.length === 0 ? t('preparation.valeur.complet', { notes: axesNotes.map((a) => `${t(`preparation.valeur.axe.${a}`).toLowerCase()} ${notesDeDepart[a]}`).join(', ') }) : t('preparation.valeur.deja', { notes: axesNotes.map((a) => `${t(`preparation.valeur.axe.${a}`).toLowerCase()} ${notesDeDepart[a]}`).join(', '), n: axesManquants.length }) }}
              </p>
              <div
                v-for="a in axesManquants"
                :key="a"
                class="axe"
              >
                <b>{{ t(`preparation.valeur.axe.${a}`) }}</b>
                <span
                  class="notes"
                  role="group"
                  :aria-label="t(`preparation.valeur.axe.${a}`)"
                >
                  <button
                    v-for="n in [1, 2, 3, 4, 5]"
                    :key="n"
                    type="button"
                    :aria-pressed="notes[a] === n"
                    @click="notes[a] = n"
                  >{{ n }}</button>
                </span>
                <small>{{ t(`preparation.valeur.axe.aide_${a}`) }}</small>
              </div>
              <div>
                <label
                  class="k"
                  for="wz-va"
                >{{ t('preparation.valeur.attendue') }}</label>
                <textarea
                  id="wz-va"
                  v-model="valeurAttendue"
                />
              </div>
            </template>

            <!-- Macro-chiffrage -->
            <template v-else-if="etapeCourante.genre === 'chiffrage' && !porteB">
              <div class="encart">
                <span class="petit">{{ taille !== null ? t('preparation.chiffrage.taille', { taille: t(`preparation.chiffrage.tailles.${taille}`), fourchette: t(`preparation.chiffrage.fourchettes.${taille}`) }) : t('preparation.chiffrage.sans_taille') }}</span>
              </div>
              <div class="deux">
                <div>
                  <label
                    class="k"
                    for="wz-build"
                  >{{ t('preparation.chiffrage.build') }}</label>
                  <div class="nombre">
                    <input
                      id="wz-build"
                      v-model="build"
                      type="text"
                      inputmode="decimal"
                    > {{ t('preparation.chiffrage.k') }}
                  </div>
                  <span class="calc-cadre">{{ t('preparation.chiffrage.build_defaut') }}</span>
                </div>
                <div>
                  <label
                    class="k"
                    for="wz-run"
                  >{{ t('preparation.chiffrage.run') }}</label>
                  <div class="nombre">
                    <input
                      id="wz-run"
                      v-model="run"
                      type="text"
                      inputmode="decimal"
                    > {{ t('preparation.chiffrage.k_an') }}
                  </div>
                  <span class="aide">{{ t('preparation.chiffrage.run_aide') }}</span>
                </div>
              </div>
              <div class="deux">
                <div>
                  <label
                    class="k"
                    for="wz-dem"
                  >{{ t('preparation.chiffrage.demarrage') }}</label>
                  <select
                    id="wz-dem"
                    v-model="demarrage"
                  >
                    <option
                      v-for="q in trimestres"
                      :key="q"
                      :value="q"
                    >
                      {{ libelleTrimestre(q) }}
                    </option>
                  </select>
                </div>
                <div>
                  <label
                    class="k"
                    for="wz-dur"
                  >{{ t('preparation.chiffrage.duree') }}</label>
                  <select
                    id="wz-dur"
                    v-model.number="duree"
                  >
                    <option
                      v-for="n in [1, 2, 3, 4, 6, 8]"
                      :key="n"
                      :value="n"
                    >
                      {{ t('preparation.chiffrage.trimestres', { n }, n) }}
                    </option>
                  </select>
                </div>
              </div>
              <p
                v-if="parDefautParDuree !== null"
                class="calc-cadre"
                style="margin: 0"
              >
                {{ t('preparation.chiffrage.calc', { k: parDefautParDuree.toLocaleString('fr-FR'), duree: t('preparation.chiffrage.trimestres', { n: duree }, duree) }) }}
              </p>
            </template>

            <!-- Porte B : Chiffrage (maquette porte-b.html) -->
            <template v-else-if="etapeCourante.genre === 'chiffrage'">
              <p
                class="m petit"
                style="margin: 0"
              >
                {{ refA.build > 0 ? t('preparation.chiffrage_b.porte_a', { build: refA.build.toLocaleString('fr-FR'), run: refA.run.toLocaleString('fr-FR'), debut: libelleTrimestre(demarrage), duree: t('preparation.chiffrage.trimestres', { n: duree }, duree) }) : t('preparation.chiffrage.porte_a_vide') }}
              </p>
              <div class="deux">
                <div>
                  <label
                    class="k"
                    for="wz-b"
                  >{{ t('preparation.chiffrage_b.build') }}</label>
                  <div
                    v-if="cumulLotsK !== null"
                    class="nombre"
                  >
                    <b>{{ nombre(cumulLotsK) }}</b> {{ t('preparation.chiffrage.k') }}
                  </div>
                  <span
                    v-if="cumulLotsK !== null"
                    class="calc-cadre"
                  >{{ t('preparation.chiffrage_b.cumul_lots') }}</span>
                  <div
                    v-else
                    class="nombre"
                  >
                    <input
                      id="wz-b"
                      v-model="build"
                      type="text"
                      inputmode="decimal"
                    > {{ t('preparation.chiffrage.k') }}
                  </div>
                  <span
                    v-if="refA.build > 0 && ecartA !== 0"
                    class="ecart"
                  >{{ t('preparation.chiffrage_b.ecart', { ecart: `${ecartA > 0 ? '+' : '−'}${Math.abs(ecartA).toLocaleString('fr-FR')}`, pct: `${ecartA > 0 ? '+' : '−'}${Math.round(Math.abs(ecartA) / refA.build * 100)}` }) }}</span>
                </div>
                <div>
                  <label
                    class="k"
                    for="wz-r"
                  >{{ t('preparation.chiffrage_b.run') }}</label>
                  <div class="nombre">
                    <input
                      id="wz-r"
                      v-model="run"
                      type="text"
                      inputmode="decimal"
                    > {{ t('preparation.chiffrage.k_an') }}
                  </div>
                </div>
              </div>
              <div>
                <span class="k">{{ t('preparation.chiffrage_b.repartition') }}</span>
                <div class="grille-etal">
                  <label
                    v-for="c in grille"
                    :key="c.trimestre"
                  >{{ libelleTrimestre(c.trimestre) }}<input
                    v-model="c.k"
                    type="text"
                    inputmode="decimal"
                  ><span
                    v-for="x in lotsDuTrimestre(c.trimestre)"
                    :key="x"
                    class="petit m"
                  >{{ x }}</span></label>
                </div>
                <span class="calc-cadre">{{ cumulLotsK !== null ? t('preparation.chiffrage_b.proposees_lots') : t('preparation.chiffrage_b.proposees_egales') }}</span>
                <span :class="totalGrille === buildK ? 'calc-cadre' : 'ecart'">{{ totalGrille === buildK ? t('preparation.chiffrage_b.total_ok', { total: totalGrille.toLocaleString('fr-FR'), debut: demarrage === '' ? '—' : libelleTrimestre(demarrage), duree: t('preparation.chiffrage.trimestres', { n: duree }, duree) }) : t('preparation.chiffrage_b.total_ko', { total: totalGrille.toLocaleString('fr-FR'), build: buildK.toLocaleString('fr-FR') }) }}</span>
                <button
                  type="button"
                  class="btn l petit"
                  data-testid="repartir-build"
                  @click="repartirGrille"
                >
                  {{ t('preparation.chiffrage_b.repartir') }}
                </button>
                <span
                  v-if="depassementLots > 0"
                  class="ecart"
                >{{ t('preparation.lots.depasse', { n: depassementLots }, depassementLots) }}</span>
              </div>
              <div>
                <span class="k">{{ t('preparation.chiffrage_b.sous_enveloppes') }}</span>
                <table>
                  <template
                    v-for="(l, i) in sousEnv"
                    :key="i"
                  >
                    <tr>
                      <td>
                        <input
                          v-model="l.libelle"
                          type="text"
                          :aria-label="t('preparation.chiffrage_b.libelle')"
                          :placeholder="t('preparation.chiffrage_b.libelle')"
                        >
                      </td>
                      <td>
                        <select
                          v-model="l.nature"
                          :aria-label="t('preparation.chiffrage_b.nature')"
                        >
                          <option value="capex">
                            {{ t('preparation.chiffrage_b.capex') }}
                          </option>
                          <option value="opex">
                            {{ t('preparation.chiffrage_b.opex') }}
                          </option>
                        </select>
                        <select
                          v-model="l.source"
                          :aria-label="t('preparation.chiffrage_b.source')"
                        >
                          <option value="interne">
                            {{ t('preparation.chiffrage_b.interne') }}
                          </option>
                          <option value="externe">
                            {{ t('preparation.chiffrage_b.externe') }}
                          </option>
                        </select>
                      </td>
                      <td class="montant">
                        <div class="nombre">
                          <input
                            v-model="l.k"
                            type="text"
                            inputmode="decimal"
                            :aria-label="t('preparation.chiffrage_b.montant')"
                          > {{ t('preparation.chiffrage.k') }}
                        </div>
                      </td>
                      <td>
                        <button
                          type="button"
                          class="btn l petit"
                          :aria-label="t('preparation.chiffrage_b.retirer_ligne', { n: i + 1 })"
                          @click="retirerSousEnveloppe(i)"
                        >
                          {{ t('preparation.lots.retirer') }}
                        </button>
                      </td>
                    </tr>
                  </template>
                </table>
                <span
                  v-if="sousEnv.length > 0"
                  :class="totalSousEnv === buildK ? 'calc-cadre' : 'ecart'"
                >{{ totalSousEnv === buildK ? t('preparation.chiffrage_b.se_ok', { total: nombre(totalSousEnv) }) : t('preparation.chiffrage_b.se_ko', { total: nombre(totalSousEnv), build: nombre(buildK) }) }}</span>
                <button
                  type="button"
                  class="btn l petit"
                  @click="ajouterSousEnveloppe"
                >
                  {{ t('preparation.chiffrage_b.ajouter') }}
                </button>
              </div>
            </template>
            <template v-else-if="etapeCourante.genre === 'charge'">
              <p
                class="m petit"
                style="margin: 0"
              >
                {{ t('preparation.charge.aide') }}
              </p>
              <div class="deux">
                <div>
                  <span class="k">{{ t('preparation.charge.pct') }}</span><div class="nombre">
                    <input
                      v-model="pct"
                      type="text"
                    > {{ t('preparation.charge.unite_pct') }}
                  </div><span class="aide">{{ porteB ? t('preparation.charge.aide_pct_b', { annee: anneeExercice, pct: chargeServeur?.proposePct ?? 15 }) : t('preparation.charge.pct_aide') }}</span>
                </div>
                <div>
                  <span class="k">{{ t('preparation.charge.jours') }}</span><div class="nombre">
                    <input
                      v-model="jours"
                      type="text"
                    > {{ t('preparation.charge.unite_jh') }}
                  </div><span class="aide">{{ porteB && jhConverti !== null ? t('preparation.charge.aide_jours_b', { pct: pct || '0', jh: jhConverti }) : t('preparation.charge.jours_aide') }}</span>
                </div>
              </div>
            </template>

            <!-- Complexité -->
            <template v-else-if="etapeCourante.genre === 'complexite'">
              <p
                class="m petit"
                style="margin: 0"
              >
                {{ t('preparation.complexite.aide') }}
              </p>
              <button
                type="button"
                class="btn"
                data-testid="proposer-complexite"
                :disabled="envoi"
                @click="calculer"
              >
                {{ t('preparation.complexite.proposer') }}
              </button>
              <div class="encart">
                <span
                  class="k"
                  style="margin: 0"
                >{{ t('preparation.complexite.calculee') }}</span>
                <span class="gros">{{ te(`validation.complexite.niveau.${niveauComplexite}`) ? t(`validation.complexite.niveau.${niveauComplexite}`) : niveauComplexite }}</span>
                <span class="petit m">{{ justificationComplexite !== '' ? justificationComplexite : (niveauComplexite === '' ? t('preparation.complexite.aucune') : '') }}</span>
              </div>
            </template>

            <!-- Architecture simple -->
            <template v-else-if="etapeCourante.genre === 'archi'">
              <div>
                <span class="k">{{ t('preparation.archi.applis') }}</span>
                <div class="puces">
                  <span
                    v-for="a in applisTouchees"
                    :key="a"
                    class="pill"
                  >{{ titreAppli(a) }}</span>
                  <select
                    v-if="ajoutAppli"
                    :aria-label="t('preparation.archi.ajouter')"
                    @change="ajouterAppli"
                  >
                    <option value="">
                      {{ t('preparation.archi.choisir') }}
                    </option>
                    <option
                      v-for="x in applications.filter((y) => !applisTouchees.includes(y.id))"
                      :key="x.id"
                      :value="x.id"
                    >
                      {{ x.titre }}
                    </option>
                  </select>
                  <button
                    v-else
                    type="button"
                    class="puce"
                    @click="ajoutAppli = true"
                  >
                    {{ t('preparation.archi.ajouter') }}
                  </button>
                </div>
                <span class="aide">{{ t('preparation.archi.applis_aide') }}</span>
              </div>
              <div>
                <span class="k">{{ t('preparation.archi.nouveau') }}</span>
                <div class="puces">
                  <button
                    v-for="o in ['marche', 'dev', 'materiel']"
                    :key="o"
                    type="button"
                    class="puce"
                    :aria-pressed="nouveau === o"
                    @click="nouveau = o"
                  >
                    {{ t(`preparation.archi.${o}`) }}
                  </button>
                </div>
              </div>
              <div>
                <label
                  class="k"
                  for="wz-archi"
                >{{ t('preparation.archi.trois_lignes') }}</label>
                <textarea
                  id="wz-archi"
                  v-model="texteArchi"
                />
              </div>
              <div class="deux">
                <div class="depot">
                  {{ t('preparation.archi.schema') }}
                </div>
                <div class="encart">
                  <b>{{ t('preparation.archi.aide_titre') }}</b>
                  <span class="petit m">{{ t('preparation.archi.aide_texte') }}</span>
                  <button
                    type="button"
                    class="btn"
                    style="justify-self: start"
                    :aria-pressed="aideArchitecte"
                    @click="aideArchitecte = !aideArchitecte"
                  >
                    {{ aideArchitecte ? t('preparation.archi.aide_demandee') : t('preparation.archi.aide_bouton') }}
                  </button>
                </div>
              </div>
            </template>

            <!-- Portefeuille et origine -->
            <template v-else-if="etapeCourante.genre === 'origine'">
              <div class="deux">
                <div>
                  <span class="k">{{ t('preparation.origine.portefeuille') }}</span>
                  <span
                    class="pill ok"
                    style="font-size: 0.85rem"
                  >{{ t('preparation.origine.choisi', { nom: nomPortefeuille || '—' }) }}</span>
                </div>
                <div>
                  <label
                    class="k"
                    for="wz-ori"
                  >{{ t('preparation.origine.origine') }}</label>
                  <select
                    id="wz-ori"
                    v-model="origine"
                  >
                    <option value="">
                      {{ t('preparation.origine.choisir') }}
                    </option>
                    <option
                      v-for="o in origines"
                      :key="o"
                      :value="o"
                    >
                      {{ o }}
                    </option>
                  </select>
                  <span class="aide">{{ t('preparation.origine.aide') }}</span>
                </div>
              </div>
            </template>

            <!-- Lots -->
            <template v-else-if="etapeCourante.genre === 'lots'">
              <div class="deux">
                <div>
                  <label
                    class="k"
                    for="wz-pl-d"
                  >{{ t('preparation.chiffrage.demarrage') }}</label>
                  <select
                    id="wz-pl-d"
                    v-model="demarrage"
                  >
                    <option
                      v-for="q in trimestresChoix"
                      :key="q"
                      :value="q"
                    >
                      {{ libelleTrimestre(q) }}
                    </option>
                  </select>
                </div>
                <div>
                  <label
                    class="k"
                    for="wz-pl-n"
                  >{{ t('preparation.chiffrage.duree') }}</label>
                  <select
                    id="wz-pl-n"
                    v-model.number="duree"
                    data-testid="duree-initiative"
                  >
                    <option
                      v-for="n in DUREES_INITIATIVE"
                      :key="n"
                      :value="n"
                    >
                      {{ t('preparation.chiffrage.trimestres', { n }, n) }}
                    </option>
                  </select>
                </div>
              </div>
              <span
                class="aide"
                style="margin-top: -0.4rem"
              >{{ t('preparation.lots.calendrier_une_fois') }}</span>
              <div>
                <span class="k">{{ t('preparation.lots.decouper') }}</span>
                <div
                  class="radios"
                  style="display: flex; gap: 0.4rem"
                >
                  <button
                    type="button"
                    class="puce"
                    :aria-pressed="avecLots"
                    @click="avecLots = true"
                  >
                    {{ t('preparation.lots.oui_lots') }}
                  </button>
                  <button
                    type="button"
                    class="puce"
                    :aria-pressed="!avecLots"
                    @click="avecLots = false"
                  >
                    {{ t('preparation.lots.non_bloc') }}
                  </button>
                </div>
                <span class="aide">{{ t('preparation.lots.aide_decouper') }}</span>
              </div>
              <div
                v-if="!avecLots"
                class="deux"
              >
                <div>
                  <label
                    class="k"
                    for="wz-pl-eq"
                  >{{ t('preparation.lots.equipe_realise') }}</label>
                  <select
                    id="wz-pl-eq"
                    v-model="equipeUnique"
                  >
                    <option value="">
                      {{ t('preparation.lots.aucune_equipe') }}
                    </option>
                    <option
                      v-for="q in equipes"
                      :key="q.id"
                      :value="q.id"
                    >
                      {{ aLibelleEquipe(q) }}
                    </option>
                  </select>
                </div>
              </div>
              <template v-else>
                <div
                  v-for="(l, i) in lotsALister"
                  :key="i"
                  class="lot"
                >
                  <label><span class="k">{{ t('preparation.lots.lot') }}</span><input
                    v-model="l.titre"
                    type="text"
                  ></label>
                  <label><span class="k">{{ t('preparation.lots.debut') }}</span>
                    <select v-model="l.demarrage">
                      <option value="">{{ i === 0 ? t('preparation.lots.au_demarrage') : t('preparation.lots.a_la_suite') }}</option>
                      <option
                        v-for="q in trimestresChoix"
                        :key="q"
                        :value="q"
                      >{{ libelleTrimestre(q) }}</option>
                    </select></label>
                  <label><span class="k">{{ t('preparation.lots.duree') }}</span>
                    <select v-model.number="l.duree">
                      <option
                        v-for="n in [1, 2, 3, 4, 5, 6, 7, 8]"
                        :key="n"
                        :value="n"
                      >{{ t('preparation.chiffrage.trimestres', { n }, n) }}</option>
                    </select></label>
                  <label><span class="k">{{ t('preparation.lots.equipe') }}</span>
                    <select v-model="l.equipe">
                      <option value="">{{ t('preparation.lots.aucune_equipe') }}</option>
                      <option
                        v-for="q in equipes"
                        :key="q.id"
                        :value="q.id"
                      >{{ aLibelleEquipe(q) }}</option>
                    </select></label>
                  <label><span class="k">{{ t('preparation.lots.budget') }}</span><span class="nombre"><input
                    v-model="l.budget"
                    type="text"
                    inputmode="decimal"
                  > {{ t('preparation.lots.unite_k') }}</span></label>
                  <button
                    type="button"
                    class="btn l petit"
                    :aria-label="t('preparation.lots.retirer')"
                    :disabled="l.supprimable === false"
                    @click="retirerLot(i)"
                  >
                    {{ t('preparation.lots.retirer') }}
                  </button>
                  <span
                    v-if="lotAvantChantier(i)"
                    class="ecart"
                    style="grid-column: 1 / -1"
                    data-testid="lot-avant-chantier"
                  >{{ t('preparation.lots.avant_chantier', { trimestre: libelleTrimestre(debutLot(i)) }) }}</span>
                </div>
                <button
                  type="button"
                  class="btn l petit"
                  style="justify-self: start"
                  @click="lotsALister.push({ titre: '', demarrage: '', duree: 1, equipe: '', budget: '' })"
                >
                  {{ t('preparation.lots.ajouter') }}
                </button>
                <span
                  v-if="cumulLotsK !== null"
                  class="calc-cadre"
                >{{ t('preparation.lots.cumul', { k: nombre(cumulLotsK) }) }}</span>
              </template>
              <span
                v-if="depassementLots > 0"
                class="ecart"
              >{{ t('preparation.lots.depasse', { n: depassementLots }, depassementLots) }}</span>
              <div class="encart">
                <b>{{ t('preparation.lots.charge_titre') }}</b>
                <span class="petit">{{ t('preparation.lots.charge_aide', { jt: apercuCharge === null ? 52.5 : apercuCharge.joursProductifsTrimestre, an: apercuCharge === null ? 210 : apercuCharge.joursProductifsTrimestre * 4 }) }}</span>
                <template v-if="chargeLots !== null">
                  <span
                    v-for="(ligne, k) in chargeLots.lignes"
                    :key="k"
                    class="petit"
                    :class="{ ecart: ligne.surcharge }"
                  >{{ ligne.texte }}</span>
                  <span
                    v-if="chargeLots.surcharge"
                    class="petit ecart"
                  >{{ t('preparation.lots.surcharge_signalee') }}</span>
                </template>
                <span
                  v-else
                  class="petit m"
                >{{ t('preparation.lots.sans_equipe') }}</span>
              </div>
            </template>

            <!-- Note de cadrage -->
            <template v-else-if="etapeCourante.genre === 'cadrage'">
              <div
                class="encart"
                style="grid-template-columns: 1fr auto; align-items: center"
              >
                <span class="petit">{{ documentDepose === '' ? t('preparation.cadrage.aucun_document') : remplie ? t('preparation.cadrage.rempli', { nom: documentDepose }) : t('preparation.cadrage.depose', { nom: documentDepose }) }}</span>
                <button
                  type="button"
                  class="btn"
                  data-testid="remplir-assistant"
                  :disabled="documentDepose === '' || envoi"
                  @click="remplirAvecAssistant"
                >
                  {{ t('preparation.cadrage.assistant') }}
                </button>
              </div>
              <div>
                <label
                  class="k"
                  for="wz-per"
                >{{ t('preparation.cadrage.perimetre') }}</label>
                <textarea
                  id="wz-per"
                  v-model="perimetre"
                />
              </div>
              <div>
                <span class="k">{{ t('preparation.cadrage.enjeux') }}</span>
                <div class="puces">
                  <button
                    v-for="o in enjeuxArbre"
                    :key="o.id"
                    type="button"
                    class="puce"
                    :aria-pressed="enjeuxVises.includes(o.id)"
                    @click="basculerEnjeu(o.id)"
                  >
                    {{ o.code }} · {{ o.titre }}
                  </button>
                  <span
                    v-if="enjeuxArbre.length === 0"
                    class="aide"
                  >{{ t('preparation.creation.objectifs_aucun') }}</span>
                </div>
              </div>
              <div>
                <div>
                  <label
                    class="k"
                    for="wz-hors"
                  >{{ t('preparation.cadrage.hors') }}</label><textarea
                    id="wz-hors"
                    v-model="hors"
                    rows="3"
                  />
                </div>
              </div>
            </template>

            <!-- Documents -->
            <template v-else-if="etapeCourante.genre === 'documents'">
              <p
                class="m petit"
                style="margin: 0"
              >
                {{ t('preparation.documents_b.aide') }}
              </p>
              <div
                v-for="code in DOCUMENTS_GOUVERNANCE"
                :key="code"
                class="doc"
              >
                <div>
                  <label
                    class="k"
                    :for="`wz-doc-${code}`"
                  >{{ t(`preparation.document_b.${code}`) }}</label><input
                    :id="`wz-doc-${code}`"
                    v-model="urlsDocs[code]"
                    type="text"
                    :placeholder="t('preparation.document.lien')"
                  >
                </div>
                <span class="m petit">{{ t('preparation.documents_b.ou') }}</span>
                <label
                  class="depot"
                  style="grid-column: 1 / -1; cursor: pointer"
                  @dragover.prevent
                  @drop.prevent="deposerFichier(code, $event.dataTransfer?.files?.[0])"
                >
                  <input
                    type="file"
                    class="visuel-cache"
                    accept=".pdf,.docx,.pptx,.xlsx,.md,.png,.jpg"
                    :data-testid="`depot-${code}`"
                    @change="deposerFichier(code, ($event.target as HTMLInputElement).files?.[0])"
                  >
                  {{ nomsDeposes[code] !== undefined ? t('preparation.documents_b.depose', { nom: nomsDeposes[code] }) : t('preparation.documents_b.deposer') }}
                </label>
                <span
                  v-if="nomsDeposes[code] === undefined && revue?.attendus.some((a) => a.code === code && a.statut === 'fourni')"
                  class="calc-cadre"
                >{{ t('preparation.documents_b.fourni') }}</span>
              </div>
            </template>
            <template v-else-if="etapeCourante.genre === 'document'">
              <div class="doc">
                <div>
                  <span class="k">{{ porteB && te(`preparation.document_b.${etapeCourante.code}`) ? t(`preparation.document_b.${etapeCourante.code}`) : libelleAttendu(etapeCourante.code) }}</span><input
                    v-model="url"
                    type="text"
                    :placeholder="t('preparation.document.lien')"
                  >
                </div>
                <span class="m petit">{{ t('preparation.document.ou') }}</span>
                <div
                  class="depot"
                  style="grid-column: 1 / -1"
                >
                  {{ t('preparation.document.depot') }}
                </div>
              </div>
              <div v-if="!porteB">
                <label
                  class="k"
                  for="wz-lib"
                >{{ t('preparation.document.libelle') }}</label><input
                  id="wz-lib"
                  v-model="libelleDoc"
                  type="text"
                >
              </div>
            </template>

            <!-- Avis d'architecture -->
            <template v-else-if="etapeCourante.genre === 'avis'">
              <div
                v-if="revue.avisPrealable.etat !== 'a_demander'"
                class="encart"
              >
                <b>{{ revue.avisPrealable.seance ? t('preparation.avis.demande_seance', { date: date(revue.avisPrealable.seance.date) }) : t('preparation.avis.demande') }}</b>
                <span class="petit m">{{ t('preparation.avis.demande') }}</span>
              </div>
              <template v-else>
                <p
                  class="m petit"
                  style="margin: 0"
                >
                  {{ t('preparation.avis.aide') }}
                </p>
                <div
                  v-if="(revue.avisPrealable.seancesPossibles ?? []).length > 0"
                  class="choix-seance"
                >
                  <label
                    v-for="s in revue.avisPrealable.seancesPossibles"
                    :key="s.id"
                    class="seance"
                  ><input
                    v-model="seanceAvis"
                    type="radio"
                    name="da"
                    :value="s.id"
                  ><span class="d"><b>{{ t('preparation.avis.seance', { date: dateLongue(s.date) }) }}</b><br><span class="petit m">{{ sousLigneSeance(s, 'demandes') }}</span></span></label>
                </div>
                <span
                  v-else
                  class="aide"
                >{{ t('preparation.avis.aucune') }}</span>
                <span class="aide">{{ t('preparation.avis.joint') }}</span>
              </template>
            </template>

            <!-- Attendu sans genre connu -->
            <template v-else>
              <p
                class="m petit"
                style="margin: 0"
              >
                {{ t('preparation.fiche.texte') }}
              </p>
              <button
                type="button"
                class="btn"
                style="justify-self: start"
                @click="emit('ouvrirFiche', etapeCourante.onglet)"
              >
                {{ t('preparation.fiche.ouvrir') }}
              </button>
            </template>
          </template>

          <!-- Inscription -->
          <template v-else>
            <div
              v-if="inscritLe === null"
              class="deux"
              style="align-items: start"
            >
              <div style="display: grid; gap: 0.5rem">
                <h3>{{ t('preparation.inscription.titre', { porte: nomPorte }) }}</h3>
                <template v-if="porteB">
                  <template
                    v-for="g in groupesB"
                    :key="g.groupe"
                  >
                    <div class="groupe">
                      {{ t(`preparation.groupe.${g.groupe}`) }}
                    </div>
                    <ul class="attendus">
                      <li
                        v-for="x in g.lignes"
                        :key="x.code"
                      >
                        <span :class="['pill', x.statut === 'fourni' ? 'ok' : x.statut === 'partiel' || (x.code === 'avis_da' && avisDemande) ? 'att' : '']">{{ statutLib(x.statut, x.code) }}</span><span :class="{ fourni: x.statut === 'fourni' }">{{ x.libelle }}</span>
                      </li>
                    </ul>
                  </template>
                </template>
                <ul
                  v-else
                  class="attendus"
                >
                  <li
                    v-for="a in revue.attendus"
                    :key="a.code"
                  >
                    <span :class="['pill', a.statut === 'fourni' ? 'ok' : a.statut === 'partiel' || (a.code === 'avis_da' && avisDemande) ? 'att' : '']">{{ statutLib(a.statut, a.code) }}</span><span :class="{ fourni: a.statut === 'fourni' }">{{ libelleAttendu(a.code) }}</span>
                  </li>
                </ul>
                <p
                  class="petit"
                  style="margin: 0"
                  :style="{ color: nbManquants === 0 ? 'var(--statut-conforme)' : 'var(--texte-attente)' }"
                >
                  {{ nbManquants === 0 ? t('preparation.inscription.complet') : t(porteB ? 'preparation.inscription.manque_b' : 'preparation.inscription.manque', { n: nbManquants }, nbManquants) }}
                  <template v-if="porteB && revue.avisPrealable.etat !== 'favorable' && nbManquants > 0">
                    {{ t('preparation.inscription.manque_avis') }}
                  </template>
                </p>
              </div>
              <div style="display: grid; gap: 0.5rem">
                <h3>{{ t('preparation.inscription.seance') }}</h3>
                <p
                  v-if="!peutInscrire"
                  class="petit m"
                  style="margin: 0"
                >
                  {{ t('preparation.inscription.interdit') }}
                </p>
                <p
                  v-else-if="seancesOuvertes.length === 0"
                  class="petit m"
                  style="margin: 0"
                >
                  {{ t('preparation.inscription.aucune') }}
                </p>
                <div
                  v-else
                  class="choix-seance"
                >
                  <label
                    v-for="s in seancesOuvertes"
                    :key="s.id"
                    class="seance"
                  ><input
                    v-model="seance"
                    type="radio"
                    name="s"
                    :value="s.id"
                  ><span class="d"><b>{{ t('preparation.inscription.comite', { date: dateLongue(s.date) }) }}</b><br><span class="petit m">{{ sousLigneSeance(s, 'inscriptions') }}</span></span></label>
                </div>
                <p
                  class="petit m"
                  style="margin: 0"
                >
                  {{ t('preparation.inscription.dossier', { porte: nomPorte }) }}
                </p>
              </div>
            </div>
            <div v-else>
              <h2>{{ t('preparation.inscription.fait', { date: inscritLe === '' ? '—' : date(inscritLe) }) }}</h2>
            </div>
          </template>
        </template>
      </div>
      <div
        v-if="chargee && revue !== undefined"
        class="pied"
      >
        <button
          type="button"
          class="btn"
          :disabled="rang === 0 || inscritLe !== null"
          @click="precedent"
        >
          {{ t('preparation.precedent') }}
        </button>
        <span
          class="m petit"
          style="margin-right: auto"
        >{{ enInscription ? t('preparation.derniere') : t(porteB ? 'preparation.position_b' : 'preparation.position', { n: rang + 1, total }) }}</span>
        <button
          v-if="etapeCourante !== undefined && etapeCourante.genre !== 'fiche'"
          type="button"
          class="btn l"
          :disabled="envoi"
          data-testid="preparation-quitter"
          @click="enregistrer(true)"
        >
          {{ t('preparation.quitter') }}
        </button>
        <button
          v-else
          type="button"
          class="btn l"
          @click="preparation.fermer()"
        >
          {{ inscritLe === null ? t('preparation.quitter') : t('preparation.fermer') }}
        </button>
        <button
          v-if="etapeCourante !== undefined && etapeCourante.genre !== 'fiche'"
          type="button"
          class="btn p"
          :disabled="envoi"
          data-testid="preparation-suivant"
          @click="enregistrer()"
        >
          {{ libelleSuivant }}
        </button>
        <button
          v-else-if="etapeCourante !== undefined"
          type="button"
          class="btn p"
          @click="passer"
        >
          {{ t('preparation.passer') }}
        </button>
        <button
          v-else-if="inscritLe === null && peutInscrire && seancesOuvertes.length > 0"
          type="button"
          class="btn p"
          :disabled="envoi || seance === ''"
          data-testid="preparation-inscrire"
          @click="inscrire"
        >
          {{ libelleSuivant }}
        </button>
      </div>
    </section>
  </div>
</template>
