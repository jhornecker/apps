<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiRevues } from '~/api/revues'
import type { ChoixDecisionApi, DecisionRevueApi } from '~/api/revues.types'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'

/**
 * Panneau « Rendre la décision » (UX-E21, LLD § 8.5), ouvert sur place par le bouton de l'en-tête. Le serveur prérempli tout (`prerempli` : option recommandée, choix « Validé »,
 * montant et durée) et dit les choix permis (`choix`) ; changer d'option relit les chiffres de `voletParOption`. Rien n'est calculé ici : le montant accordé et la durée sont
 * envoyés tels que saisis à `rendreDecisionRevue`, qui refuse « Validé » avec un montant réduit, un « Validé en partie » sans écart, etc.
 */
const props = defineProps<{ vue: DecisionRevueApi }>()
const emit = defineEmits<{ rendue: []; ferme: [] }>()
const { t } = useI18n()
const api = useApiRevues()
const { erreur, executer, envoi } = useEnvoi({ generique: 'validation.erreur' })

const option = ref(props.vue.prerempli?.optionRetenue ?? 'aucune')
const choix = ref<ChoixDecisionApi>(props.vue.prerempli?.choix ?? 'valide')
const montant = ref('')
const duree = ref('')
const motif = ref('')
const reserves = ref(false)
const chiffresDe = (id: string): { montant: number | null; duree: number | null } => {
  const e = props.vue.voletParOption[id]?.demande.ecart
  return e === undefined ? { montant: props.vue.prerempli?.montantAccorde ?? null, duree: props.vue.prerempli?.dureeAccordee ?? null } : { montant: e.montant, duree: e.dureeTrimestres }
}
const preremplir = (): void => {
  const c = option.value === 'aucune' ? { montant: null, duree: null } : chiffresDe(option.value)
  montant.value = c.montant === null ? '' : String(c.montant)
  duree.value = c.duree === null ? '' : String(c.duree)
}
preremplir()
watch(option, preremplir)
const choisirOption = (id: string): void => { option.value = id }

const permis = computed(() => props.vue.choix.filter((c) => c.geste.permis))
const avecMontant = computed(() => props.vue.volet?.avant.montant != null || props.vue.prerempli?.montantAccorde != null)
const nombre = (texte: string): number | null => { const n = Number(texte.replaceAll(/[\s\u00a0\u202f]/g, '')); return texte.trim() === '' || !Number.isFinite(n) ? null : n }
const peutReserves = computed(() => choix.value === 'valide' && props.vue.revue.type !== 'intermediaire' && props.vue.revue.gestes.issuesProposables.some((i) => i.issue === 'go_reserves'))

const enregistrer = async (): Promise<void> => {
  const ok = await executer(async () => {
    await api.rendreDecisionRevue({
      decision: props.vue.decision.id, optionRetenue: option.value, choix: choix.value,
      ...(peutReserves.value && reserves.value ? { avecReserves: true } : {}),
      ...(avecMontant.value ? { montantAccorde: nombre(montant.value) } : {}),
      dureeAccordee: nombre(duree.value), ...(motif.value.trim() === '' ? {} : { motif: motif.value.trim() }),
    })
  })
  if (ok) emit('rendue')
}
</script>

<template>
  <section
    class="panneau"
    data-testid="panneau-decision"
    :aria-label="t('revue.decision.rendre')"
  >
    <h2>
      {{ t('revue.decision.rendre') }}
      <span class="aide">· {{ t('revue.decision.panneau_aide') }}</span>
    </h2>
    <div
      class="rang"
      role="group"
      :aria-label="t('revue.decision.option_retenue')"
    >
      <span class="detail">{{ t('revue.decision.option_retenue') }}</span>
      <button
        v-for="o in vue.options"
        :key="o.id"
        type="button"
        :class="{ actif: option === o.id }"
        :aria-pressed="option === o.id"
        @click="choisirOption(o.id)"
      >
        {{ t('revue.decision.option', { n: o.id.slice(1), titre: o.titre }) }}
      </button>
      <button
        type="button"
        :class="{ actif: option === 'aucune' }"
        :aria-pressed="option === 'aucune'"
        @click="choisirOption('aucune')"
      >
        {{ t('revue.decision.aucune') }}
      </button>
    </div>
    <div
      class="rang"
      role="group"
      :aria-label="t('revue.decision.decision')"
    >
      <span class="detail">{{ t('revue.decision.decision') }}</span>
      <button
        v-for="c in permis"
        :key="c.choix"
        type="button"
        :class="{ actif: choix === c.choix }"
        :aria-pressed="choix === c.choix"
        @click="choix = c.choix"
      >
        {{ t(`revue.choix.${c.choix}`) }}
      </button>
      <label
        v-if="peutReserves"
        class="reserves"
      ><input
        v-model="reserves"
        type="checkbox"
      > {{ t('revue.decision.avec_reserves') }}</label>
    </div>
    <div class="rang">
      <label v-if="avecMontant">{{ t('revue.decision.montant_accorde') }} <input
        v-model="montant"
        type="text"
        inputmode="numeric"
        class="court"
      > {{ t('revue.decision.euro') }}</label>
      <label>{{ t('revue.decision.duree_engagee') }} <input
        v-model="duree"
        type="text"
        inputmode="numeric"
        class="court"
      > {{ t('revue.budget.trimestres_unite') }}</label>
      <label class="motif">{{ t('revue.decision.motif') }} <input
        v-model="motif"
        type="text"
        :placeholder="t('revue.decision.motif_ph')"
      ></label>
      <button
        type="button"
        class="principal"
        data-testid="enregistrer-decision"
        :disabled="envoi"
        @click="enregistrer"
      >
        {{ t('revue.decision.enregistrer') }}
      </button>
      <button
        type="button"
        @click="emit('ferme')"
      >
        {{ t('revue.decision.fermer') }}
      </button>
    </div>
    <MessageErreur :message="erreur" />
  </section>
</template>

<style scoped>
.panneau { padding: 0.8rem 1rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon); background: var(--surface); display: grid; gap: 0.6rem; }
h2 { margin: 0 0 0.25rem; font-size: 1rem; }
.detail, .aide { color: var(--texte-secondaire); font-size: 0.875rem; font-weight: 400; }
.rang { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; }
button { font: inherit; padding: 0.3rem 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
button.actif { background: color-mix(in srgb, var(--statut-conforme) 14%, var(--surface)); border-color: var(--statut-conforme); color: var(--statut-conforme); font-weight: 600; }
button.principal { background: var(--couleur-accent); border-color: var(--couleur-accent); color: var(--couleur-sur-accent); }
input[type='text'] { font: inherit; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
input.court { width: 8rem; }
.motif { flex: 1; min-width: 14rem; display: flex; gap: 0.5rem; align-items: center; }
.motif input { flex: 1; }
</style>
