<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import CalendrierInitiative from '~/components/budget/CalendrierInitiative.vue'
import ChargesInitiative from '~/components/budget/ChargesInitiative.vue'
import PhasageInitiative from '~/components/budget/PhasageInitiative.vue'
import RunInitiative from '~/components/budget/RunInitiative.vue'
import SousEnveloppesInitiative from '~/components/budget/SousEnveloppesInitiative.vue'
import Cartouche, { type ChiffreCartouche } from '~/components/socle/Cartouche.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import { lireErreurApi } from '~/utils/actions'
import {
  bornesPhasage, chargeDeLExercice, corpsSaisie, formaterMontant, formaterNombre, lireTrimestre,
  type LectureMontantsInitiativeApi, type ResumeExerciceApi, type RunApi, type SousEnveloppeApi, type StatutBudget,
} from '~/utils/budget'
import type { FicheApi } from '~/utils/fiches/types'

/**
 * Onglet « Budget » de la fiche initiative (maquette 31, extension Budget) : le chiffrage de l'initiative sur l'exercice ouvert le plus
 * récent. Les chiffres viennent de `GET /budget/initiatives/:id/montants` ; les saisies (sous-enveloppes, calendrier, run, % transverses,
 * statut budget) sont des commandes avec l'empreinte de la dernière lecture, suivies d'une relecture. Le serveur annonce les rôles
 * qui peuvent écrire ; le front masque les champs aux autres (le contrôle reste dans les use cases).
 */
const props = defineProps<{ id: string }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const api = useApi()
const session = useSession()
const { libelle, charger: chargerParametrage } = useParametrage()

const etat = ref<'chargement' | 'erreur' | 'pret' | 'vide'>('chargement')
const exercice = ref<ResumeExerciceApi | undefined>(undefined)
const lecture = ref<LectureMontantsInitiativeApi | undefined>(undefined)
const objet = ref<Record<string, unknown>>({})
const message = ref('')
const occupe = ref(false)

const peutChiffrer = computed(() => session.aRole('architecte', 'porteur'))
const peutStatuer = computed(() => session.aRole('architecte', 'decideur'))

const sousEnveloppes = computed<readonly SousEnveloppeApi[]>(() => (Array.isArray(objet.value['sousEnveloppes']) ? (objet.value['sousEnveloppes'] as SousEnveloppeApi[]) : []))
const run = computed<RunApi | null>(() => (objet.value['run'] as RunApi | null | undefined) ?? null)
const demarrage = computed<string | null>(() => (typeof objet.value['demarrage'] === 'string' ? objet.value['demarrage'] : null))
const duree = computed<number | null>(() => (typeof objet.value['dureeTrimestres'] === 'number' ? objet.value['dureeTrimestres'] : null))
const souhaite = computed<string | null>(() => (typeof objet.value['dateSouhaitee'] === 'string' ? objet.value['dateSouhaitee'] : null))
const surcharges = computed<Record<string, number>>(() => (objet.value['transversesPct'] ?? {}) as Record<string, number>)
const portefeuille = computed(() => (typeof objet.value['portefeuille'] === 'string' ? libelle(objet.value['portefeuille']) : ''))

const trimestre = (q: string): string => {
  const l = lireTrimestre(q)
  return l === undefined ? q : t('budget.trimestre', { rang: l.rang, annee: l.annee })
}
const k = (euros: number): string => formaterMontant(euros)

const chiffres = computed<readonly ChiffreCartouche[]>(() => {
  const l = lecture.value
  const e = exercice.value
  if (l === undefined || e === undefined) return []
  const m = l.montants
  const b = bornesPhasage(m)
  const charge = chargeDeLExercice(m)
  return [
    {
      cle: 'cout', libelle: t('budget.initiative.cartouche.cout'), valeur: m.chiffree ? k(m.coutTotalDemande) : t('socle.cellule.vide'),
      precision: m.chiffree ? t('budget.initiative.cartouche.cout_precision', { n: sousEnveloppes.value.length, alloue: k(m.coutTotalAlloue) }, sousEnveloppes.value.length) : t('budget.initiative.cartouche.cout_non_chiffre'),
    },
    {
      cle: 'part', libelle: t('budget.initiative.cartouche.part', { annee: e.annee }), valeur: k(m.buildExercice),
      precision: b.exercice === null ? t('budget.initiative.cartouche.part_vide') : t('budget.initiative.cartouche.part_precision', { debut: trimestre(b.exercice.debut), fin: trimestre(b.exercice.fin) }),
    },
    {
      cle: 'report', libelle: t('budget.initiative.cartouche.report'), valeur: k(m.report),
      precision: b.report === null ? t('budget.initiative.cartouche.report_vide') : t('budget.initiative.cartouche.report_precision', { debut: trimestre(b.report.debut), fin: trimestre(b.report.fin) }),
    },
    {
      cle: 'run', libelle: t('budget.initiative.cartouche.run'), valeur: run.value === null ? t('socle.cellule.vide') : k(run.value.annuel), unite: run.value === null ? undefined : t('budget.unite.par_an'),
      precision: run.value === null || m.debutRun === null ? t('budget.initiative.cartouche.run_vide') : t('budget.initiative.cartouche.run_precision', { debut: trimestre(m.debutRun), run: k(m.runExercice), annee: e.annee }),
    },
    {
      cle: 'charge', libelle: t('budget.initiative.cartouche.charge', { annee: e.annee }),
      valeur: charge.pic.etp === undefined ? formaterNombre(charge.jh, 0) : formaterNombre(charge.pic.etp, 1), unite: charge.pic.etp === undefined ? t('budget.unite.jh') : t('budget.unite.etp'),
      precision: t('budget.initiative.cartouche.charge_precision', { jh: formaterNombre(charge.jh, 0), portefeuille: portefeuille.value }),
    },
  ]
})

const dire = (e: unknown): void => {
  const err = lireErreurApi(e)
  const detail = `erreur.detail.${err.detail ?? ''}`
  const code = `erreur.${err.code}`
  message.value = err.detail !== undefined && te(detail) ? t(detail) : te(code) ? t(code, { champ: err.chemin ?? '' }) : t('erreur.generique')
}

const lire = async (): Promise<void> => {
  const exercices = await api.lire<ResumeExerciceApi[]>('budget/exercices')
  exercice.value = exercices.find((x) => x.statut === 'ouvert') ?? exercices[0]
  if (exercice.value === undefined) {
    etat.value = 'vide'
    return
  }
  const [montants, fiche] = await Promise.all([
    api.lire<LectureMontantsInitiativeApi>(`budget/initiatives/${encodeURIComponent(props.id)}/montants?exercice=${encodeURIComponent(exercice.value.id)}`),
    api.lire<FicheApi>(`objets/${encodeURIComponent(props.id)}`),
  ])
  lecture.value = montants
  objet.value = fiche.objet
  etat.value = 'pret'
}
const charger = async (): Promise<void> => {
  try {
    await chargerParametrage()
    await lire()
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
watch(() => props.id, () => {
  etat.value = 'chargement'
  void charger()
})

/** Une saisie : commande de l'initiative avec l'empreinte de la dernière lecture ; l'onglet est relu (refus compris) et la fiche prévenue. */
const ecrire = async (commande: string, champs: Record<string, unknown>): Promise<void> => {
  const l = lecture.value
  if (l === undefined || occupe.value) return
  occupe.value = true
  message.value = ''
  try {
    await api.ecrire(`commandes/${commande}`, 'POST', corpsSaisie(props.id, l.empreinte, champs))
  } catch (e) {
    dire(e)
  } finally {
    occupe.value = false
  }
  try {
    await lire()
  } catch {
    etat.value = 'erreur'
  }
  emit('change')
}
const surcharger = (code: string, pourcentage: number | null): Promise<void> => {
  const autres = Object.fromEntries(Object.entries(surcharges.value).filter(([c]) => c !== code))
  return ecrire('definirTransversesInitiative', { transversesPct: pourcentage === null ? autres : { ...autres, [code]: pourcentage } })
}
const demarrer = (d: string | null, dureeTrimestres: number | null): Promise<void> => ecrire('definirDemarrage', { demarrage: d, ...(dureeTrimestres === null ? {} : { dureeTrimestres }) })
</script>

<template>
  <div class="budget-initiative">
    <Chargement v-if="etat === 'chargement'" />
    <Erreur
      v-else-if="etat === 'erreur'"
      :texte="t('budget.initiative.erreur_chargement')"
      @reessayer="charger"
    />
    <EtatVide
      v-else-if="etat === 'vide'"
      :titre="t('budget.initiative.titre')"
      :texte="t('budget.initiative.aucun_exercice')"
    />
    <template v-else-if="lecture && exercice">
      <Cartouche
        :chiffres="chiffres"
        :etiquette="t('budget.initiative.titre')"
      />
      <p
        v-if="message !== ''"
        class="erreur"
        role="alert"
      >
        {{ message }}
      </p>
      <ul
        v-if="lecture.montants.alertes.length > 0"
        class="alertes"
      >
        <li
          v-for="(a, i) in lecture.montants.alertes"
          :key="`${a.code}-${i}`"
          role="status"
          class="alerte"
        >
          <span aria-hidden="true">{{ t('budget.symbole.alerte') }}</span>
          {{ t(`budget.alerte.${a.code}`, a.code === 'statut_budget_incoherent' ? { statut: t(`budget.statut.${a.statut}`) } : a.code === 'alloue_superieur_au_demande' ? { alloue: k(a.alloue), demande: k(a.demande) } : a.code === 'transverse_inconnue' ? { fonction: a.fonction } : {}) }}
        </li>
      </ul>
      <div class="bloc">
        <SousEnveloppesInitiative
          :sous-enveloppes="sousEnveloppes"
          :montants="lecture.montants"
          :complements="lecture.complements"
          :annee="exercice.annee"
          :modifiable="peutChiffrer"
          @changer="(liste) => ecrire('definirSousEnveloppes', { sousEnveloppes: liste })"
        />
        <div class="colonne">
          <CalendrierInitiative
            :demarrage="demarrage"
            :duree="duree"
            :souhaite="souhaite"
            :statut="(lecture.montants.statutBudget as StatutBudget | null)"
            :annee="exercice.annee"
            :modifiable="peutChiffrer"
            :statut-modifiable="peutStatuer"
            @demarrer="demarrer"
            @statuer="(s) => ecrire('definirStatutBudget', { statut: s })"
          />
          <RunInitiative
            :run="run"
            :modifiable="peutChiffrer"
            @changer="(r) => ecrire('definirRunInitiative', { run: r })"
          />
        </div>
      </div>
      <PhasageInitiative
        :montants="lecture.montants"
        :run-annuel="run?.annuel ?? null"
        :annee="exercice.annee"
      />
      <ChargesInitiative
        :montants="lecture.montants"
        :complements="lecture.complements"
        :annee="exercice.annee"
        :libelle="portefeuille"
        :modifiable="peutChiffrer"
        @surcharger="surcharger"
      />
    </template>
  </div>
</template>

<style scoped>
.budget-initiative { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.1rem; }
.bloc { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 26rem), 1fr)); gap: 1.1rem; align-items: start; }
.bloc > :first-child { grid-column: span 1; }
.colonne { display: grid; gap: 1.1rem; align-content: start; }
.erreur { margin: 0; padding: 0.6rem 0.9rem; border-radius: var(--rayon); border: 1px solid var(--statut-ecart); }
.alertes { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
.alerte { padding: 0.6rem 0.8rem; border-radius: var(--rayon); border: 1px solid color-mix(in srgb, var(--statut-attente) 50%, var(--bordure)); background: color-mix(in srgb, var(--statut-attente) 14%, var(--surface)); font-size: 0.86rem; }
@media (min-width: 70rem) { .bloc { grid-template-columns: 1.55fr 1fr; } }
</style>
