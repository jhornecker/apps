<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import IdLink from '~/components/socle/IdLink.vue'
import type { PropositionVueApi } from '~/utils/chat'
import { cleErreurChat } from '~/utils/chat-session'
import { raisonEchec } from '~/utils/saisie'

/**
 * « C'est enregistré pour INI-007 Entrepôt de données cloud. » ou « C'est créé : INI-123 Portail revendeurs. » : le résultat d'une saisie confirmée
 * (bloc `resultat`, posé par le serveur, jamais par le modèle). Le détail par étape est sur la carte de la proposition ; ici, la phrase et la
 * trace dans l'historique. Une création partielle dit qu'une étape a échoué (le détail est sur la carte).
 */
const props = defineProps<{ proposition: PropositionVueApi }>()
const { t, te } = useI18n()
const m = computed(() => props.proposition.modification)
const creation = computed(() => props.proposition.creation)
/** Objets créés (INI-123 et son titre, lu sur la carte de création). */
const crees = computed(() => props.proposition.resultat.map((r) => ({ id: r.id, titre: creation.value?.objets.find((o) => o.cle === r.cle)?.titre ?? '' })))
const f = computed(() => ({ t: (c: string, p?: Record<string, unknown>) => t(c, p ?? {}), te }))
const partielle = computed(() => props.proposition.statut === 'echec' && (m.value?.bilan.some((b) => b.statut === 'appliquee') ?? false))
const conflit = computed(() => props.proposition.erreur?.code === 'conflit_modification')
/** Clé de la phrase ; `executee` et `partielle` nomment l'objet, `echec` dit la raison (la première étape refusée, sinon l'erreur de la proposition). */
const cle = computed<'executee' | 'partielle' | 'echec' | 'expiree' | 'conflit' | 'cree' | 'cree_partiel'>(() => {
  if (props.proposition.statut === 'expiree') return 'expiree'
  if (creation.value !== null) return props.proposition.statut === 'executee' ? 'cree' : crees.value.length > 0 ? 'cree_partiel' : 'echec'
  if (props.proposition.statut === 'executee') return 'executee'
  if (conflit.value) return 'conflit'
  return partielle.value ? 'partielle' : 'echec'
})
const raison = computed(() => {
  const refus = (m.value?.bilan ?? creation.value?.bilan ?? []).find((b) => b.statut === 'echec')
  return refus !== undefined ? raisonEchec(refus.erreur, f.value) : raisonEchec(props.proposition.erreur, f.value)
})
</script>

<template>
  <div
    v-if="m !== null || creation !== null"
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
      v-else-if="cle === 'cree'"
      keypath="chat.resultat.cree"
      tag="p"
      scope="global"
    >
      <template #objets>
        <template
          v-for="(o, i) in crees"
          :key="o.id"
        >
          <template v-if="i > 0">
            {{ t('chat.resultat.separateur') }}
          </template>
          <IdLink
            :id="o.id"
            en-ligne
          /> {{ o.titre }}
        </template>
      </template>
    </i18n-t>
    <p v-else-if="cle === 'cree_partiel'">
      {{ t('chat.resultat.cree_partiel') }}
    </p>
    <p
      v-else-if="creation !== null"
      role="alert"
    >
      {{ raison }}
    </p>
    <i18n-t
      v-else-if="m !== null"
      :keypath="`chat.resultat.${cle}`"
      tag="p"
      scope="global"
    >
      <template #id>
        <IdLink :id="m?.cible ?? ''" />
      </template>
      <template #titre>
        {{ m?.titre }}
      </template>
      <template #raison>
        {{ raison }}
      </template>
    </i18n-t>
    <p
      v-if="cle === 'executee' || cle === 'cree'"
      class="historique"
    >
      {{ t(cle === 'cree' ? 'chat.resultat.historique_creation' : 'chat.resultat.historique') }}
    </p>
  </div>
</template>

<style scoped>
.resultat { display: grid; gap: 0.3rem; }
.resultat:not(:first-child) { margin-top: 0.55rem; }
.resultat p { margin: 0; }
.historique { font-size: 0.8125rem; color: var(--texte-secondaire); }
</style>
