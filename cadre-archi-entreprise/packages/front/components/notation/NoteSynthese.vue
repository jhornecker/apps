<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { AxeNotation } from '~/utils/notation'

/** Une note de la synthèse (maquette 01) : retenue sur 5, son mode, la proposée et ses critères, le motif d'une note forcée. */
const props = defineProps<{ titre: string; axe: AxeNotation }>()
const { t } = useI18n()
const mode = computed(() => {
  if (props.axe.retenue === null) return t('notation.synthese.non_notee')
  if (props.axe.mode === 'forcee') return t('notation.synthese.retenue_forcee')
  if (props.axe.mode === 'proposee') return t('notation.synthese.retenue_egale')
  return t('notation.synthese.retenue_main')
})
const criteres = computed(() => props.axe.proposition.comptes.map((c) => t(`notation.critere.${c.critere}`)).join(t('notation.explication.separateur')))
/** Segments de la barre : `r` jusqu'à la note retenue, `p` jusqu'à la proposée quand elle est au-dessus. */
const segments = computed(() => [1, 2, 3, 4, 5].map((i) => (i <= (props.axe.retenue ?? 0) ? 'r' : i <= (props.axe.proposition.note ?? 0) ? 'p' : '')))
</script>

<template>
  <div class="note-axe">
    <span class="k">{{ titre }}</span>
    <div class="ligne">
      <span class="note">{{ axe.retenue ?? t('notation.tiret') }}<small>{{ t('notation.synthese.sur_cinq') }}</small></span>
      <span class="discret">{{ mode }}</span>
    </div>
    <div
      class="barre"
      aria-hidden="true"
    >
      <i
        v-for="(s, i) in segments"
        :key="i"
        :class="s"
      />
    </div>
    <span class="discret">{{ axe.proposition.note === null ? t('notation.synthese.proposee_aucune') : t('notation.synthese.proposee', { note: axe.proposition.note, criteres }) }}</span>
    <span
      v-if="axe.mode === 'forcee'"
      class="force"
    >{{ axe.motif ? t('notation.synthese.forcee_par', { par: axe.par ?? '', motif: axe.motif }) : t('notation.synthese.forcee_sans_motif', { par: axe.par ?? '' }) }}</span>
  </div>
</template>

<style scoped>
.note-axe { display: flex; flex-direction: column; gap: 0.3rem; padding: 0.6rem 0.75rem; border: 1px solid var(--bordure); border-radius: var(--rayon); }
.k { font-size: 0.7rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.ligne { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.5rem; }
.note { font-size: 1.6rem; font-weight: 700; line-height: 1; }
.note small { font-size: 0.85rem; font-weight: 500; color: var(--texte-secondaire); }
.barre { display: flex; gap: 3px; }
.barre i { flex: 1; height: 0.4rem; border-radius: 3px; background: var(--bordure); }
.barre i.p { background: color-mix(in srgb, var(--couleur-accent) 35%, var(--surface)); }
.barre i.r { background: var(--couleur-accent); }
.discret { color: var(--texte-secondaire); font-size: 0.82rem; }
.force { color: var(--provenance-assistant-texte); font-size: 0.8rem; }
</style>
