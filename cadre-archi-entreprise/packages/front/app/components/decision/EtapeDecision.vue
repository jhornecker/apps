<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/**
 * Une étape de la fiche de décision (E28, PNG `dossier-decision/enchainement`) : une seule est ouverte à la fois. Faite, elle se replie en une ligne verte avec « modifier » ;
 * pas encore atteinte, elle est en pointillé et dit quand elle s'ouvre. Rien n'est calculé ici : l'état vient de l'appelant.
 */
defineProps<{ numero: number; titre: string; etat: 'ouverte' | 'faite' | 'a_venir'; resume?: string; quand?: string; /** Décision rendue : plus d'étapes, seulement le contenu. */ plat?: boolean }>()
const emit = defineEmits<{ ouvrir: [] }>()
const { t } = useI18n()
</script>

<template>
  <div
    v-if="plat"
    class="plat"
    :data-testid="`etape-${numero}`"
  >
    <slot />
  </div>
  <section
    v-else
    class="etape"
    :class="etat"
    :data-testid="`etape-${numero}`"
    :data-etat="etat"
  >
    <header>
      <span class="num">{{ etat === 'faite' ? '✓' : numero }}</span>
      <h2>{{ titre }}</h2>
      <span
        v-if="etat === 'faite' && resume"
        class="resume"
      >{{ resume }}</span>
      <span
        v-if="etat === 'a_venir' && quand"
        class="quand"
      >{{ quand }}</span>
      <button
        v-if="etat === 'faite'"
        type="button"
        class="modifier"
        :data-testid="`etape-${numero}-modifier`"
        @click="emit('ouvrir')"
      >
        {{ t('geste_decision.etapes.modifier') }}
      </button>
    </header>
    <div
      v-if="etat === 'ouverte'"
      class="corps"
    >
      <slot />
    </div>
  </section>
</template>

<style scoped>
.etape { border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); padding: 0.7rem 1rem; display: grid; gap: 0.6rem; }
.etape.faite { border-color: color-mix(in srgb, var(--geste-recommande) 70%, var(--bordure)); background: color-mix(in srgb, var(--geste-recommande) 22%, var(--surface)); }
.etape.a_venir { border-style: dashed; color: var(--texte-secondaire); background: transparent; }
header { display: flex; gap: 0.6rem; align-items: center; flex-wrap: wrap; }
h2 { margin: 0; font-size: 1rem; }
.num { display: inline-grid; place-items: center; width: 1.5rem; height: 1.5rem; border-radius: 50%; background: color-mix(in srgb, var(--texte-secondaire) 14%, var(--surface)); font-size: 0.8125rem; font-weight: 600; }
.faite .num { background: var(--geste-recommande); color: var(--texte); }
.ouverte .num { background: var(--geste-decision); color: var(--surface); }
.resume, .quand { color: var(--texte-secondaire); font-size: 0.875rem; }
.modifier { margin-left: auto; all: unset; cursor: pointer; color: var(--couleur-accent); font-size: 0.875rem; margin-inline-start: auto; }
.modifier:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.corps, .plat { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; }
.etape { min-width: 0; }
</style>
