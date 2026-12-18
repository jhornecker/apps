<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import MenuStatutRetention, { type LigneMenuRetention, type StatutRetention } from '~/components/budget/campagne/MenuStatutRetention.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useChoixCampagne } from '~/composables/useChoixCampagne'
import type { FicheArbitrageApi } from '~/utils/fiche-arbitrage'

/**
 * Statut de l'initiative dans la fiche latérale (UX-E04-F20, aligné sur la grille) : le MÊME menu que la pastille de la grille (annuelle comme période),
 * à la place des deux cases d'avant. Les choix et les droits viennent du serveur ; chaque geste est une commande existante. Quand le menu est grisé, la raison
 * donnée par le serveur est affichée dessous.
 */
const props = defineProps<{ fiche: FicheArbitrageApi; campagne: string | null; edition: boolean }>()
const emit = defineEmits<{ modifie: [] }>()
const { t } = useI18n()
const { erreur, retenir, projeter, declasser } = useChoixCampagne(() => emit('modifie'))
const c = computed(() => props.fiche.campagne)
const cible = computed(() => ({ initiative: props.fiche.initiative, empreinte: props.fiche.budget.empreinte }))
const ligne = computed<LigneMenuRetention>(() => ({
  initiative: props.fiche.initiative,
  reliquat: props.fiche.arbitrage.reliquat,
  choixRetention: c.value.choixRetention,
  choix: { nature: c.value.retenueDans !== null ? 'retenue' : 'case' },
  modifiable: { retention: c.value.droits.retenir || c.value.droits.projeter },
}))
const changerStatut = (choix: StatutRetention): Promise<void> => {
  if (choix.statut === 'non_retenue') return c.value.retenueDans !== null ? declasser(cible.value) : projeter(cible.value, props.fiche.exercice, false)
  if (choix.statut === 'retenue') return projeter(cible.value, props.fiche.exercice, true)
  return choix.campagne === undefined ? Promise.resolve() : retenir(cible.value, choix.campagne, true)
}
/** Raison du grisage : seulement si le serveur interdit (en lecture, la page n'est pas en édition : rien à expliquer). */
const raison = computed(() => {
  if (!props.edition || ligne.value.modifiable.retention) return ''
  const r = c.value.raisons.retenir ?? c.value.raisons.projeter
  return r === null ? '' : t(`budget.fiche.raison.${r}`)
})
</script>

<template>
  <div class="cases">
    <MessageErreur :message="erreur" />
    <div class="statut">
      <span>{{ t('budget.fiche.statut_campagne') }}</span>
      <MenuStatutRetention
        :ligne="ligne"
        :edition="edition"
        @statut="changerStatut"
      />
    </div>
    <small
      v-if="raison !== ''"
      class="raison"
      role="note"
      data-testid="fiche-statut-raison"
    >{{ raison }}</small>
  </div>
</template>

<style scoped>
.cases { display: grid; gap: 0.5rem; }
.statut { display: flex; justify-content: space-between; align-items: center; gap: 1rem; color: var(--texte-secondaire); }
.raison { color: var(--texte-secondaire); font-size: 0.8rem; }
</style>
