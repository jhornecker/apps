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
import type { RevueApi, RevuesApi } from '~/api/revues.types'
import OngletBudget from '~/components/budget/OngletBudget.vue'
import ConsommeAtterrissage from '~/components/fiches/planning-budget/ConsommeAtterrissage.vue'
import DemandesBudget from '~/components/fiches/planning-budget/DemandesBudget.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useModeEdition } from '~/composables/useModeEdition'
import { usePreparationPorte } from '~/composables/usePreparationPorte'
import { prochaineRevue } from '~/utils/a-completer'
import { corpsLienEnjeu } from '~/utils/enjeux-servis'
import { libelleTrimestre } from '~/utils/edition-rubriques'
import { lireMontantK } from '~/utils/fiches/atterrissage'
import type { FicheVue } from '~/utils/fiches/types'
import { DOCUMENT_DE_ATTENDU, GROUPE_DE, etapesDe, porteSuivante, rangDe, revueAPreparer, type Etape } from '~/utils/preparation-porte'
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
const { date } = useFormat()
const objets = useApiObjets()
const revuesApi = useApiRevues()
const budget = useApiBudget()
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
const charger = async (): Promise<void> => {
  try { vue.value = await revuesApi.lireRevues({ id: props.fiche.id }) } catch { vue.value = null }
  chargee.value = true
}
const revue = computed<RevueApi | undefined>(() => revueAPreparer(vue.value?.revues ?? [], props.porte, prochaineRevue(vue.value ?? undefined)))
const figer = (): void => {
  if (revue.value === undefined) return
  etapes.value = etapesDe(revue.value)
  rang.value = rangDe(etapes.value, props.etape)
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
const titreEtape = (e: Etape): string => (e.genre === 'document' || e.genre === 'fiche' ? libelleAttendu(e.code) : te(`preparation.etape.${e.genre}`) ? t(`preparation.etape.${e.genre}`) : e.code)
const groupe = computed(() => {
  const e = etapeCourante.value
  return porteB.value ? t(`preparation.groupe.${e === undefined ? 'inscription' : (GROUPE_DE[e.genre] ?? 'rappel')}`) : ''
})
const manquants = computed(() => (revue.value?.attendus ?? []).filter((a) => a.statut !== 'fourni'))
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
const reponsesComplexite = ref<{ applis: string; sante: string; nouvelle: string }>({ applis: 'deux_trois', sante: 'oui', nouvelle: 'non' })
const texteArchi = ref('')
const nouveau = ref('marche')
const aideArchitecte = ref(false)
const pct = ref('')
const jours = ref('')
const lotsALister = ref<{ titre: string; demarrage: string; duree: number; equipe: string }[]>([])
const equipes = ref<readonly { id: string; libelle?: string; nom?: string }[]>([])
const url = ref('')
const libelleDoc = ref('')
const perimetre = ref('')
const hors = ref('')
/** Enjeux visés (note de cadrage) : enjeux opérationnels de l'arbre, cochés d'après les liens directs `sert` de l'initiative ; écrits par `gererLien`. */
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
const seanceAvis = ref('')
const seance = ref('')

const sommeBuild = computed(() => (((brut.value['sousEnveloppes'] ?? []) as readonly { montant?: number }[]).reduce((s, x) => s + (x.montant ?? 0), 0)))
const k = (euros: number): string => `${Math.round(euros / 1000).toLocaleString('fr-FR')} k€`
const trimestres = computed(() => {
  const d = new Date()
  const base = d.getFullYear() * 4 + Math.floor(d.getMonth() / 3)
  return Array.from({ length: 10 }, (_, i) => `${Math.floor((base + i) / 4)}-T${((base + i) % 4) + 1}`)
})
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
  if (e?.genre === 'cadrage') { enjeuxVises.value = [...enjeuxDeDepart.value]; if (enjeuxArbre.value.length === 0) void chargerEnjeux() }
  origine.value = String(props.fiche.brut['origine'] ?? '')
  proposee.value = null
  build.value = sommeBuild.value > 0 ? String(Math.round(sommeBuild.value / 1000)) : ''
  const r = props.fiche.brut['run'] as { annuel?: number } | null | undefined
  run.value = r?.annuel ? String(Math.round(r.annuel / 1000)) : ''
  demarrage.value = String(props.fiche.brut['demarrage'] ?? trimestres.value[1] ?? '')
  duree.value = Number(props.fiche.brut['dureeTrimestres'] ?? 2) || 2
  url.value = ''; libelleDoc.value = ''; texteArchi.value = ''; aideArchitecte.value = false
  seanceAvis.value = revue.value?.avisPrealable.seancesPossibles?.[0]?.id ?? ''
  seance.value = revue.value?.seancesPossibles[0]?.id ?? revue.value?.seance?.id ?? ''
  if (e?.genre === 'origine' && origines.value.length === 0) {
    void parametrageApi.lirePortefeuilles().then((p) => {
      origines.value = p.origines
      const pf = p.portefeuilles.find((x) => x.id === props.fiche.brut['portefeuille'])
      nomPortefeuille.value = (pf as { libelle?: string; nom?: string } | undefined)?.libelle ?? (pf as { nom?: string } | undefined)?.nom ?? String(props.fiche.brut['portefeuille'] ?? '')
    }).catch(() => undefined)
  }
  if (e?.genre === 'lots') {
    if (equipes.value.length === 0) void parametrageApi.lireEquipes().then((x) => { equipes.value = ((x as unknown as { equipes?: never[] }).equipes ?? []) as never }).catch(() => undefined)
    lotsALister.value = [{ titre: `${t('preparation.lots.pilote')}`, demarrage: demarrage.value, duree: 1, equipe: '' }, { titre: `${t('preparation.lots.deploiement')}`, demarrage: '', duree: 2, equipe: '' }]
  }
}
watch(rang, preparerEtape)

const avance = async (): Promise<void> => { await charger(); emit('change'); rang.value += 1 }
const enregistrer = async (): Promise<void> => {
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
        if (proposee.value !== null) await objets.validerComplexite({ id, complexite: proposee.value })
        return
      case 'archi':
        if (aideArchitecte.value && r.avisPrealable.etat === 'a_demander') await revuesApi.demanderAvisArchitecture({ id, revue: r.id })
        if (texteArchi.value.trim() !== '') await objets.ajouterCommentaire({ id, texte: `${t('preparation.etape.archi')} : ${texteArchi.value.trim()}` })
        return
      case 'chiffrage': {
        if (props.avecBudget === true && porteB.value) return
        const m = lireMontantK(build.value)
        if (typeof m === 'number' && m > 0) {
          const lignes = (props.fiche.brut['sousEnveloppes'] ?? []) as readonly { libelle: string | null; montant: number; nature: 'capex' | 'opex'; source: 'interne' | 'externe' }[]
          const reste = lignes.length === 1 ? [] : lignes
          await budget.definirSousEnveloppes({ id, sousEnveloppes: [...reste.map((l) => ({ libelle: l.libelle, montant: l.montant, nature: l.nature, source: l.source })), { libelle: lignes.length === 1 ? lignes[0]?.libelle ?? null : null, montant: m, nature: lignes.length === 1 ? lignes[0]?.nature ?? 'capex' : 'capex', source: lignes.length === 1 ? lignes[0]?.source ?? 'interne' : 'interne' }] })
        }
        const ru = lireMontantK(run.value)
        if (typeof ru === 'number' && ru > 0) await budget.definirRunInitiative({ id, run: { annuel: ru, debut: 'livraison', nature: 'autre' } })
        if (demarrage.value !== '') await budget.definirDemarrage({ id, demarrage: demarrage.value, dureeTrimestres: duree.value })
        return
      }
      case 'lots':
        for (const l of lotsALister.value) {
          if (l.titre.trim() === '') continue
          await roadmap.ajouterLot({ initiative: id, titre: l.titre.trim(), dureeTrimestres: l.duree, ...(l.demarrage === '' ? {} : { demarrage: l.demarrage }), ...(l.equipe === '' ? {} : { equipe: l.equipe }) })
        }
        return
      case 'cadrage':
      case 'document': {
        const type = DOCUMENT_DE_ATTENDU[e.code]
        if (type !== undefined && url.value.trim() !== '') await mep.definirDocumentGouvernance({ initiative: id, type, url: url.value.trim(), libelle: libelleDoc.value })
        if (e.genre === 'cadrage') {
          for (const enj of enjeuxVises.value.filter((x) => !enjeuxDeDepart.value.includes(x))) await objets.gererLien(corpsLienEnjeu(id, enj, 'ajouter'))
          for (const enj of enjeuxDeDepart.value.filter((x) => !enjeuxVises.value.includes(x))) await objets.gererLien(corpsLienEnjeu(id, enj, 'retirer'))
          const codes = enjeuxArbre.value.filter((o) => enjeuxVises.value.includes(o.id)).map((o) => `${o.code} · ${o.titre}`).join(' ; ')
          const corps = [perimetre.value && `${t('preparation.cadrage.perimetre')} : ${perimetre.value}`, codes && `${t('preparation.cadrage.enjeux')} : ${codes}`, hors.value && `${t('preparation.cadrage.hors')} : ${hors.value}`].filter(Boolean).join('\n')
          if (corps !== '') await objets.ajouterCommentaire({ id, texte: `${t('preparation.etape.cadrage')}\n${corps}` })
        }
        return
      }
      case 'avis':
        if (r.avisPrealable.etat === 'a_demander') await revuesApi.demanderAvisArchitecture({ id, revue: r.id, ...(seanceAvis.value === '' ? {} : { seance: seanceAvis.value }) })
        return
      default:
    }
  })
  if (ok) await avance()
}
const calculer = async (): Promise<void> => {
  await executer(async () => { proposee.value = (await objets.proposerComplexite({ id: props.fiche.id })).propose })
}
const passer = (): void => { rang.value += 1 }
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
const apresBudget = async (): Promise<void> => { await charger(); emit('change') }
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
            :class="{ fait: i < rang }"
          >
            <b>{{ i < rang ? '✓' : i + 1 }}</b>{{ titreEtape(e) }}
          </li>
          <li
            :aria-current="enInscription ? 'step' : undefined"
            :class="{ fait: inscritLe !== null }"
          >
            <b>{{ inscritLe !== null ? '✓' : total + 1 }}</b>{{ t('preparation.etape.inscription') }}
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
            v-if="rang === 0 && dejaFournis.length > 0 && !enInscription"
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
            <template v-else-if="etapeCourante.genre === 'chiffrage' && !(porteB && avecBudget)">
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

            <!-- Porte B : chiffrer et charge transverse, composants budget de la fiche -->
            <template v-else-if="(etapeCourante.genre === 'chiffrage' || etapeCourante.genre === 'charge') && avecBudget">
              <p
                v-if="etapeCourante.genre === 'charge'"
                class="m petit"
                style="margin: 0"
              >
                {{ t('preparation.charge.aide') }} {{ t('preparation.charge.reglage') }}
              </p>
              <p
                v-else
                class="m petit"
                style="margin: 0"
              >
                {{ sommeBuild > 0 ? t('preparation.chiffrage.porte_a', { build: k(sommeBuild), run: run === '' ? '—' : `${run} k€/an` }) : t('preparation.chiffrage.porte_a_vide') }} {{ t('preparation.chiffrage.budget') }}
              </p>
              <OngletBudget
                :id="fiche.id"
                sans-bascule
                tiroir
                @change="apresBudget"
              />
              <div class="groupe">
                {{ t('preparation.chiffrage.depassement') }}
              </div>
              <ConsommeAtterrissage
                :id="fiche.id"
                :titre="fiche.titre"
                @change="apresBudget"
              />
              <DemandesBudget
                :id="fiche.id"
                :titre="fiche.titre"
                @change="apresBudget"
              />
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
                  </div><span class="aide">{{ t('preparation.charge.pct_aide') }}</span>
                </div>
                <div>
                  <span class="k">{{ t('preparation.charge.jours') }}</span><div class="nombre">
                    <input
                      v-model="jours"
                      type="text"
                    > {{ t('preparation.charge.unite_jh') }}
                  </div><span class="aide">{{ t('preparation.charge.jours_aide') }}</span>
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
              <div class="trois">
                <div>
                  <span class="k">{{ t('preparation.complexite.applis') }}</span>
                  <div class="radios">
                    <button
                      v-for="o in ['une', 'deux_trois', 'plus']"
                      :key="o"
                      type="button"
                      class="puce"
                      :aria-pressed="reponsesComplexite.applis === o"
                      @click="reponsesComplexite.applis = o"
                    >
                      {{ t(`preparation.complexite.${o}`) }}
                    </button>
                  </div>
                </div>
                <div>
                  <span class="k">{{ t('preparation.complexite.sante') }}</span>
                  <div class="radios">
                    <button
                      v-for="o in ['oui', 'non', 'nsp']"
                      :key="o"
                      type="button"
                      class="puce"
                      :aria-pressed="reponsesComplexite.sante === o"
                      @click="reponsesComplexite.sante = o"
                    >
                      {{ t(`preparation.complexite.${o}`) }}
                    </button>
                  </div>
                </div>
                <div>
                  <span class="k">{{ t('preparation.complexite.nouvelle') }}</span>
                  <div class="radios">
                    <button
                      v-for="o in ['oui', 'non', 'nsp']"
                      :key="o"
                      type="button"
                      class="puce"
                      :aria-pressed="reponsesComplexite.nouvelle === o"
                      @click="reponsesComplexite.nouvelle = o"
                    >
                      {{ t(`preparation.complexite.${o}`) }}
                    </button>
                  </div>
                </div>
              </div>
              <div class="encart">
                <span
                  class="k"
                  style="margin: 0"
                >{{ t('preparation.complexite.calculee') }}</span>
                <span class="gros">{{ proposee === null ? '—' : (te(`validation.complexite.niveau.${proposee}`) ? t(`validation.complexite.niveau.${proposee}`) : proposee) }}</span>
                <span class="petit m">{{ proposee === null ? t('preparation.complexite.non_calculee') : (reponsesComplexite.sante === 'oui' ? t('preparation.complexite.avis_requis') : '') }}</span>
                <button
                  type="button"
                  class="btn"
                  style="justify-self: start"
                  :disabled="envoi"
                  @click="calculer"
                >
                  {{ t('preparation.complexite.calculer') }}
                </button>
              </div>
            </template>

            <!-- Architecture simple -->
            <template v-else-if="etapeCourante.genre === 'archi'">
              <div>
                <span class="k">{{ t('preparation.archi.applis') }}</span>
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
              <p
                class="m petit"
                style="margin: 0"
              >
                {{ t('preparation.lots.aide') }}
              </p>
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
                    <option value="" />
                    <option
                      v-for="q in trimestres"
                      :key="q"
                      :value="q"
                    >{{ libelleTrimestre(q) }}</option>
                  </select></label>
                <label><span class="k">{{ t('preparation.lots.duree') }}</span>
                  <select v-model.number="l.duree">
                    <option
                      v-for="n in [1, 2, 3, 4]"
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
                <button
                  type="button"
                  class="btn l petit"
                  :aria-label="t('preparation.lots.retirer')"
                  @click="lotsALister.splice(i, 1)"
                >
                  {{ t('preparation.lots.retirer') }}
                </button>
              </div>
              <button
                type="button"
                class="btn l petit"
                style="justify-self: start"
                @click="lotsALister.push({ titre: '', demarrage: '', duree: 1, equipe: '' })"
              >
                {{ t('preparation.lots.ajouter') }}
              </button>
            </template>

            <!-- Note de cadrage -->
            <template v-else-if="etapeCourante.genre === 'cadrage'">
              <div
                class="encart"
                style="grid-template-columns: 1fr auto; align-items: center"
              >
                <span class="petit">{{ t('preparation.cadrage.assistant_simule') }}</span>
                <button
                  type="button"
                  class="btn"
                  disabled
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
                  >{{ t('preparation.cadrage.hors') }}</label><input
                    id="wz-hors"
                    v-model="hors"
                    type="text"
                  >
                </div>
              </div>
              <div class="doc">
                <div>
                  <span class="k">{{ t('preparation.cadrage.lien') }}</span><input
                    v-model="url"
                    type="text"
                    :placeholder="t('preparation.document.exemple')"
                  >
                </div>
                <span class="m petit">{{ t('preparation.cadrage.ou') }}</span>
                <div
                  class="depot"
                  style="grid-column: 1 / -1"
                >
                  {{ t('preparation.cadrage.depot') }}
                </div>
              </div>
              <span class="aide">{{ t('preparation.cadrage.texte_note') }}</span>
            </template>

            <!-- Documents -->
            <template v-else-if="etapeCourante.genre === 'document'">
              <div class="doc">
                <div>
                  <span class="k">{{ libelleAttendu(etapeCourante.code) }}</span><input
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
              <div>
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
                  ><span class="d"><b>{{ t('preparation.avis.seance', { date: date(s.date) }) }}</b></span></label>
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
                <ul class="attendus">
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
                  :style="{ color: nbManquants === 0 ? 'var(--ok)' : 'var(--att)' }"
                >
                  {{ nbManquants === 0 ? t('preparation.inscription.complet') : t('preparation.inscription.manque', { n: nbManquants }, nbManquants) }}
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
                  ><span class="d"><b>{{ t('preparation.inscription.comite', { date: date(s.date) }) }}</b></span></label>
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
        >{{ enInscription ? t('preparation.derniere') : t('preparation.position', { n: rang + 1, total }) }}</span>
        <button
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
          @click="enregistrer"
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
