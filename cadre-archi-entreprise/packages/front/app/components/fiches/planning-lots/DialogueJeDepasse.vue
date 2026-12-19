<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiBudget } from '~/api/budget'
import type { DepassementApi, VuePlanningBudgetApi } from '~/api/budget.types'
import Dialogue from '~/components/socle/Dialogue.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormatBudget } from '~/composables/useFormatBudget'

/**
 * « Je dépasse / je réduis » (UX-E40, W8) : le porteur déclare une hausse ou une baisse par lot (en k€, signée) et un motif, voit l'effet calculé par le serveur
 * (simulation, rien n'est écrit), puis envoie. Sous le seuil du Paramétrage l'ajustement est direct ; au-dessus, une demande de hausse part au comité d'investissement.
 */
const props = defineProps<{ id: string; vue: VuePlanningBudgetApi }>()
const emit = defineEmits<{ ferme: []; fait: [] }>()
const { t } = useI18n()
const api = useApiBudget()
const { formaterMontantK } = useFormatBudget()
const { envoi, erreur, executer } = useEnvoi({ generique: 'planning_lots.depasse.erreur' })

const lots = computed(() => props.vue.lots.filter((l) => l.statut !== 'abandonne'))
const saisie = ref<Record<string, string>>({})
const motif = ref('')
const apercu = ref<DepassementApi | undefined>(undefined)
const resultat = ref<DepassementApi | undefined>(undefined)

const nombre = (v: string | undefined): number => {
  const n = Number((v ?? '').replace(',', '.').replace(/\s/g, ''))
  return Number.isFinite(n) ? n : 0
}
const ajustements = computed(() => lots.value.flatMap((l) => (nombre(saisie.value[l.id]) === 0 ? [] : [{ lot: l.id, delta: Math.round(nombre(saisie.value[l.id]) * 1000) }])))
const pret = computed(() => ajustements.value.length > 0 && motif.value.trim() !== '')
const modifie = (): void => { apercu.value = undefined }

const simuler = async (): Promise<void> => {
  await executer(async () => { apercu.value = await api.declarerDepassement({ id: props.id, motif: motif.value.trim(), ajustements: ajustements.value, simuler: true }) })
}
const envoyer = async (): Promise<void> => {
  const ok = await executer(async () => { resultat.value = await api.declarerDepassement({ id: props.id, motif: motif.value.trim(), ajustements: ajustements.value }) })
  if (ok) emit('fait')
}
const signe = (n: number): string => `${n > 0 ? '+' : ''}${formaterMontantK(n)}`
const motifBloquant = computed(() => (apercu.value?.controle.bloquant === undefined || apercu.value.controle.bloquant === null ? '' : t(`planning_lots.depasse.bloquant_${apercu.value.controle.bloquant}`)))
</script>

<template>
  <Dialogue
    :titre="t('planning_lots.depasse.titre')"
    variante="popup"
    croix
    @ferme="emit('ferme')"
  >
    <div
      v-if="resultat !== undefined"
      data-testid="depasse-resultat"
    >
      <p>
        <b>{{ resultat.decision === 'direct' ? t('planning_lots.depasse.fait_direct') : t('planning_lots.depasse.fait_comite', { demande: resultat.demande ?? '' }) }}</b>
      </p>
      <p class="note">
        {{ resultat.decision === 'direct' ? t('planning_lots.depasse.apres_direct') : t('planning_lots.depasse.apres_comite') }}
      </p>
    </div>
    <div
      v-else
      class="corps"
    >
      <p class="note">
        {{ t('planning_lots.depasse.intro', { accorde: vue.etat.retenu === null ? '—' : formaterMontantK(vue.etat.retenu) }) }}
      </p>
      <div
        v-for="l in lots"
        :key="l.id"
        class="ligne"
      >
        <label :for="`dep-${l.id}`"><b>{{ l.titre }}</b> <span class="note">{{ formaterMontantK(l.total) }}</span></label>
        <span class="nombre">
          <input
            :id="`dep-${l.id}`"
            v-model="saisie[l.id]"
            inputmode="decimal"
            :placeholder="t('planning_lots.depasse.placeholder')"
            :data-testid="`depasse-lot-${l.id}`"
            @input="modifie"
          >
          {{ t('planning_lots.depasse.unite') }}
        </span>
      </div>
      <label class="motif">
        <span class="k">{{ t('planning_lots.depasse.motif') }}</span>
        <textarea
          v-model="motif"
          maxlength="2000"
          data-testid="depasse-motif"
          @input="modifie"
        />
      </label>
      <div
        v-if="apercu !== undefined"
        class="apercu"
        data-testid="depasse-apercu"
      >
        <div class="conseq">
          <span />
          <span class="k">{{ t('planning_lots.depasse.avant') }}</span>
          <span class="k">{{ t('planning_lots.depasse.apres') }}</span>
          <span class="t">{{ t('planning_lots.depasse.build') }}</span>
          <span>{{ formaterMontantK(apercu.avant.build.total) }}</span>
          <span><b>{{ formaterMontantK(apercu.apres.build.total) }}</b></span>
          <span class="t">{{ t('planning_lots.depasse.demande') }}</span>
          <span>{{ formaterMontantK(apercu.avant.demande) }}</span>
          <span><b>{{ formaterMontantK(apercu.apres.demande) }}</b></span>
          <span class="t">{{ t('planning_lots.depasse.charge') }}</span>
          <span>{{ apercu.avant.charge.reduce((n, c) => n + c.etp, 0).toFixed(1) }}</span>
          <span><b>{{ apercu.apres.charge.reduce((n, c) => n + c.etp, 0).toFixed(1) }}</b></span>
        </div>
        <div
          class="route"
          :class="{ comite: apercu.decision === 'comite' }"
          data-testid="depasse-route"
        >
          <b>{{ apercu.decision === 'direct' ? t('planning_lots.depasse.route_direct') : t('planning_lots.depasse.route_comite') }}</b>
          <span class="note">
            {{ t('planning_lots.depasse.ecart', { ecart: signe(apercu.controle.ecart), accorde: formaterMontantK(apercu.accorde) }) }}
            <template v-if="apercu.decision === 'comite'"> {{ motifBloquant }}</template>
          </span>
        </div>
      </div>
      <p
        v-if="apercu?.decision === 'comite' && apercu.demandeEnCours"
        class="erreur"
        role="alert"
        data-testid="depasse-en-cours"
      >
        {{ t('planning_lots.depasse.en_cours') }}
      </p>
      <p
        v-if="erreur !== ''"
        class="erreur"
        role="alert"
      >
        {{ erreur }}
      </p>
    </div>
    <template #pied>
      <button
        type="button"
        class="btn"
        @click="emit('ferme')"
      >
        {{ resultat === undefined ? t('action.annuler') : t('planning_lots.depasse.fermer') }}
      </button>
      <button
        v-if="resultat === undefined && apercu === undefined"
        type="button"
        class="btn primaire"
        data-testid="depasse-voir"
        :disabled="!pret || envoi"
        @click="simuler"
      >
        {{ t('planning_lots.depasse.voir') }}
      </button>
      <button
        v-else-if="resultat === undefined"
        type="button"
        class="btn primaire"
        data-testid="depasse-envoyer"
        :disabled="envoi || (apercu?.decision === 'comite' && apercu.demandeEnCours)"
        @click="envoyer"
      >
        {{ apercu?.decision === 'comite' ? t('planning_lots.depasse.envoyer_comite') : t('planning_lots.depasse.envoyer') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.corps { display: grid; gap: 0.75rem; }
.note { color: var(--texte-secondaire); font-size: 0.85rem; }
.ligne { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
.nombre { display: inline-flex; align-items: center; gap: 0.35rem; white-space: nowrap; }
.nombre input { width: 6.5rem; text-align: right; }
.motif { display: grid; gap: 0.25rem; }
.motif textarea { min-height: 4.5rem; }
.k { font-size: 0.8rem; color: var(--texte-secondaire); }
.conseq { display: grid; grid-template-columns: 1fr auto auto; gap: 0.3rem 1rem; align-items: baseline; }
.t { font-weight: 600; }
.route { display: grid; gap: 0.15rem; margin-top: 0.6rem; padding: 0.6rem 0.8rem; border-left: 3px solid var(--statut-conforme); background: var(--surface-douce); border-radius: var(--rayon); }
.route.comite { border-left-color: var(--statut-attente); }
.erreur { color: var(--texte-ecart); margin: 0; }
@media (max-width: 40rem) { .ligne { flex-wrap: wrap; } }
</style>
