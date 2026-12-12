<script setup lang="ts">
import { useApiBudget } from '~/api/budget'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Cartouche, { type ChiffreCartouche } from '~/components/socle/Cartouche.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { lireBudgetInitiative, type BornesApi, type LectureMontantsInitiativeApi, type ResumeExerciceApi, type RunApi } from '~/utils/budget'
import { lireTrimestre } from '~/utils/trimestres'

/**
 * Cartouche budget de l'en-tête de la fiche initiative (maquette 31) : coût total, part de l'exercice, report, run nouveau et charge
 * interne, au-dessus des onglets, pour une initiative chiffrée (extension Budget active). Les chiffres viennent de
 * `GET /budget/initiatives/:id/montants` ; `exerciceId` (sinon l'exercice par défaut du serveur) ; `version` (l'empreinte de la fiche) relit le cartouche après une saisie de l'onglet Budget.
 */
const props = defineProps<{ id: string; objet: Readonly<Record<string, unknown>>; version?: string | null | undefined; exerciceId?: string | undefined }>()
const { t } = useI18n()
const { formaterMontant, formaterK, formaterNombre } = useFormatBudget()
const api = useApiBudget()
const { libelle, charger: chargerParametrage } = useParametrage()

const lecture = ref<LectureMontantsInitiativeApi | undefined>(undefined)
const exercice = ref<ResumeExerciceApi | undefined>(undefined)

const run = computed<RunApi | null>(() => (props.objet['run'] as RunApi | null | undefined) ?? null)
const portefeuille = computed(() => (typeof props.objet['portefeuille'] === 'string' ? libelle(props.objet['portefeuille']) : ''))
const trimestre = (q: string): string => {
  const l = lireTrimestre(q)
  return l === undefined ? q : t('budget.trimestre', { rang: l.rang, annee: l.annee })
}
const fourchette = (b: BornesApi | null, plein: string, vide: string): string => (b === null ? vide : t(plein, { debut: trimestre(b.debut), fin: trimestre(b.fin) }))

const chiffres = computed<readonly ChiffreCartouche[]>(() => {
  const l = lecture.value
  const e = exercice.value
  if (l === undefined || e === undefined) return []
  const m = l.montants
  const c = l.complements
  const n = m.sousEnveloppesAllouees.length
  const charge = c.chargeExercice
  return [
    {
      cle: 'cout', libelle: t('budget.initiative.cartouche.cout'), valeur: formaterMontant(m.coutTotalDemande),
      precision: t('budget.initiative.cartouche.cout_precision', { n, alloue: formaterMontant(m.coutTotalAlloue) }, n),
    },
    {
      cle: 'part', libelle: t('budget.initiative.cartouche.part', { annee: e.annee }), valeur: formaterMontant(m.buildExercice),
      precision: fourchette(c.phasage.bornes.exercice, 'budget.initiative.cartouche.part_precision', t('budget.initiative.cartouche.part_vide')),
    },
    {
      cle: 'report', libelle: t('budget.initiative.cartouche.report', { annee: e.annee + 1 }), valeur: formaterMontant(m.report),
      precision: fourchette(c.phasage.bornes.report, 'budget.initiative.cartouche.report_precision', t('budget.initiative.cartouche.report_vide')),
    },
    {
      cle: 'run', libelle: t('budget.initiative.cartouche.run'),
      valeur: run.value === null ? t('socle.cellule.vide') : formaterK(run.value.annuel), ...(run.value === null ? {} : { unite: t('budget.unite.par_an') }),
      precision: run.value === null || m.debutRun === null
        ? t('budget.initiative.cartouche.run_vide')
        : t('budget.initiative.cartouche.run_precision', { nature: t(`budget.run_nature.${run.value.nature}`), debut: trimestre(m.debutRun), run: formaterMontant(m.runExercice), annee: e.annee }),
    },
    {
      cle: 'charge', libelle: t('budget.initiative.cartouche.charge', { annee: e.annee }),
      valeur: charge.pic.etp === undefined ? formaterNombre(charge.jh, 0) : formaterNombre(charge.pic.etp, 1),
      unite: charge.pic.etp === undefined ? t('budget.unite.jh') : t('budget.unite.etp'),
      precision: t('budget.initiative.cartouche.charge_precision', { jh: formaterNombre(charge.jh, 0), portefeuille: portefeuille.value }),
    },
  ]
})

const lire = async (): Promise<void> => {
  try {
    await chargerParametrage()
    const lu = await lireBudgetInitiative(api, props.id, props.exerciceId)
    exercice.value = lu?.exercice
    // Une initiative non chiffrée n'a pas de cartouche : l'onglet Budget invite à la chiffrer.
    lecture.value = lu !== null && lu.lecture.montants.chiffree ? lu.lecture : undefined
  } catch {
    lecture.value = undefined
  }
}
onMounted(lire)
watch(() => [props.id, props.version, props.exerciceId], lire)
</script>

<template>
  <Cartouche
    v-if="lecture"
    :chiffres="chiffres"
    :etiquette="t('budget.initiative.titre')"
    data-testid="entete-budget"
  />
</template>
