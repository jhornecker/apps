<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import GrilleTemps from '~/components/planification/GrilleTemps.vue'
import FormulaireDependance from '~/components/dependances/FormulaireDependance.vue'
import Pill from '~/components/socle/Pill.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import type { Ligne } from '~/utils/tableau'
import FormulaireLot from './FormulaireLot.vue'
import { type DependanceApi, type DependancesInitiativeApi } from '~/utils/dependances'
import type { LotsInitiativeApi } from '~/utils/lots'
import { cheminCoude, placeDansFenetre } from '~/utils/planification'
import { anneesDisponibles, dureeApresRedimensionnement, dureeDePeriode, enveloppe, externesDe, fenetrePlanning, lignesExternes, apercuPlacements, placementsServis } from '~/utils/planning-initiative'
import { useEnvoi } from '~/composables/useEnvoi'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { estTrimestre, fenetreDepuisAnnee, indexTrimestre, partiesTrimestre, trimestreDeDate, trimestreDepuisIndex } from '~/utils/trimestres'
import { couleurNiveauAlerte } from '~/utils/statuts'

/**
 * Onglet « Planning » d'une initiative : les lots se succèdent dans l'ordre (durée en trimestres, à partir de la date souhaitée), les autres
 * projets liés sont des lignes en pointillé (leur période vient du scénario affiché, à défaut elle est estimée avec la même règle), les
 * dépendances des connecteurs (vert : tenue, rouge : non tenue). On règle la durée d'un lot en tirant son bord droit (ou aux flèches) ;
 * « Lier un autre projet » puis un clic sur la cible crée le lien. C'est une lecture d'ordre et de durée : les dates de scénario restent
 * celles de la planification. Tout est calculé par le serveur ou par `utils/planning-initiative.ts` ; ce composant dessine.
 */
const props = defineProps<{ id: string }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const api = useApi()

const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const lots = ref<LotsInitiativeApi | undefined>(undefined)
const deps = ref<DependancesInitiativeApi | undefined>(undefined)
const choisi = ref<string | undefined>(undefined)
const nouveau = ref(false)
/** Lot depuis lequel on choisit une cible dans le graphique (mode « lier »). */
const modeLien = ref<string | undefined>(undefined)
const lienDepuis = ref<string | undefined>(undefined)
const cibleLien = ref<string | undefined>(undefined)
const modifierLot = ref<string | undefined>(undefined)
const titre = ref('')
const duree = ref('1')
const dureeChoisi = ref('')
const { erreur, dire } = useEnvoi()
const occupe = ref(false)
const grille = ref<InstanceType<typeof GrilleTemps> | null>(null)

const charger = async (): Promise<void> => {
  try {
    const [l, d] = await Promise.all([
      api.lire<LotsInitiativeApi>(`objets/${encodeURIComponent(props.id)}/lots`),
      api.lire<DependancesInitiativeApi>(`objets/${encodeURIComponent(props.id)}/dependances`),
    ])
    lots.value = l
    deps.value = d
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
const surEchap = (e: KeyboardEvent): void => {
  if (e.key === 'Escape') annulerLien()
}
onMounted(() => {
  void charger()
  document.addEventListener('keydown', surEchap)
})
onBeforeUnmount(() => document.removeEventListener('keydown', surEchap))
watch(() => props.id, () => { etat.value = 'chargement'; choisi.value = undefined; anneeChoisie.value = null; annulerLien(); void charger() })

const aujourdhui = new Date().toISOString().slice(0, 10)
/** Ancrage de la fenêtre et du bloc fantôme : le démarrage de l'initiative (aucun lot n'en dépend au repos), à défaut le trimestre courant. */
const departBase = computed(() => {
  const d = lots.value?.demarrage
  return estTrimestre(d) ? d : (trimestreDeDate(aujourdhui) ?? '2026-T1')
})
/** Décalage en cours de tirage de la barre de l'initiative (en trimestres) : tout le planning suit en direct. */
const decalage = ref(0)
const anneeFigee = ref<number | null>(null)
const depart = computed(() => trimestreDepuisIndex(indexTrimestre(departBase.value) + decalage.value))
const externes = computed(() => externesDe(deps.value?.noeuds ?? []))

/** Période d'un projet lié : celle du scénario, sinon l'estimation que le serveur sert avec les dépendances (date souhaitée et durées de sa propre initiative). */
const periodeExterne = (cle: string, propre: { debut: string; fin: string } | null): { debut: string; fin: string; estimee: boolean } | null => {
  if (propre !== null) return { ...propre, estimee: false }
  const p = deps.value?.periodesEstimees[cle]
  return p === undefined ? null : { ...p, estimee: true }
}
const lignes = computed(() => lignesExternes(externes.value).map((x) => ({ ...x, periodeAffichee: periodeExterne(x.cle, x.periode) })))

/** Durée en cours de réglage (tirage du bord) par lot : les lots suivants se décalent en direct. */
const apercu = ref<Record<string, number>>({})
/** Au repos : les périodes que le serveur sert ; pendant un tirage seulement : l'aperçu local (la relecture du serveur fait foi au relâcher). */
const placement = computed(() => {
  const lotsServis = lots.value?.lots ?? []
  return decalage.value === 0 && Object.keys(apercu.value).length === 0 ? placementsServis(lotsServis) : apercuPlacements(lotsServis, lots.value?.demarrage ?? null, decalage.value, apercu.value)
})
/** Emplacement d'un lot dans la fenêtre ; `null` : lot à dater (sans barre) ou hors de la période affichée. */
const placeLot = (l: { debut: string | null; duree: number }) => (l.debut === null ? null : place(l.debut, l.duree))
const englobe = computed(() => enveloppe(placement.value))
const annees = computed(() => anneesDisponibles(depart.value, placement.value.flatMap((l) => (l.debut === null || l.fin === null ? [] : [{ debut: l.debut, fin: l.fin }])), lignes.value.map((x) => ({ periode: x.periodeAffichee }))))
const modifiable = computed(() => lots.value?.modifiable === true)
const aDesLots = computed(() => (lots.value?.lots.length ?? 0) > 0)
/** Reste à découper et taille en cours de réglage (tirage du bord de l'initiative). */
const resteApercu = ref<number | null>(null)
const tailleApercu = ref<number | null>(null)
const resteAffiche = computed(() => (aDesLots.value ? (resteApercu.value ?? lots.value?.reste ?? 0) : 0))
const tailleSansLot = computed(() => tailleApercu.value ?? lots.value?.dureeTrimestres ?? 1)
/** Barre de l'initiative : ses lots mis bout à bout ; sans lot, un seul bloc de la taille de l'initiative. */
const enveloppeAffichee = computed(() =>
  aDesLots.value
    ? englobe.value
    : { debut: depart.value, duree: tailleSansLot.value, fin: trimestreDepuisIndex(indexTrimestre(depart.value) + tailleSansLot.value - 1) },
)
const tailleTotale = computed(() => (aDesLots.value ? (englobe.value?.duree ?? 0) + resteAffiche.value : tailleSansLot.value))

/** Année de départ proposée : celle de la date souhaitée, ou du plus ancien projet lié ; l'utilisateur peut en choisir une autre. */
const anneeAuto = computed(() => Number((fenetrePlanning(depart.value, lignes.value.flatMap((x) => (x.periodeAffichee === null ? [] : [x.periodeAffichee.debut])))[0] ?? depart.value).slice(0, 4)))
const anneeChoisie = ref<number | null>(null)
const annee = computed(() => anneeFigee.value ?? anneeChoisie.value ?? anneeAuto.value)
const fenetre = computed(() => fenetreDepuisAnnee(annee.value))

// Rangées : 0 initiative, 1..n lots, puis « nouveau lot », puis les autres projets.
const rangeeLot = (i: number): number => 1 + i
const rangeeNouveau = computed(() => 1 + placement.value.length)
const rangeeExterne = (cle: string): number => rangeeNouveau.value + 1 + lignes.value.findIndex((x) => x.cle === cle)
const nbRangees = computed(() => Math.max(3, rangeeNouveau.value + 1 + lignes.value.length))
const n = computed(() => fenetre.value.length)

const place = (debut: string, d: number) => placeDansFenetre(fenetre.value, debut, d)
const gauche = (p: { colonne: number }): number => (p.colonne - 1) / n.value
const droite = (p: { colonne: number; etendue: number }): number => (p.colonne - 1 + p.etendue) / n.value
const colonnes = (p: { colonne: number; etendue: number }): string => `${String(p.colonne)} / span ${String(p.etendue)}`
/** Un projet lié hors de la période affichée n'est pas perdu : un bloc d'un trimestre au bord de la grille, du côté où il se trouve, porte le lien. */
const bordExterne = (cle: string): 'gauche' | 'droite' | null => {
  const p = lignes.value.find((x) => x.cle === cle)?.periodeAffichee
  const premier = fenetre.value[0]
  const dernier = fenetre.value.at(-1)
  if (p === null || p === undefined || premier === undefined || dernier === undefined || place(p.debut, dureeDePeriode(p)) !== null) return null
  return indexTrimestre(p.debut) > indexTrimestre(dernier) ? 'droite' : indexTrimestre(p.fin) < indexTrimestre(premier) ? 'gauche' : null
}
const blocExterne = (cle: string) => {
  const p = lignes.value.find((x) => x.cle === cle)?.periodeAffichee
  if (p === null || p === undefined) return null
  const direct = place(p.debut, dureeDePeriode(p))
  if (direct !== null) return direct
  const bord = bordExterne(cle)
  return bord === null ? null : place(bord === 'droite' ? (fenetre.value.at(-1) as string) : (fenetre.value[0] as string), 1)
}
const classeLien = (niveau: string | null, etat: string): string => (niveau === 'rouge' ? 'rouge' : niveau === 'orange' ? 'orange' : etat === 'tenue' ? 'tenue' : 'neutre')

type Lien = { cle: string; d: string; classe: string }
const liens = computed<readonly Lien[]>(() => {
  const resultat: Lien[] = []
  const posees = placement.value.map((l) => placeLot(l))
  const indexLot = (id: string): number => placement.value.findIndex((l) => l.id === id)
  posees.forEach((p, i) => {
    const suivant = posees[i + 1]
    if (p !== null && suivant !== null && suivant !== undefined) resultat.push({ cle: `seq-${String(i)}`, d: cheminCoude({ x1: droite(p), x2: gauche(suivant), ligne1: rangeeLot(i), ligne2: rangeeLot(i + 1) }), classe: 'sequence' })
  })
  // Liens entre lots de la même initiative : le prérequis finit, le lot qui attend commence.
  for (const noeud of deps.value?.noeuds ?? []) {
    for (const d of noeud.dependDe) {
      if (d.cibleInitiative !== props.id) continue
      const iSource = indexLot(noeud.noeud)
      const iCible = indexLot(d.cibleResolue ?? d.cible)
      const ps = iSource < 0 ? null : posees[iSource]
      const pc = iCible < 0 ? null : posees[iCible]
      if (ps === null || ps === undefined || pc === null || pc === undefined || iSource === iCible) continue
      resultat.push({ cle: `int-${d.id}`, d: cheminCoude({ x1: droite(pc), x2: gauche(ps), ligne1: rangeeLot(iCible), ligne2: rangeeLot(iSource) }), classe: classeLien(d.alerte?.niveau ?? null, d.etat) })
    }
  }
  for (const e of externes.value) {
    const i = indexLot(e.lot)
    const pl = i < 0 ? null : posees[i]
    const pe = blocExterne(e.cle)
    if (pl === null || pl === undefined || pe === null) continue
    const re = rangeeExterne(e.cle)
    const rl = rangeeLot(i)
    const t12 = e.sens === 'depend'
      ? { x1: droite(pe), x2: gauche(pl), ligne1: re, ligne2: rl }
      : { x1: droite(pl), x2: gauche(pe), ligne1: rl, ligne2: re }
    resultat.push({ cle: `ext-${e.cle}-${e.sens}-${e.lot}`, d: cheminCoude(t12), classe: classeLien(e.niveau, e.etat) })
  }
  return resultat
})

/** Emplacement du lot à poser : le trimestre qui suit la fin du dernier lot (ou le début du planning), un trimestre de large. */
const fantome = computed(() => {
  const fin = englobe.value?.fin
  const debut = fin === undefined ? depart.value : trimestreDepuisIndex(indexTrimestre(fin) + 1)
  return place(debut, aDesLots.value ? Math.max(1, lots.value?.reste ?? 1) : 1)
})
/** Lots et projets liés qui ne tombent pas dans la période affichée : on le dit plutôt que de les laisser disparaître. */
const horsFenetre = computed(
  () => placement.value.filter((l) => l.debut !== null && placeLot(l) === null).length + lignes.value.filter((x) => x.periodeAffichee !== null && blocExterne(x.cle) === null).length + (aDesLots.value && resteAffiche.value > 0 && resteBloc.value === null ? 1 : 0),
)
const libelleDuree = (d: number): string => t('planning.trimestres', { n: d }, d)
const lotChoisi = computed(() => lots.value?.lots.find((l) => l.id === choisi.value))
const choisir = (id: string): void => {
  choisi.value = choisi.value === id ? undefined : id
  dureeChoisi.value = String(placement.value.find((l) => l.id === id)?.duree ?? 1)
  erreur.value = ''
}

const dureeValide = (v: string): number | null => (/^\d{1,2}$/.test(v.trim()) && Number(v) >= 1 && Number(v) <= 40 ? Number(v) : null)
const executer = async (action: () => Promise<unknown>): Promise<boolean> => {
  if (occupe.value) return false
  occupe.value = true
  erreur.value = ''
  try {
    await action()
    await charger()
    emit('change')
    return true
  } catch (e) {
    dire(e)
    return false
  } finally {
    occupe.value = false
  }
}
const poserDuree = (lot: string, d: number): Promise<boolean> => executer(() => api.ecrire('commandes/modifierLot', 'POST', { lot, dureeTrimestres: d }))

const poserDepart = (q: string): Promise<boolean> => executer(() => api.ecrire('commandes/definirDemarrage', 'POST', { id: props.id, demarrage: q }))
const poserTaille = (taille: number): Promise<boolean> => executer(() => api.ecrire('commandes/modifierObjet', 'POST', { id: props.id, champs: { dureeTrimestres: taille } }))
const libelleTrimestre = (q: string): string => t('planification.trimestre', { trimestre: partiesTrimestre(q).trimestre, annee: partiesTrimestre(q).annee })
/** Trimestres proposés pour le démarrage : une année avant celle du planning, deux ans et demi après. */
const optionsDepart = computed(() => Array.from({ length: 24 }, (_, i) => trimestreDepuisIndex((anneeAuto.value - 1) * 4 + i)))
const changerDepart = async (e: Event): Promise<void> => {
  const q = (e.target as HTMLSelectElement).value
  if (/^\d{4}-T[1-4]$/.test(q) && q !== lots.value?.demarrage) await poserDepart(q)
}
const ouvrirNouveau = (valeur = true): void => {
  nouveau.value = valeur
  if (valeur) duree.value = String(Math.max(1, lots.value?.reste ?? 1))
}

const ajouterLot = async (): Promise<void> => {
  const d = dureeValide(duree.value)
  if (titre.value.trim() === '' || d === null) {
    erreur.value = t('planning.erreur_lot')
    return
  }
  const ok = await executer(() => api.ecrire('commandes/ajouterLot', 'POST', { initiative: props.id, titre: titre.value.trim(), dureeTrimestres: d }))
  if (ok) {
    titre.value = ''
    duree.value = '1'
    nouveau.value = false
  }
}
const enregistrerDuree = async (): Promise<void> => {
  const d = dureeValide(dureeChoisi.value)
  if (choisi.value === undefined || d === null) {
    erreur.value = t('planning.erreur_duree')
    return
  }
  await poserDuree(choisi.value, d)
}

// --- Redimensionner un lot : tirer son bord droit (le trimestre est la graduation), ou ←/→ au clavier ---
const tirage = ref<{ id: string; x0: number; d0: number; largeur: number } | undefined>(undefined)
const commencerTirage = (e: PointerEvent, id: string, d0: number): void => {
  if (!modifiable.value || occupe.value) return
  const zone = grille.value?.zone
  const largeurZone = zone?.getBoundingClientRect().width ?? 0
  ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  tirage.value = { id, x0: e.clientX, d0, largeur: largeurZone / n.value }
  apercu.value = { ...apercu.value, [id]: d0 }
}
const tirer = (e: PointerEvent): void => {
  const x = tirage.value
  if (x === undefined) return
  apercu.value = { ...apercu.value, [x.id]: dureeApresRedimensionnement(x.d0, e.clientX - x.x0, x.largeur) }
}
const finirTirage = async (): Promise<void> => {
  const x = tirage.value
  if (x === undefined) return
  tirage.value = undefined
  const d = apercu.value[x.id] ?? x.d0
  if (d !== x.d0) await poserDuree(x.id, d)
  apercu.value = Object.fromEntries(Object.entries(apercu.value).filter(([cle]) => cle !== x.id))
}
const surFleche = async (e: KeyboardEvent, id: string, d0: number): Promise<void> => {
  const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (delta === 0 || !modifiable.value) return
  e.preventDefault()
  const d = Math.min(40, Math.max(1, d0 + delta))
  if (d !== d0) await poserDuree(id, d)
}

// --- Date de démarrage : tirer la barre de l'initiative (un cran = un trimestre) ---
const largeurTrimestre = (): number => (grille.value?.zone?.getBoundingClientRect().width ?? 0) / Math.max(1, n.value)
const tirageDepart = ref<{ x0: number; largeur: number } | undefined>(undefined)
const commencerDepart = (e: PointerEvent): void => {
  if (!modifiable.value || occupe.value) return
  ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  anneeFigee.value = annee.value
  tirageDepart.value = { x0: e.clientX, largeur: largeurTrimestre() }
  decalage.value = 0
}
const tirerDepart = (e: PointerEvent): void => {
  const x = tirageDepart.value
  if (x === undefined || !(x.largeur > 0)) return
  decalage.value = Math.round((e.clientX - x.x0) / x.largeur)
}
const finirDepart = async (): Promise<void> => {
  if (tirageDepart.value === undefined) return
  const cible = depart.value
  const change = decalage.value !== 0
  tirageDepart.value = undefined
  if (change) await poserDepart(cible)
  decalage.value = 0
  anneeFigee.value = null
}

// --- Taille de l'initiative : tirer le bord de sa barre ; avec des lots, cela règle le reste à découper (jamais sous la somme des lots) ---
const tirageTaille = ref<{ x0: number; largeur: number; reste0: number; taille0: number } | undefined>(undefined)
const tailleVisee = (): number => (aDesLots.value ? (lots.value?.minimum ?? 1) + (resteApercu.value ?? lots.value?.reste ?? 0) : (tailleApercu.value ?? lots.value?.dureeTrimestres ?? 1))
const regler = (reste: number, taille: number): void => {
  if (aDesLots.value) resteApercu.value = Math.max(0, reste)
  else tailleApercu.value = Math.min(40, Math.max(1, taille))
}
const commencerTaille = (e: PointerEvent): void => {
  if (!modifiable.value || occupe.value) return
  ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  const reste0 = lots.value?.reste ?? 0
  const taille0 = lots.value?.dureeTrimestres ?? tailleSansLot.value
  tirageTaille.value = { x0: e.clientX, largeur: largeurTrimestre(), reste0, taille0 }
  regler(reste0, taille0)
}
const tirerTaille = (e: PointerEvent): void => {
  const x = tirageTaille.value
  if (x === undefined || !(x.largeur > 0)) return
  const d = Math.round((e.clientX - x.x0) / x.largeur)
  regler(x.reste0 + d, x.taille0 + d)
}
const finirTaille = async (): Promise<void> => {
  const x = tirageTaille.value
  if (x === undefined) return
  tirageTaille.value = undefined
  const voulue = tailleVisee()
  const actuelle = aDesLots.value ? (lots.value?.minimum ?? 1) + x.reste0 : x.taille0
  if (voulue !== actuelle) await poserTaille(voulue)
  resteApercu.value = null
  tailleApercu.value = null
}
const surFlecheTaille = async (e: KeyboardEvent): Promise<void> => {
  const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (delta === 0 || !modifiable.value) return
  e.preventDefault()
  const actuelle = aDesLots.value ? (lots.value?.minimum ?? 1) + (lots.value?.reste ?? 0) : (lots.value?.dureeTrimestres ?? tailleSansLot.value)
  const plancher = aDesLots.value ? (lots.value?.minimum ?? 1) : 1
  const voulue = Math.min(40, Math.max(plancher, actuelle + delta))
  if (voulue !== actuelle) await poserTaille(voulue)
}
const blocEnveloppe = computed(() => {
  const e = enveloppeAffichee.value
  return e === null || e === undefined ? null : place(e.debut, e.duree)
})
/** Reste à découper, à la suite de la barre de l'initiative (borné à la période affichée). */
const resteBloc = computed(() => {
  const p = blocEnveloppe.value
  if (p === null || !aDesLots.value || resteAffiche.value <= 0 || p.coupeApres) return null
  const colonne = p.colonne + p.etendue
  const etendue = Math.min(resteAffiche.value, n.value - colonne + 1)
  return etendue <= 0 ? null : { colonne, etendue }
})

// --- Lier un projet : choisir la cible dans le graphique ---
const demarrerLien = (lot: string): void => {
  modeLien.value = lot
  cibleLien.value = undefined
  lienDepuis.value = undefined
}
const annulerLien = (): void => {
  modeLien.value = undefined
  cibleLien.value = undefined
  lienDepuis.value = undefined
}
const choisirCible = (cle: string): void => {
  if (modeLien.value === undefined) return
  cibleLien.value = cle
  lienDepuis.value = modeLien.value
  modeLien.value = undefined
}
const rechercherCible = (): void => {
  lienDepuis.value = modeLien.value ?? choisi.value ?? deps.value?.noeuds[0]?.noeud ?? props.id
  cibleLien.value = undefined
  modeLien.value = undefined
}
const retirer = async (d: DependanceApi): Promise<void> => {
  await executer(() => api.ecrire('commandes/retirerDependance', 'POST', { source: d.source, cible: d.cible }))
}
const apresFormulaire = async (): Promise<void> => {
  annulerLien()
  modifierLot.value = undefined
  await charger()
}

type LigneTableau = { cle: string; sens: 'depend' | 'requis'; lot: string; d: DependanceApi }
const tableau = computed<readonly LigneTableau[]>(() =>
  (deps.value?.noeuds ?? []).flatMap((x) => [
    ...x.dependDe.map((d) => ({ cle: `${d.id}-d`, sens: 'depend' as const, lot: x.noeud, d })),
    ...x.requisPar.map((d) => ({ cle: `${d.id}-r`, sens: 'requis' as const, lot: x.noeud, d })),
  ]),
)
const ligneTableau = (l: Ligne): LigneTableau => l as LigneTableau
const colonnesLecture: readonly Colonne[] = [
  { cle: 'sens', libelle: t('planning.col.sens'), tri: false },
  { cle: 'lot', libelle: t('planning.col.lot'), tri: false },
  { cle: 'projet', libelle: t('planning.col.projet'), tri: false },
  { cle: 'nature', libelle: t('planning.col.nature'), tri: false },
  { cle: 'criticite', libelle: t('planning.col.criticite'), tri: false },
  { cle: 'etat', libelle: t('planning.col.etat'), tri: false },
  { cle: 'actions', libelle: '', tri: false },
]
const autreProjet = (l: LigneTableau): { id: string; titre: string | null } =>
  l.sens === 'depend' ? { id: l.d.cibleResolue ?? l.d.cible, titre: l.d.cibleTitre } : { id: l.d.source, titre: l.d.sourceTitre }
const etatLibelle = (d: DependanceApi): string => (te(`dependances.etat.${d.etat}`) ? t(`dependances.etat.${d.etat}`) : d.etat)
const couleurEtat = (d: DependanceApi) => (d.alerte === null ? (d.etat === 'tenue' ? 'conforme' : 'brouillon') : couleurNiveauAlerte(d.alerte.niveau))
const nbNonTenues = computed(() => tableau.value.filter((l) => l.d.alerte?.niveau === 'rouge').length)
const libelleLot = (id: string): string => lots.value?.lots.find((l) => l.id === id)?.titre ?? id
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !lots || !deps"
    @reessayer="charger"
  />
  <div
    v-else
    class="planning"
  >
    <MessageErreur
      :message="erreur"
      classe="alerte"
    />

    <Carte :titre="t('planning.titre')">
      <template #action>
        <div class="actions">
          <label>
            <span class="sr-only">{{ t('planning.demarrage') }}</span>
            <select
              class="selecteur"
              :disabled="!modifiable"
              :title="t('planning.demarrage_aide')"
              :value="lots.demarrage ?? ''"
              @change="changerDepart"
            >
              <option
                v-if="lots.demarrage === null"
                value=""
              >{{ t('planning.demarrage_vide') }}</option>
              <option
                v-for="q in optionsDepart"
                :key="q"
                :value="q"
              >{{ t('planning.demarrage_valeur', { trimestre: libelleTrimestre(q) }) }}</option>
            </select>
          </label>
          <label>
            <span class="sr-only">{{ t('planning.annee') }}</span>
            <select
              class="selecteur"
              :value="annee"
              @change="anneeChoisie = Number(($event.target as HTMLSelectElement).value)"
            >
              <option
                v-for="a in annees"
                :key="a"
                :value="a"
                :selected="a === annee"
              >{{ t('planning.annee_valeur', { debut: a, fin: a + 1 }) }}</option>
            </select>
          </label>
          <template v-if="modifiable">
            <button
              type="button"
              class="bouton"
              @click="ouvrirNouveau(!nouveau)"
            >
              {{ t('planning.lot_plus') }}
            </button>
            <button
              type="button"
              class="bouton principal"
              @click="demarrerLien(choisi ?? placement[0]?.id ?? id)"
            >
              {{ t('planning.dependance_plus') }}
            </button>
          </template>
        </div>
      </template>
      <p
        v-if="modeLien"
        class="aide mode-lien"
        role="status"
      >
        <span>{{ t('planning.mode_lien', { lot: modeLien }) }}</span>
        <button
          type="button"
          class="bouton petit"
          @click="rechercherCible"
        >
          {{ t('planning.chercher_cible') }}
        </button>
        <button
          type="button"
          class="bouton petit"
          @click="annulerLien"
        >
          {{ t('planning.annuler') }}
        </button>
      </p>
      <p
        v-else
        class="aide"
      >
        {{ lots.demarrage === null ? t('planning.aide_sans_date', { depart: libelleTrimestre(depart) }) : t('planning.aide', { depart: libelleTrimestre(depart) }) }}
      </p>
      <ul class="legende">
        <li><span class="echantillon lot" />{{ t('planning.legende.lot') }}</li>
        <li><span class="echantillon externe" />{{ t('planning.legende.externe') }}</li>
        <li><span class="echantillon externe estimee" />{{ t('planning.legende.estimee') }}</li>
        <li><span class="trait sequence" />{{ t('planning.legende.sequence') }}</li>
        <li><span class="trait tenue" />{{ t('planning.legende.tenue') }}</li>
        <li><span class="trait rouge" />{{ t('planning.legende.non_tenue') }}</li>
      </ul>
      <div
        v-if="nouveau"
        class="nouveau-lot"
      >
        <label>
          <span class="legende-champ">{{ t('planning.nouveau.titre') }}</span>
          <input
            v-model="titre"
            type="text"
            maxlength="200"
            @keydown.enter.prevent="ajouterLot"
          >
        </label>
        <label>
          <span class="legende-champ">{{ t('planning.nouveau.duree') }}</span>
          <input
            v-model="duree"
            type="text"
            inputmode="numeric"
            maxlength="2"
            class="court"
            @keydown.enter.prevent="ajouterLot"
          >
        </label>
        <button
          type="button"
          class="bouton principal"
          :disabled="occupe"
          @click="ajouterLot"
        >
          {{ t('planning.nouveau.ajouter') }}
        </button>
      </div>
      <div class="defile">
        <GrilleTemps
          ref="grille"
          :annee="annee"
          :trimestres="fenetre"
          :lignes="nbRangees"
          etiquettes
        >
          <template #etiquettes>
            <div
              class="etiquette-ligne"
              :style="{ gridRow: '1' }"
            >
              <strong><IdLink :id="id" /></strong>
              <span>{{ englobe ? t('planning.initiative', { debut: englobe.debut, fin: englobe.fin }) : t('planning.sans_lot') }}</span>
            </div>
            <div
              v-for="(l, i) in placement"
              :key="l.id"
              class="etiquette-ligne"
              :style="{ gridRow: String(rangeeLot(i) + 1) }"
              :title="`${l.id} · ${l.titre}`"
            >
              <strong><IdLink :id="l.id" /> {{ l.titre }}</strong>
              <span>{{ libelleDuree(l.duree) }}{{ l.debut === null ? ' · ' + t('planning.a_dater') : i > 0 ? ' · ' + t('planning.apres', { lot: placement[i - 1]?.id.slice(placement[i - 1]?.id.lastIndexOf('-') + 1) ?? '' }) : '' }}</span>
            </div>
            <div
              v-if="modifiable"
              class="etiquette-ligne"
              :style="{ gridRow: String(rangeeNouveau + 1) }"
            >
              <button
                type="button"
                class="lien-lot"
                @click="ouvrirNouveau()"
              >
                {{ t('planning.lot_plus') }}
              </button>
              <span>{{ t('planning.nouveau.aide') }}</span>
            </div>
            <div
              v-for="(x, i) in lignes"
              :key="x.cle"
              class="etiquette-ligne externe-ligne"
              :class="{ premiere: i === 0, cible: modeLien }"
              :style="{ gridRow: String(rangeeExterne(x.cle) + 1) }"
              :title="`${x.cle} · ${x.titre}`"
              @click="modeLien && choisirCible(x.cle)"
            >
              <span
                v-if="i === 0"
                class="section"
              >{{ t('planning.autres_projets') }}</span>
              <strong><IdLink :id="x.cle" /> {{ x.titre }}</strong>
              <span v-if="x.periodeAffichee === null">{{ t('planning.non_place') }}</span>
              <span v-else-if="x.periodeAffichee.estimee">{{ t('planning.estimee') }}</span>
            </div>
          </template>
          <svg
            v-if="liens.length > 0"
            class="liens"
            :viewBox="`0 0 800 ${String(nbRangees * 100)}`"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              v-for="x in liens"
              :key="x.cle"
              :d="x.d"
              :class="x.classe"
            />
          </svg>
          <div
            v-if="blocEnveloppe"
            class="bloc enveloppe"
            :class="{ deplacable: modifiable, 'en-tirage': tirageDepart !== undefined }"
            :title="modifiable ? t('planning.deplacer_aide') : undefined"
            :style="{ gridColumn: colonnes(blocEnveloppe), gridRow: '1' }"
            @pointerdown.prevent="commencerDepart"
            @pointermove="tirerDepart"
            @pointerup="finirDepart"
            @pointercancel="finirDepart"
          >
            <span class="titre-bloc">{{ t('planning.enveloppe', { duree: libelleDuree(tailleTotale) }) }}</span>
          </div>
          <div
            v-if="resteBloc"
            class="bloc reste"
            :title="t('planning.reste_aide', { n: resteAffiche })"
            :style="{ gridColumn: colonnes(resteBloc), gridRow: '1' }"
          >
            <span class="titre-bloc">{{ t('planning.reste', { n: resteAffiche }) }}</span>
            <span
              v-if="modifiable"
              class="poignee dans-bloc"
              role="slider"
              tabindex="0"
              :aria-label="t('planning.poignee_taille')"
              aria-valuemin="0"
              :aria-valuenow="resteAffiche"
              :aria-valuetext="t('planning.reste', { n: resteAffiche })"
              @pointerdown.prevent.stop="commencerTaille"
              @pointermove="tirerTaille"
              @pointerup="finirTaille"
              @pointercancel="finirTaille"
              @keydown="surFlecheTaille"
            />
          </div>
          <span
            v-else-if="modifiable && blocEnveloppe"
            class="poignee"
            role="slider"
            tabindex="0"
            :aria-label="t('planning.poignee_taille')"
            :aria-valuemin="aDesLots ? lots.minimum : 1"
            :aria-valuenow="tailleTotale"
            :aria-valuetext="libelleDuree(tailleTotale)"
            :style="{ gridColumn: colonnes(blocEnveloppe), gridRow: '1' }"
            @pointerdown.prevent.stop="commencerTaille"
            @pointermove="tirerTaille"
            @pointerup="finirTaille"
            @pointercancel="finirTaille"
            @keydown="surFlecheTaille"
          />
          <template
            v-for="(l, i) in placement"
            :key="l.id"
          >
            <template v-if="placeLot(l)">
              <button
                type="button"
                class="bloc lot"
                :class="{ choisi: choisi === l.id, source: modeLien === l.id }"
                :aria-pressed="choisi === l.id"
                :aria-label="t('planning.lot_aria', { id: l.id, titre: l.titre, debut: l.debut ?? '', fin: l.fin ?? '' })"
                :style="{ gridColumn: colonnes(placeLot(l) as { colonne: number; etendue: number }), gridRow: String(rangeeLot(i) + 1) }"
                @click="choisir(l.id)"
              >
                <span class="titre-bloc">{{ l.id.slice(l.id.lastIndexOf('-') + 1) }} · {{ l.titre }}</span>
              </button>
              <span
                v-if="modifiable"
                class="poignee"
                role="slider"
                tabindex="0"
                :aria-label="t('planning.poignee', { id: l.id })"
                aria-valuemin="1"
                aria-valuemax="40"
                :aria-valuenow="l.duree"
                :aria-valuetext="libelleDuree(l.duree)"
                :style="{ gridColumn: colonnes(placeLot(l) as { colonne: number; etendue: number }), gridRow: String(rangeeLot(i) + 1) }"
                @pointerdown.prevent="commencerTirage($event, l.id, l.duree)"
                @pointermove="tirer"
                @pointerup="finirTirage"
                @pointercancel="finirTirage"
                @keydown="surFleche($event, l.id, l.duree)"
              />
            </template>
          </template>
          <button
            v-if="modifiable && fantome"
            type="button"
            class="bloc fantome"
            :style="{ gridColumn: colonnes(fantome), gridRow: String(rangeeNouveau + 1) }"
            @click="ouvrirNouveau()"
          >
            <span class="titre-bloc">{{ aDesLots && lots.reste > 0 ? t('planning.lot_plus_reste', { n: lots.reste }) : t('planning.lot_plus') }}</span>
          </button>
          <template
            v-for="x in lignes"
            :key="x.cle"
          >
            <component
              :is="modeLien ? 'button' : 'div'"
              v-if="blocExterne(x.cle)"
              class="bloc externe"
              :class="{ estimee: x.periodeAffichee?.estimee, cible: modeLien, 'hors-periode': bordExterne(x.cle) !== null }"
              :title="`${x.cle} · ${x.titre}`"
              :style="{ gridColumn: colonnes(blocExterne(x.cle) as { colonne: number; etendue: number }), gridRow: String(rangeeExterne(x.cle) + 1) }"
              @click="modeLien && choisirCible(x.cle)"
            >
              <span class="titre-bloc">{{ bordExterne(x.cle) === 'gauche' ? t('planning.bord_gauche') : '' }}{{ x.cle }}{{ bordExterne(x.cle) === 'droite' ? ' ' + t('planning.bord_droit', { debut: x.periodeAffichee?.debut ?? '' }) : '' }}</span>
            </component>
          </template>
        </GrilleTemps>
      </div>
      <p
        v-if="horsFenetre > 0"
        class="note"
        role="status"
      >
        {{ t('planning.hors_fenetre', { n: horsFenetre }, horsFenetre) }}
      </p>
      <Pill
        v-if="nbNonTenues > 0"
        couleur="ecart"
        :libelle="t('planning.non_tenues', { n: nbNonTenues }, nbNonTenues)"
      />
    </Carte>

    <Carte
      v-if="lotChoisi"
      :titre="t('planning.lot_choisi', { id: lotChoisi.id })"
    >
      <p class="aide">
        {{ lotChoisi.titre }}
      </p>
      <div
        v-if="modifiable"
        class="actions"
      >
        <label class="ligne-duree">
          <span class="legende-champ">{{ t('planning.nouveau.duree') }}</span>
          <input
            v-model="dureeChoisi"
            type="text"
            inputmode="numeric"
            maxlength="2"
            class="court"
            @keydown.enter.prevent="enregistrerDuree"
          >
        </label>
        <button
          type="button"
          class="bouton"
          :disabled="occupe"
          @click="enregistrerDuree"
        >
          {{ t('planning.enregistrer_duree') }}
        </button>
        <button
          type="button"
          class="bouton"
          @click="demarrerLien(lotChoisi.id)"
        >
          {{ t('planning.lier_projet') }}
        </button>
        <button
          type="button"
          class="bouton"
          @click="modifierLot = lotChoisi.id"
        >
          {{ t('planning.detail_lot') }}
        </button>
      </div>
    </Carte>

    <Carte v-if="lienDepuis || modifierLot">
      <FormulaireDependance
        v-if="lienDepuis"
        :key="`${lienDepuis}-${cibleLien ?? ''}`"
        :initiative="id"
        :noeuds="deps.noeuds"
        :source-initiale="lienDepuis"
        :cible-initiale="cibleLien"
        @fait="apresFormulaire"
        @annule="annulerLien"
      />
      <FormulaireLot
        v-else-if="modifierLot && lots.lots.find((x) => x.id === modifierLot)"
        :initiative="id"
        :lot="lots.lots.find((x) => x.id === modifierLot)"
        @fait="apresFormulaire"
        @annule="modifierLot = undefined"
      />
    </Carte>

    <Carte :titre="t('planning.lecture')">
      <EtatVide
        v-if="tableau.length === 0"
        :texte="t('planning.aucune_dependance')"
      />
      <Tableau
        v-else
        class="lecture"
        :colonnes="colonnesLecture"
        :lignes="tableau"
        cle-ligne="cle"
        lisible
        deborde
      >
        <template #cell-sens="{ ligne }">
          <strong>{{ t(`planning.sens.${ligneTableau(ligne).sens}`) }}</strong>
        </template>
        <template #cell-lot="{ ligne }">
          <IdLink :id="ligneTableau(ligne).lot" /> {{ libelleLot(ligneTableau(ligne).lot) }}
        </template>
        <template #cell-projet="{ ligne }">
          <IdLink :id="autreProjet(ligneTableau(ligne)).id" /> {{ autreProjet(ligneTableau(ligne)).titre ?? '' }}
        </template>
        <template #cell-nature="{ ligne }">
          {{ t(`lots.nature.${ligneTableau(ligne).d.nature}`) }}
        </template>
        <template #cell-criticite="{ ligne }">
          {{ t(`lots.criticite.${ligneTableau(ligne).d.criticite}`) }}
        </template>
        <template #cell-etat="{ ligne }">
          <Pill
            :couleur="couleurEtat(ligneTableau(ligne).d)"
            :libelle="etatLibelle(ligneTableau(ligne).d)"
          />
        </template>
        <template #cell-actions="{ ligne }">
          <button
            v-if="modifiable"
            type="button"
            class="lien"
            :disabled="occupe"
            @click="retirer(ligneTableau(ligne).d)"
          >
            {{ t('dependances.retirer') }}
          </button>
        </template>
      </Tableau>
    </Carte>
  </div>
</template>

<style scoped>
.planning { display: grid; gap: 1.1rem; }
.actions { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0.6rem; }
.aide { margin: 0 0 0.9rem; padding: 0.6rem 0.9rem; border-radius: var(--rayon); background: var(--surface-douce); color: var(--texte); font-size: 0.9rem; }
.aide.mode-lien { display: flex; flex-wrap: wrap; align-items: center; gap: 0.7rem; background: color-mix(in srgb, var(--statut-derogation) 12%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-derogation) 45%, var(--surface)); }
.aide.mode-lien span { flex: 1 1 24rem; }
.legende { display: flex; flex-wrap: wrap; gap: 0.4rem 1.3rem; list-style: none; margin: 0 0 1rem; padding: 0 0 0.9rem; border-bottom: 1px solid var(--bordure); font-size: 0.85rem; color: var(--texte-secondaire); }
.legende li { display: inline-flex; align-items: center; gap: 0.4rem; }
.echantillon { display: inline-block; width: 0.9rem; height: 0.7rem; border-radius: 3px; border: 1.5px solid var(--couleur-accent); background: color-mix(in srgb, var(--couleur-accent) 16%, var(--surface)); }
.echantillon.externe { border-style: dashed; border-color: var(--bordure-controle); background: var(--surface-douce); }
.echantillon.externe.estimee { background: repeating-linear-gradient(135deg, var(--surface-douce) 0 3px, var(--surface) 3px 6px); }
.bloc.hors-periode { border-style: dashed; opacity: 0.85; }
.trait { display: inline-block; width: 1.3rem; border-top: 2px solid var(--texte-secondaire); }
.trait.tenue { border-top: 2px dashed var(--statut-conforme); }
.trait.rouge { border-top-color: var(--statut-ecart); }
.legende-champ { display: block; margin-bottom: 0.3rem; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.nouveau-lot { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0.8rem; margin-bottom: 1rem; padding: 0.9rem 1rem; border: 1px dashed var(--couleur-accent); border-radius: var(--rayon); background: color-mix(in srgb, var(--couleur-accent) 6%, var(--surface)); }
.nouveau-lot input, .ligne-duree input { font: inherit; padding: 0.4rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); min-width: 16rem; }
.nouveau-lot input.court, .ligne-duree input.court { min-width: 0; width: 4rem; }
.defile { overflow-x: auto; }
/* Colonne d'étiquettes plus large que celle des timelines : un titre de lot y reste lisible. */
.defile :deep(.grille) { --etiquettes: 17rem; }
.lecture :deep(td:nth-child(1)), .lecture :deep(td:nth-child(4)) { white-space: nowrap; }
.etiquette-ligne { display: grid; align-content: center; gap: 0.1rem; min-width: 0; padding-right: 0.75rem; font-size: 0.875rem; line-height: 1.25; border-bottom: 1px solid var(--bordure); }
.etiquette-ligne strong, .etiquette-ligne > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.etiquette-ligne > span:not(.section) { color: var(--texte-secondaire); font-size: 0.8125rem; }
.externe-ligne.premiere { border-top: 2px solid var(--bordure-forte); }
.externe-ligne.cible { cursor: pointer; }
.externe-ligne.cible:hover { background: color-mix(in srgb, var(--statut-derogation) 10%, transparent); }
.section { font-size: 0.68rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.lien-lot { justify-self: start; padding: 0; font: inherit; font-weight: 600; color: var(--couleur-accent); background: none; border: 0; cursor: pointer; }
.bloc { position: relative; z-index: 1; display: flex; align-items: center; min-width: 0; margin: 0.35rem 0.1rem; padding: 0 0.7rem; overflow: hidden; font: inherit; font-size: 0.8125rem; font-weight: 600; white-space: nowrap; border-radius: var(--rayon-petit); }
.bloc .titre-bloc { overflow: hidden; text-overflow: ellipsis; }
.bloc.enveloppe { color: var(--couleur-sur-accent); background: var(--couleur-accent); border: 1.5px solid var(--couleur-accent); }
.bloc.enveloppe.deplacable { cursor: grab; touch-action: none; }
.bloc.enveloppe.en-tirage { cursor: grabbing; box-shadow: 0 0 0 3px color-mix(in srgb, var(--couleur-accent) 28%, transparent); }
/* Reste à découper : la taille de l'initiative au-delà de ses lots, à remplir par des lots complémentaires. */
.bloc.reste { position: relative; color: var(--texte-secondaire); border: 1.5px dashed var(--couleur-accent); border-left: 0; border-radius: 0 var(--rayon-petit) var(--rayon-petit) 0; background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--couleur-accent) 14%, var(--surface)) 0 4px, var(--surface) 4px 8px); }
.poignee.dans-bloc { position: absolute; inset: 0 0 0 auto; margin: 0; }
.bloc.lot { padding-right: 1.1rem; color: var(--texte); background: color-mix(in srgb, var(--couleur-accent) 16%, var(--surface)); border: 1.5px solid var(--couleur-accent); cursor: pointer; transition: box-shadow var(--duree-effet) ease; }
.bloc.lot:hover { box-shadow: 0 0 0 3px color-mix(in srgb, var(--couleur-accent) 28%, transparent); }
.bloc.lot.choisi { outline: 3px solid var(--couleur-accent); outline-offset: 2px; }
.bloc.lot.source { outline: 3px solid var(--statut-derogation); outline-offset: 2px; }
.bloc.fantome { color: var(--couleur-accent); background: transparent; border: 1.5px dashed var(--couleur-accent); cursor: pointer; justify-content: center; }
.bloc.fantome:hover { background: color-mix(in srgb, var(--couleur-accent) 8%, transparent); }
.bloc.externe { color: var(--texte-secondaire); background: var(--surface-douce); border: 1.5px dashed var(--bordure-controle); }
.bloc.externe.estimee { background: repeating-linear-gradient(135deg, var(--surface-douce) 0 4px, var(--surface) 4px 8px); }
.bloc.externe.cible { cursor: pointer; border-color: var(--statut-derogation); color: var(--texte); outline: 2px dashed var(--statut-derogation); outline-offset: 2px; }
.bloc.externe.cible:hover { background: color-mix(in srgb, var(--statut-derogation) 14%, var(--surface)); }
/* Poignée : bande au bord droit du lot, que l'on tire pour changer la durée (un cran = un trimestre) ou que l'on règle aux flèches. */
.poignee { z-index: 2; justify-self: end; align-self: stretch; width: 0.9rem; margin: 0.35rem 0.1rem; border-radius: 0 var(--rayon-petit) var(--rayon-petit) 0; cursor: ew-resize; touch-action: none; background: repeating-linear-gradient(to right, transparent 0 2px, color-mix(in srgb, var(--couleur-accent) 70%, transparent) 2px 3px) center / 6px 40% no-repeat; }
.poignee:hover, .poignee:focus-visible { background-color: color-mix(in srgb, var(--couleur-accent) 22%, transparent); }
.liens { position: absolute; inset: 0.25rem 0; width: 100%; height: calc(100% - 0.5rem); z-index: 0; pointer-events: none; }
.liens path { fill: none; stroke: var(--texte-secondaire); stroke-width: 2; vector-effect: non-scaling-stroke; }
.liens path.tenue { stroke: var(--statut-conforme); stroke-dasharray: 6 4; }
.liens path.rouge { stroke: var(--statut-ecart); }
.liens path.orange { stroke: var(--statut-attente); }
.note { margin: 0.6rem 0 0; color: var(--texte-secondaire); font-size: 0.875rem; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.alerte { margin: 0; padding: 0.5rem 0.8rem; border-radius: var(--rayon); color: inherit; background: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); }
</style>
