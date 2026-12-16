<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SourceSaisieApi } from '~/utils/chat'
import { libelleChampSaisie } from '~/utils/saisie'
import { ecarteesAffichees, texteRepere } from '~/utils/source'

/**
 * Ce que le serveur a lu dans la source et ne propose pas (maquette scénarios 13 et 15) : les contradictions (la carte ne choisit pas, la question
 * est posée dans le fil) et les valeurs écartées par Cadre avec leur raison. Forme dérivée de la carte existante (LLD § 9.2).
 */
const props = defineProps<{ source: SourceSaisieApi }>()
const { t, te } = useI18n()
const f = { t: (c: string, p?: Record<string, unknown>) => t(c, p ?? {}), te }
const champ = (c: string): string => libelleChampSaisie(c, f)
const ecartees = computed(() => ecarteesAffichees(props.source))
</script>

<template>
  <div
    v-if="source.contradictions.length > 0"
    class="bloc"
  >
    <p class="sous">
      {{ t('chat.source.contradictions') }}
    </p>
    <ul
      class="alertes"
      :aria-label="t('chat.source.contradictions')"
    >
      <li
        v-for="c in source.contradictions"
        :key="c.champ"
      >
        {{ t('chat.source.contradiction', { champ: champ(c.champ) }) }}
        <span
          v-for="(e, i) in c.extraits"
          :key="i"
          class="src"
        >{{ [t('chat.source.extrait', { extrait: e.extrait }), texteRepere(e.repere, f)].filter((x) => x !== null).join(' · ') }}</span>
      </li>
    </ul>
  </div>
  <div
    v-if="ecartees.length > 0"
    class="bloc"
  >
    <p class="sous">
      {{ t('chat.source.ecartees') }}
    </p>
    <ul
      class="refus"
      :aria-label="t('chat.source.ecartees')"
    >
      <li
        v-for="e in ecartees"
        :key="`${e.champ}-${e.raison}`"
      >
        {{ t(`chat.source.ecartee.${e.raison}`, { champ: champ(e.champ) }) }}
      </li>
    </ul>
  </div>
</template>

<style scoped>
.bloc { display: grid; gap: 0.25rem; }
@media (max-width: 56.25rem) { .bloc { grid-template-columns: minmax(0, 1fr); } }
.sous { margin: 0 0 0.2rem; font-size: 0.72rem; font-weight: 600; color: var(--texte-secondaire); }
.alertes, .refus { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.25rem; font-size: 0.8rem; }
@media (max-width: 56.25rem) { .alertes, .refus { grid-template-columns: minmax(0, 1fr); } }
.alertes li { padding: 0.3rem 0.55rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-attente) 14%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-attente) 50%, var(--bordure)); }
.refus li { padding: 0.3rem 0.55rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-ecart) 8%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-ecart) 35%, var(--bordure)); }
.src { display: block; font-size: 0.74rem; font-style: italic; margin-top: 0.1rem; }
</style>
