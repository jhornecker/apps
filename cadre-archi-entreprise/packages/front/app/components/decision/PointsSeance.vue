<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiInstances } from '~/api/instances'
import type { SeanceGesteApi } from '~/api/instances.types'
import IdLink from '~/components/socle/IdLink.vue'
import { lienFiche } from '~/utils/ids'

/**
 * Les points de la séance, un par décision à inscrire (UX-E29-F04, PNG `seance`) : la question, la durée, le dossier complet ou incomplet, les options et la recommandée, avec
 * « Rendre la décision » (ouvre la fiche, où se tranche) et « Retirer de la séance ». Tout vient du serveur (`lireSeanceGeste`) ; « Démarrer la séance » et la durée par point
 * passent par les commandes `demarrerSeance` et `reglerPointSeance`.
 */
const props = defineProps<{ revue: string; retrait: boolean; occupe: boolean; cle: string }>()
const emit = defineEmits<{ retirer: [id: string]; change: [] }>()
const { t } = useI18n()
const tSeance = (cle: string, p: Record<string, string>): string => t(cle, p)
const api = useApiInstances()
const seance = ref<SeanceGesteApi | null>(null)
const erreur = ref(false)
const charger = async (): Promise<void> => {
  try {
    const lue = await api.lireSeanceGeste({ id: props.revue })
    seance.value = Array.isArray(lue.points) ? lue : null
    erreur.value = false
  } catch {
    erreur.value = true
  }
}
const rendue = (statut: string): boolean => statut === 'acceptee' || statut === 'rejetee' || statut === 'ajournee'
/** Numéro d'ordre parmi les points encore à traiter : un point déjà tranché n'a pas de numéro. */
const numero = (i: number): number => (seance.value?.points ?? []).slice(0, i + 1).filter((p) => !rendue(p.statut)).length
const recommandee = (i: number): string => seance.value?.points[i]?.options.find((o) => o.recommandee)?.titre ?? ''
const demarrer = async (): Promise<void> => {
  try {
    await api.demarrerSeance({ revue: props.revue })
    emit('change')
  } catch {
    erreur.value = true
  }
}
const regler = async (decision: string, e: Event): Promise<void> => {
  const v = Number((e.target as HTMLInputElement).value)
  if (!Number.isInteger(v) || v < 1 || v > 1440) return
  try {
    await api.reglerPointSeance({ revue: props.revue, decision, dureeMin: v })
    await charger()
  } catch {
    erreur.value = true
  }
}
onMounted(charger)
watch(() => props.cle, charger)
</script>

<template>
  <div
    v-if="seance !== null && seance.points.length > 0"
    data-testid="points-seance"
  >
    <p
      v-if="erreur"
      class="detail"
      role="alert"
    >
      {{ t('geste_decision.seance.erreur') }}
    </p>
    <p class="detail">
      {{ t('geste_decision.seance.avancement', { rendus: String(seance.avancement.rendus), total: String(seance.avancement.total) }, seance.avancement.rendus) }}
      · {{ t('geste_decision.seance.duree_totale', { n: String(seance.dureePoints), prevu: String(seance.dureeMin) }) }}
      <strong
        v-if="seance.depassement !== null && seance.depassement > 0"
        class="depasse"
      >
        {{ t('geste_decision.seance.depassement', { n: String(seance.depassement) }) }}
      </strong>
      <button
        v-if="seance.peutDemarrer"
        type="button"
        class="ambre"
        :disabled="occupe"
        @click="demarrer"
      >
        {{ t('geste_decision.seance.demarrer') }}
      </button>
    </p>
    <ol class="points">
      <li
        v-for="(p, i) in seance.points"
        :key="p.decision"
        class="point"
        :class="{ rendue: rendue(p.statut) }"
      >
        <span class="rang">{{ rendue(p.statut) ? t('geste_decision.seance.fait_symbole') : numero(i) }}</span>
        <div class="corps">
          <p class="titre">
            <b>{{ p.titre }}</b> <IdLink :id="p.decision" />
          </p>
          <p class="detail">
            <template v-if="rendue(p.statut)">
              {{ t('geste_decision.seance.deja_tranche') }}
            </template>
            <template v-else>
              {{ p.dossier.complet ? t('geste_decision.seance.dossier_complet') : t('geste_decision.seance.dossier_incomplet', { n: String(p.dossier.manquants.length) }) }}
              · {{ t('geste_decision.seance.options', { n: p.options.length }, p.options.length) }}<template v-if="recommandee(i)">
                , {{ t('geste_decision.seance.recommandee', { option: recommandee(i) }) }}
              </template>
            </template>
          </p>
        </div>
        <label
          v-if="!rendue(p.statut) && retrait"
          class="duree"
        >
          {{ t('geste_decision.seance.duree') }}
          <input
            type="number"
            min="1"
            max="1440"
            :value="p.dureeMin ?? ''"
            :disabled="occupe"
            @change="regler(p.decision, $event)"
          >
        </label>
        <NuxtLink
          v-if="!rendue(p.statut)"
          :to="lienFiche(p.decision)"
          class="bouton ambre"
        >
          {{ t('geste_decision.seance.rendre') }}
        </NuxtLink>
        <button
          v-if="retrait && !rendue(p.statut)"
          type="button"
          :disabled="occupe"
          :aria-label="tSeance('seance.retirer_sujet', { id: p.decision })"
          @click="emit('retirer', p.decision)"
        >
          {{ t('geste_decision.seance.retirer') }}
        </button>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.points { list-style: none; margin: 0 0 1rem; padding: 0; display: grid; gap: 0.6rem; }
@media (max-width: 56.25rem) { .points { grid-template-columns: minmax(0, 1fr); } }
.point { display: grid; grid-template-columns: 1.8rem 1fr auto auto auto; gap: 0.7rem; align-items: center; padding: 0.7rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.point.rendue { opacity: 0.8; }
.point:not(.rendue) { border-left: 4px solid var(--statut-attente); }
.rang { width: 1.5rem; height: 1.5rem; border-radius: 50%; background: color-mix(in srgb, var(--statut-attente) 18%, var(--surface)); text-align: center; line-height: 1.5rem; font-size: 0.8125rem; font-weight: 700; }
.titre, .detail { margin: 0; }
.detail { color: var(--texte-secondaire); font-size: 0.875rem; }
.bouton, button { font: inherit; padding: 0.3rem 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; text-decoration: none; }
.ambre { background: var(--statut-attente); border-color: var(--statut-attente); color: var(--couleur-sur-statut); font-weight: 600; }
button:disabled { opacity: 0.55; }
.depasse { font-weight: 700; margin: 0 0.5rem; }
.duree input { width: 4.5rem; font: inherit; }
</style>
