<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { AvisGeneralApi, RevueOngletApi } from '~/api/adequation.types'
import { useFormat } from '~/composables/useFormat'
import { useSignalRevue } from '~/composables/useSignalRevue'
import { nomAffiche, type NomsApi } from '~/utils/personnes'

/**
 * Mise à jour d'un onglet d'adéquation (UX-E19) : date de la dernière mise à jour, prochaine mise à jour conseillée et signaux « à revoir », tous rendus par le serveur.
 * Mettre à jour, c'est enregistrer l'onglet avec son avis général ; « Marquer comme revue » confirme l'onglet tel quel (revu sans changement, qui et quand), sans toucher aux notes. Un signal, jamais un blocage.
 */
defineProps<{ revue: RevueOngletApi; avis: AvisGeneralApi | null; noms?: NomsApi | undefined; peutMarquer?: boolean; occupe?: boolean; erreur?: string }>()
const emit = defineEmits<{ marquer: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const { texteSignal: texte } = useSignalRevue()
</script>

<template>
  <Carte :titre="t('adequation.maj.titre')">
    <div class="corps">
      <dl class="maj">
        <dt>{{ t('adequation.maj.derniere') }}</dt>
        <dd>
          <b>{{ revue.revueLe ? date(revue.revueLe) : t('adequation.maj.jamais') }}</b>
          <small v-if="revue.sansChangement">{{ t('adequation.maj.sans_changement', { nom: nomAffiche(noms, revue.sansChangement.par), le: date(revue.sansChangement.le) }) }}</small>
          <small v-else-if="revue.revueLe && avis">{{ t('adequation.maj.par', { nom: nomAffiche(noms, avis.par) }) }}</small>
        </dd>
        <dt>{{ t('adequation.maj.prochaine') }}</dt>
        <dd><b>{{ revue.prochaineRevue ? date(revue.prochaineRevue) : '—' }}</b></dd>
      </dl>
      <p class="discret">
        {{ t('adequation.maj.annuelle') }}
      </p>
      <p
        v-for="s in revue.aRevoir ? revue.motifs : []"
        :key="`${s.motif}-${s.ref}`"
        class="signal-pastille"
      >
        <Pill
          :libelle="t('adequation.maj.a_revoir')"
          couleur="attente"
        /> {{ texte(s) }}
      </p>
      <button
        v-if="peutMarquer"
        type="button"
        class="bouton"
        :disabled="occupe"
        @click="emit('marquer')"
      >
        {{ t('adequation.maj.marquer') }}
      </button>
      <MessageErreur :message="erreur ?? ''" />
    </div>
  </Carte>
</template>

<style scoped>
.corps { display: grid; gap: 0.5rem; justify-items: start; font-size: 0.85rem; }
.corps p { margin: 0; }
.discret { color: var(--texte-secondaire); }
.maj { display: grid; grid-template-columns: 1fr auto; gap: 0.35rem 1rem; margin: 0; width: 100%; }
.maj dt { color: var(--texte); }
.maj dd { margin: 0; text-align: right; display: grid; }
@media (max-width: 56.25rem) { .maj dd { grid-template-columns: minmax(0, 1fr); } }
.maj dd small { color: var(--texte-secondaire); }
.signal-pastille { display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: center; }
</style>
