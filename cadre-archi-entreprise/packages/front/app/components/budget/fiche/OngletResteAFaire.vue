<script setup lang="ts">
import { useApiBudget } from '~/api/budget'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonFiche from '~/components/budget/fiche/BoutonFiche.vue'
import PastilleValeur from '~/components/budget/PastilleValeur.vue'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { type ApercuResteAFaireApi, type FicheArbitrageApi } from '~/utils/fiche-arbitrage'
import { partiesTrimestre } from '~/utils/trimestres'

/**
 * Onglet « Ajuster » de la fiche latérale (UX-E04-F20 Q2) : la revue du reste à faire (F14). Passé arrêté, coût, reste au budget, coût revu, écart et montant par
 * trimestre viennent de l'aperçu du serveur (`previsualiserResteAFaire`), relu à chaque saisie ; reste à faire, durée restante (1 à 8, Q3), features livrées et
 * motif sont saisis à la main (Q5) et enregistrés d'un geste (`reviserResteAFaire`). L'ajustement du coût total (L6) est dans l'onglet Budget de la fiche complète.
 */
const props = defineProps<{ fiche: FicheArbitrageApi; edition: boolean }>()
const emit = defineEmits<{ modifie: [] }>()
const { t } = useI18n()
const api = useApiBudget()
const { formaterK, ecartK } = useFormatBudget()
const apercu = ref<ApercuResteAFaireApi | null>(null)
const saisie = ref<{ resteAFaire?: number; duree?: number }>({})
const features = ref<number | null>(null)
const motif = ref('')
const lecture = useEnvoi()
const envoi = useEnvoi()
const peut = computed(() => props.edition && props.fiche.droits.resteAFaire)
let numero = 0

const lire = async (): Promise<void> => {
  const mien = ++numero
  try {
    const lu = await api.lireApercuResteAFaire({ id: props.fiche.initiative, exercice: props.fiche.exercice, ...saisie.value })
    if (mien !== numero) return
    if (apercu.value === null) features.value = lu.featuresLivreesPct
    apercu.value = lu
    lecture.erreur.value = ''
  } catch (e) {
    if (mien === numero) lecture.dire(e)
  }
}
/** Seule une initiative retenue dans une campagne de l'exercice a un reste à faire à revoir (F14 V14-9) : sinon, rien n'est demandé au serveur. */
const retenue = computed(() => props.fiche.campagne.retenueDans !== null)
onMounted(() => { if (retenue.value) void lire() })
watch(() => props.fiche.budget.empreinte, () => { if (retenue.value) void lire() })
const changer = (champ: 'resteAFaire' | 'duree', v: number | null): void => {
  saisie.value = { ...saisie.value, [champ]: v === null ? undefined : v }
  void lire()
}
const refus = computed(() => {
  const r = apercu.value?.refus ?? null
  return r === null || r === 'sans_trimestre' ? '' : t(`erreur.detail.${r}`)
})
/** « 3 trim. (plan) », « 4 trim. (+1) » : l'écart à la durée par défaut vient du serveur ; signes et parenthèses sont dans la langue. */
const libelleDuree = (c: string): string => {
  const e = apercu.value?.durees.find((x) => String(x.duree) === c)?.ecart ?? 0
  const duree = t('budget.reste.duree', { n: Number(c) })
  return t('budget.reste.duree_option', { duree, ecart: e === 0 ? t('budget.reste.plan') : t(e > 0 ? 'budget.reste.ecart_plus' : 'budget.reste.ecart_moins', { n: Math.abs(e) }) })
}
const arrete = computed(() => (apercu.value === null ? '' : t('budget.grille.trimestre', { n: partiesTrimestre(apercu.value.arrete).trimestre, annee: partiesTrimestre(apercu.value.arrete).annee })))
const enregistrer = async (): Promise<void> => {
  const a = apercu.value
  if (a === null || !peut.value) return
  const ok = await envoi.executer(() => api.reviserResteAFaire({
    id: props.fiche.initiative, empreinte: props.fiche.budget.empreinte, exercice: props.fiche.exercice, resteAFaire: a.resteAFaire, dureeRestante: a.dureeRestante,
    featuresLivreesPct: features.value, ...(motif.value.trim() === '' ? {} : { motif: motif.value.trim() }),
  }))
  if (ok) {
    saisie.value = {}
    motif.value = ''
  }
  emit('modifie')
}
</script>

<template>
  <div
    class="reste"
    data-testid="onglet-ajuster"
  >
    <MessageErreur :message="envoi.erreur.value || lecture.erreur.value || refus" />
    <p
      v-if="!retenue"
      class="discret"
      data-testid="reste-non-retenue"
    >
      {{ t('budget.reste.non_retenue') }}
    </p>
    <p
      v-else-if="apercu?.refus === 'sans_trimestre'"
      class="discret"
      data-testid="reste-non-datee"
    >
      {{ t('budget.reste.non_datee') }}
    </p>
    <template v-else-if="apercu">
      <p class="discret">
        {{ t('budget.reste.intro', { arrete }) }}
      </p>
      <dl class="calc">
        <dt>{{ t('budget.reste.cout_total') }}</dt><dd>{{ formaterK(apercu.coutTotal) }}</dd>
        <dt>{{ t('budget.reste.passe') }}</dt><dd data-testid="reste-passe">
          {{ formaterK(apercu.passe) }}
        </dd>
        <dt>{{ t('budget.reste.reste_au_budget') }}</dt><dd>{{ formaterK(apercu.resteAuBudget) }}</dd>
      </dl>
      <dl class="champs">
        <dt>{{ t('budget.reste.features') }}</dt>
        <dd>
          <ChampSaisie
            :model-value="features"
            :etiquette="t('budget.reste.features')"
            :modifiable="peut"
            :largeur="4"
            effacable
            repli="—"
            @valider="(v) => { features = typeof v === 'number' ? v : null }"
          />
        </dd>
        <dt>{{ t('budget.reste.reste_a_faire') }}</dt>
        <dd>
          <ChampSaisie
            :model-value="apercu.resteAFaire"
            unite="€"
            :largeur="9"
            :etiquette="t('budget.reste.reste_a_faire')"
            :modifiable="peut"
            @valider="(v) => changer('resteAFaire', typeof v === 'number' ? Math.round(v) : null)"
          />
        </dd>
        <dt>{{ t('budget.reste.duree_restante') }}</dt>
        <dd>
          <PastilleValeur
            :valeur="String(apercu.dureeRestante)"
            :options="apercu.durees.map((x) => String(x.duree))"
            :libelles="libelleDuree"
            vide=""
            :etiquette="t('budget.reste.duree_restante')"
            :menu="t('budget.reste.duree_restante')"
            :modifiable="peut"
            @choisi="(v) => changer('duree', v === null ? null : Number(v))"
          />
        </dd>
        <template v-if="peut">
          <dt><label for="reste-motif">{{ t('budget.reste.motif') }}</label></dt>
          <dd>
            <input
              id="reste-motif"
              v-model="motif"
              class="motif"
              maxlength="500"
              :placeholder="t('budget.reste.motif_placeholder')"
            >
          </dd>
        </template>
      </dl>
      <dl class="calc">
        <dt class="fort">
          {{ t('budget.reste.cout_revu') }}
        </dt>
        <dd
          class="fort"
          :class="{ hausse: apercu.hausse }"
          data-testid="reste-cout-revu"
        >
          {{ apercu.inchange ? t('budget.reste.inchange') : t('budget.reste.revu', { avant: formaterK(apercu.coutTotal), apres: formaterK(apercu.coutTotalRevu), ecart: ecartK(apercu.ecart) }) }}
        </dd>
        <dt>{{ t('budget.reste.par_trimestre') }}</dt><dd>{{ formaterK(apercu.parTrimestre) }}</dd>
      </dl>
      <p
        v-if="apercu.hausse"
        class="hausse-note"
        role="status"
      >
        {{ t('budget.reste.hausse') }}
      </p>
      <BoutonFiche
        v-if="peut"
        :disabled="envoi.envoi.value || apercu.refus !== null"
        data-testid="reste-enregistrer"
        @click="enregistrer"
      >
        {{ t('budget.reste.enregistrer') }}
      </BoutonFiche>
      <p
        v-else
        class="discret"
      >
        {{ edition ? t('budget.reste.non_modifiable') : t('budget.reste.lecture') }}
      </p>
    </template>
  </div>
</template>

<style scoped>
.reste { display: grid; gap: 0.8rem; min-width: 0; }
@media (max-width: 56.25rem) { .reste { grid-template-columns: minmax(0, 1fr); } }
.discret { margin: 0; color: var(--texte-secondaire); font-size: 0.85rem; }
.calc, .champs { display: grid; grid-template-columns: 1fr auto; gap: 0.4rem 1rem; margin: 0; font-variant-numeric: tabular-nums; }
.calc { padding: 0.7rem 0.9rem; background: var(--surface-douce); border-radius: var(--rayon); }
.champs { align-items: center; }
dt { color: var(--texte-secondaire); } dd { margin: 0; text-align: right; justify-self: end; }
.fort { font-weight: 700; color: var(--texte); border-top: 1px solid var(--bordure); padding-top: 0.4rem; }
.hausse { color: var(--grille-au-dela-trait); }
.motif { font: inherit; width: 14rem; max-width: 100%; padding: 0.25rem 0.4rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.hausse-note { margin: 0; padding: 0.6rem 0.85rem; border-radius: var(--rayon); background: var(--bandeau-depasse-fond); font-size: 0.86rem; }
</style>
