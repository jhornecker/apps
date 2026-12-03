<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { teinteOrigine } from '~/utils/parametrage'

/** Légende des couleurs d'origine : les teintes sont les variables `--origine-N` du thème, dans l'ordre du paramétrage. */
const props = defineProps<{ origines: readonly string[]; note?: string | undefined }>()
const { t, te } = useI18n()
const libelle = (code: string): string => (te(`code.origine.${code}`) ? t(`code.origine.${code}`) : code)
</script>

<template>
  <div class="legende">
    <ul
      class="origines"
      :aria-label="t('planification.legende.titre')"
    >
      <li
        v-for="o in props.origines"
        :key="o"
      >
        <span
          class="pastille"
          :class="`origine--${teinteOrigine(props.origines, o)}`"
          aria-hidden="true"
        />{{ libelle(o) }}
      </li>
    </ul>
    <p
      v-if="note"
      class="note"
    >
      {{ note }}
    </p>
  </div>
</template>

<style scoped>
.legende { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0.5rem 1.25rem; padding: 0 0 1rem; margin-bottom: 1rem; border-bottom: 1px solid var(--bordure); }
.origines { display: flex; flex-wrap: wrap; gap: 0.25rem 1.1rem; list-style: none; margin: 0; padding: 0; font-size: 0.875rem; }
.origines li { display: inline-flex; align-items: center; gap: 0.4rem; }
.pastille { --c: var(--origine-0); display: inline-block; width: 0.75rem; height: 0.75rem; border-radius: 3px; background: var(--c); }
.origine--1 { --c: var(--origine-1); }
.origine--2 { --c: var(--origine-2); }
.origine--3 { --c: var(--origine-3); }
.origine--4 { --c: var(--origine-4); }
.origine--5 { --c: var(--origine-5); }
.origine--6 { --c: var(--origine-6); }
.note { margin: 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
</style>
