<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { actionsVisibles, type ActionConfig } from '~/utils/actions'
import type { ObjetApi } from '~/utils/fiches/types'

/** Actions du haut de fiche (modifier, changer d'état…) : celles que le rôle et l'état de l'objet permettent. */
const props = defineProps<{ objet: ObjetApi }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const { etat } = useSession()
const actions = computed(() => actionsVisibles(props.objet.type, props.objet, etat.value.roles))
const ouverte = ref<ActionConfig | undefined>(undefined)
const fait = (): void => {
  ouverte.value = undefined
  emit('change')
}
</script>

<template>
  <div
    v-if="actions.length > 0"
    class="actions"
    role="group"
    :aria-label="t('action.actions')"
  >
    <button
      v-for="a in actions"
      :key="a.cle"
      type="button"
      @click="ouverte = a"
    >
      {{ t(`action.titre.${a.cle}`) }}
    </button>
    <FormulaireCommande
      v-if="ouverte"
      :key="ouverte.cle"
      :action="ouverte"
      :id-objet="objet.id"
      @fait="fait"
      @ferme="ouverte = undefined"
    />
  </div>
</template>

<style scoped>
.actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
button { font: inherit; padding: 0.35rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
button:hover { border-color: var(--couleur-accent); color: var(--couleur-accent); }
</style>
