<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import IdLink from '~/components/socle/IdLink.vue'
import type { PropositionVueApi } from '~/utils/chat'
import { cleErreurChat } from '~/utils/chat-session'
import { raisonEchec } from '~/utils/saisie'

/**
 * « C'est enregistré pour INI-007 Entrepôt de données cloud. » : le résultat d'une saisie confirmée (bloc `resultat`, posé par le serveur,
 * jamais par le modèle). Le détail par étape est sur la carte de la proposition ; ici, la phrase et la trace dans l'historique.
 */
const props = defineProps<{ proposition: PropositionVueApi }>()
const { t, te } = useI18n()
const m = computed(() => props.proposition.modification)
const f = computed(() => ({ t: (c: string, p?: Record<string, unknown>) => t(c, p ?? {}), te }))
const partielle = computed(() => props.proposition.statut === 'echec' && (m.value?.bilan.some((b) => b.statut === 'appliquee') ?? false))
const conflit = computed(() => props.proposition.erreur?.code === 'conflit_modification')
/** Clé de la phrase ; `executee` et `partielle` nomment l'objet, `echec` dit la raison (la première étape refusée, sinon l'erreur de la proposition). */
const cle = computed<'executee' | 'partielle' | 'echec' | 'expiree' | 'conflit'>(() => {
  if (props.proposition.statut === 'executee') return 'executee'
  if (props.proposition.statut === 'expiree') return 'expiree'
  if (conflit.value) return 'conflit'
  return partielle.value ? 'partielle' : 'echec'
})
const raison = computed(() => {
  const refus = m.value?.bilan.find((b) => b.statut === 'echec')
  return refus !== undefined ? raisonEchec(refus.erreur, f.value) : raisonEchec(props.proposition.erreur, f.value)
})
</script>

<template>
  <div
    v-if="m !== null"
    class="resultat"
    :class="cle"
    data-testid="resultat-saisie"
  >
    <p
      v-if="cle === 'conflit'"
      role="alert"
    >
      {{ t(cleErreurChat('conflit_modification')) }}
    </p>
    <p v-else-if="cle === 'expiree'">
      {{ t('chat.resultat.expiree') }}
    </p>
    <i18n-t
      v-else
      :keypath="`chat.resultat.${cle}`"
      tag="p"
      scope="global"
    >
      <template #id>
        <IdLink :id="m.cible" />
      </template>
      <template #titre>
        {{ m.titre }}
      </template>
      <template #raison>
        {{ raison }}
      </template>
    </i18n-t>
    <p
      v-if="cle === 'executee'"
      class="historique"
    >
      {{ t('chat.resultat.historique') }}
    </p>
  </div>
</template>

<style scoped>
.resultat { display: grid; gap: 0.3rem; }
.resultat:not(:first-child) { margin-top: 0.55rem; }
.resultat p { margin: 0; }
.historique { font-size: 0.8125rem; color: var(--texte-secondaire); }
</style>
