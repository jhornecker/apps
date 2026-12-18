<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { PropositionVueApi } from '~/utils/chat'
import { estArretee, phaseMasse, texteBilan } from '~/utils/masse'

/**
 * Ce que dit la carte de masse après le « oui » (UX-E13-L4, scénarios 18 et 22) : la progression pendant l'application (« Application… 17 sur 25 », la
 * session relit la conversation toutes les 2 s), puis le bilan (« 24 modifiées · 8 inchangées · 1 en conflit · 0 en échec · 4 refusées à l'aperçu »).
 * Les gestes viennent du serveur (`gestes`), le front ne les déduit pas : « Arrêter » tant que `gestes.arreter` (puis « Arrêt demandé » quand
 * `arretDemande`), « Reprendre » quand `gestes.reprendre` (application interrompue, arrêtée ou orpheline : le serveur rejoue les mêmes lignes avec les
 * mêmes valeurs ; le front ne mesure aucun délai). Tous les nombres viennent du serveur ; aucun n'est calculé ici.
 */
const props = defineProps<{ proposition: PropositionVueApi; occupe: boolean }>()
const emit = defineEmits<{ reprendre: []; arreter: [] }>()
const { t, n, te } = useI18n()
const m = computed(() => props.proposition.masse)
const phase = computed(() => phaseMasse(props.proposition))
const bilan = computed(() => (m.value === null ? null : texteBilan(m.value, { t: (c, p) => t(c, p ?? {}), te, n, d: () => '', portefeuille: (c) => c })))
const arretee = computed(() => estArretee(props.proposition))
const progression = computed(() => t('chat.masse.progression', { traitees: n(m.value?.traitees ?? 0, 'entier'), total: n(m.value?.comptes.modifiees ?? 0, 'entier') }))
</script>

<template>
  <div
    v-if="m !== null"
    class="bilan-masse"
  >
    <template v-if="phase === 'application'">
      <progress
        :max="m.comptes.modifiees"
        :value="m.traitees"
        :aria-label="t('chat.masse.progression_nom')"
      />
      <p
        class="progression"
        role="status"
        aria-live="polite"
      >
        {{ progression }}
      </p>
      <p
        v-if="m.arretDemande"
        class="arret-demande"
        role="status"
        aria-live="polite"
      >
        {{ t('chat.masse.arret_demande') }}
      </p>
    </template>
    <p
      v-else-if="bilan !== null"
      class="bilan"
    >
      {{ bilan }}
    </p>
    <div
      v-if="phase === 'interrompue'"
      class="interrompue"
    >
      <p role="alert">
        {{ t(arretee ? 'chat.masse.arretee' : 'chat.masse.interrompue', { traitees: n(m.traitees, 'entier') }) }}
      </p>
    </div>
    <p
      v-else-if="phase === 'application' && m.gestes.reprendre"
      class="orpheline"
      role="alert"
    >
      {{ t('chat.masse.orpheline') }}
    </p>
    <div
      v-if="m.gestes.arreter || m.gestes.reprendre"
      class="gestes"
    >
      <button
        v-if="m.gestes.arreter"
        type="button"
        :disabled="occupe"
        @click="emit('arreter')"
      >
        {{ t('chat.masse.arreter') }}
      </button>
      <button
        v-if="m.gestes.reprendre"
        type="button"
        class="principal"
        :disabled="occupe"
        @click="emit('reprendre')"
      >
        {{ t('chat.masse.reprendre') }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.bilan-masse { display: grid; gap: 0.4rem; }
@media (max-width: 56.25rem) { .bilan-masse { grid-template-columns: minmax(0, 1fr); } }
p { margin: 0; }
progress { width: 100%; height: 0.55rem; accent-color: var(--couleur-accent); }
.progression, .bilan, .arret-demande { font-weight: 600; font-size: 0.9rem; }
.gestes { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.interrompue, .orpheline { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.9rem; padding: 0.4rem 0.6rem; border-radius: var(--rayon-petit); border: 1px solid color-mix(in srgb, var(--statut-ecart) 45%, var(--bordure)); background: color-mix(in srgb, var(--statut-ecart) 8%, var(--surface)); font-size: 0.85rem; }
button { font: inherit; font-size: 0.88rem; padding: 0.35rem 0.95rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure); background: var(--surface); color: var(--texte); cursor: pointer; }
button.principal { background: var(--couleur-accent); border-color: var(--couleur-accent); color: var(--couleur-sur-accent); font-weight: 600; }
button:disabled { opacity: 0.55; cursor: not-allowed; }
button:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
</style>
