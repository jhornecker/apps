<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiBudget } from '~/api/budget'
import type { ReglagePlanningApi } from '~/api/budget.types'
import Carte from '~/components/socle/Carte.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'

/**
 * Paramétrage › Général (architecte) : durée maximale d'un lot et d'une initiative, et seuils de « Je dépasse » (UX-E40, W8) en k€ et en % du coût accordé.
 * Un seul seuil réglé : celui-là. Les deux : l'ajustement n'est direct que s'il respecte les deux. Aucun : 10 %. Le serveur contrôle et applique.
 */
const { t } = useI18n()
const api = useApiBudget()
const { envoi, erreur, executer } = useEnvoi({ generique: 'planning_lots.parametrage.erreur' })
const lu = ref<ReglagePlanningApi | undefined>(undefined)
const duree = ref('')
const keur = ref('')
const pct = ref('')
const message = ref('')
const erreurLecture = ref(false)

const remplir = (r: ReglagePlanningApi): void => {
  lu.value = r
  duree.value = String(r.dureeMaxTrimestres)
  keur.value = r.seuilDepassementKeur === null ? '' : String(r.seuilDepassementKeur)
  pct.value = r.seuilDepassementPct === null ? '' : String(r.seuilDepassementPct)
}
onMounted(async () => {
  try { remplir(await api.lireReglagePlanning()) } catch { erreurLecture.value = true }
})
const nombre = (v: string): number | null | undefined => {
  const brut = v.trim().replace(',', '.')
  if (brut === '') return null
  const n = Number(brut)
  return Number.isFinite(n) && n >= 0 ? n : undefined
}
const enregistrer = async (): Promise<void> => {
  message.value = ''
  const k = nombre(keur.value)
  const p = nombre(pct.value)
  const d = Number(duree.value)
  if (k === undefined || p === undefined || !Number.isInteger(d) || d < 1) {
    erreur.value = t('planning_lots.parametrage.invalide')
    return
  }
  const fait = await executer(async () => { remplir(await api.definirPlanning({ dureeMaxTrimestres: d, seuilDepassementKeur: k, seuilDepassementPct: p })) })
  if (fait) message.value = t('planning_lots.parametrage.enregistre')
}
</script>

<template>
  <Carte :titre="t('planning_lots.parametrage.titre')">
    <MessageErreur :message="erreurLecture ? t('planning_lots.parametrage.erreur_lecture') : ''" />
    <div class="champs">
      <label>
        <span>{{ t('planning_lots.parametrage.duree') }}</span>
        <input
          v-model="duree"
          inputmode="numeric"
          data-testid="plan-duree"
        >
      </label>
      <label>
        <span>{{ t('planning_lots.parametrage.seuil_keur') }}</span>
        <input
          v-model="keur"
          inputmode="decimal"
          :placeholder="t('planning_lots.parametrage.aucun')"
          data-testid="plan-seuil-keur"
        >
      </label>
      <label>
        <span>{{ t('planning_lots.parametrage.seuil_pct') }}</span>
        <input
          v-model="pct"
          inputmode="decimal"
          :placeholder="t('planning_lots.parametrage.aucun')"
          data-testid="plan-seuil-pct"
        >
      </label>
    </div>
    <p class="aide">
      {{ t('planning_lots.parametrage.aide') }}
    </p>
    <p
      v-if="lu !== undefined"
      class="aide"
      data-testid="plan-effectifs"
    >
      {{ t('planning_lots.parametrage.effectifs', { keur: lu.seuilsEffectifs.keur ?? '—', pct: lu.seuilsEffectifs.pct ?? '—' }) }}
    </p>
    <button
      type="button"
      class="enregistrer"
      data-testid="plan-enregistrer"
      :disabled="envoi || lu === undefined"
      @click="enregistrer"
    >
      {{ t('planning_lots.parametrage.enregistrer') }}
    </button>
    <span
      v-if="message !== ''"
      class="aide"
      role="status"
    >{{ message }}</span>
    <MessageErreur :message="erreur" />
  </Carte>
</template>

<style scoped>
.champs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.75rem; }
.champs label { display: grid; gap: 0.25rem; font-size: 0.9rem; }
.aide { color: var(--texte-secondaire); font-size: 0.85rem; }
@media (max-width: 40rem) { .champs { grid-template-columns: minmax(0, 1fr); } }
</style>
