<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useChoixCampagne } from '~/composables/useChoixCampagne'
import type { FicheArbitrageApi } from '~/utils/fiche-arbitrage'

/**
 * Cases de la fiche latérale (UX-E04-F20) : « Retenue dans la campagne de période » (la campagne ouverte dans la page) et « Projetée dans l'annuelle » (cochée et
 * figée pour une retenue : projeter ne retient pas, retenir projette). Chaque case est une commande existante ; les droits viennent du serveur.
 */
const props = defineProps<{ fiche: FicheArbitrageApi; campagne: string | null; edition: boolean }>()
const emit = defineEmits<{ modifie: [] }>()
const { t } = useI18n()
const { erreur, retenir, projeter } = useChoixCampagne(() => emit('modifie'))
const c = computed(() => props.fiche.campagne)
const retenue = computed(() => c.value.retenueDans !== null)
const cible = computed(() => ({ initiative: props.fiche.initiative, empreinte: props.fiche.budget.empreinte }))
/** Raison du grisage : seulement si c'est le serveur qui interdit (en lecture, la page n'est pas en édition : rien à expliquer). */
const raison = (cle: 'retenir' | 'projeter'): string => {
  const r = props.edition ? c.value.raisons[cle] : null
  return r === null ? '' : t(`budget.fiche.raison.${r}`)
}
const changerRetenue = (coche: boolean): void => {
  const campagne = coche ? props.campagne : c.value.retenueDans
  if (campagne !== null) void retenir(cible.value, campagne, coche)
}
</script>

<template>
  <div class="cases">
    <MessageErreur :message="erreur" />
    <label>
      <span>{{ t('budget.fiche.retenue_periode') }}</span>
      <input
        type="checkbox"
        :checked="retenue"
        :disabled="!(edition && c.droits.retenir)"
        :title="raison('retenir')"
        :aria-describedby="raison('retenir') === '' ? undefined : 'raison-retenir'"
        data-testid="fiche-retenue"
        @change="changerRetenue(($event.target as HTMLInputElement).checked)"
      >
    </label>
    <small
      v-if="raison('retenir') !== ''"
      id="raison-retenir"
      class="raison"
      data-testid="fiche-retenue-raison"
    >{{ raison('retenir') }}</small>
    <label>
      <span>{{ t('budget.fiche.projetee_annuelle') }}</span>
      <input
        type="checkbox"
        :checked="retenue || c.projetee"
        :disabled="retenue || !(edition && c.droits.projeter)"
        :title="raison('projeter')"
        :aria-describedby="raison('projeter') === '' ? undefined : 'raison-projeter'"
        data-testid="fiche-projetee"
        @change="projeter(cible, fiche.exercice, ($event.target as HTMLInputElement).checked)"
      >
    </label>
    <small
      v-if="raison('projeter') !== ''"
      id="raison-projeter"
      class="raison"
      data-testid="fiche-projetee-raison"
    >{{ raison('projeter') }}</small>
  </div>
</template>

<style scoped>
.cases { display: grid; gap: 0.5rem; }
@media (max-width: 56.25rem) { .cases { grid-template-columns: minmax(0, 1fr); } }
label { display: flex; justify-content: space-between; align-items: center; gap: 1rem; color: var(--texte-secondaire); }
small.raison { color: var(--texte-secondaire); font-size: 0.8rem; margin-top: -0.25rem; }
input { width: 1.1rem; height: 1.1rem; accent-color: var(--couleur-accent); }
</style>
