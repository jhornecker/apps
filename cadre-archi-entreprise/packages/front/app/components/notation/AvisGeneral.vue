<script setup lang="ts">
import { useId } from 'vue'
import { useI18n } from 'vue-i18n'
import PastilleEtatChamp from '~/components/fiches/PastilleEtatChamp.vue'
import type { NomsApi } from '~/utils/personnes'

/**
 * Avis général d'un onglet d'adéquation (UX-E19) : obligatoire pour enregistrer, daté et signé, il remplace le précédent à chaque mise à jour.
 * SIMULÉ en maquette : l'obligation est tenue par l'écran, le serveur ne la porte pas encore.
 */
defineProps<{ modifiable: boolean; aide: string; /** Avis enregistré (auteur, date) tant que le texte n'a pas changé. */ saisi?: { par: string; le: string; origine?: 'personne' | 'assistant' } | null; /** Proposition de l'assistant (UX-E32, citation vérifiée par le serveur) : montrée tant que le texte n'a pas été réécrit. */ propose?: { source: string; extrait: string } | null; noms?: NomsApi | undefined }>()
const avis = defineModel<string>({ required: true })
const { t } = useI18n()
const id = `avis-${useId()}`
</script>

<template>
  <Carte>
    <div class="entete">
      <label
        :for="id"
        class="titre"
      >{{ t('adequation.avis.titre') }} <span
        class="etoile"
        aria-hidden="true"
      >*</span></label>
      <span class="discret">{{ t('adequation.avis.obligatoire') }}</span>
      <PastilleEtatChamp
        v-if="propose"
        etat="propose"
      />
      <PastilleEtatChamp
        v-else-if="saisi"
        etat="saisi"
        :par="saisi.par"
        :le="saisi.le"
        :noms="noms"
        :origine="saisi.origine ?? 'personne'"
      />
    </div>
    <textarea
      :id="id"
      v-model="avis"
      :readonly="!modifiable"
      required
      rows="4"
      maxlength="2000"
      :aria-label="t('adequation.avis.etiquette')"
    />
    <p
      v-if="propose"
      class="discret propose"
    >
      {{ t('assistant_d_abord.adequation.avis_aide') }} {{ propose.source === '' ? '' : t('assistant_d_abord.adequation.citation', { source: propose.source, extrait: propose.extrait }) }}
    </p>
    <p class="discret">
      {{ aide }}
    </p>
  </Carte>
</template>

<style scoped>
.entete { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 1rem; margin-bottom: 0.5rem; }
.titre { font-weight: 700; font-size: 1rem; }
.etoile { color: var(--texte-ecart); }
textarea { width: 100%; box-sizing: border-box; font: inherit; min-height: 4.5rem; resize: vertical; padding: 0.55rem 0.7rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
textarea:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 1px; }
.discret { margin: 0.4rem 0 0; color: var(--texte-secondaire); font-size: 0.82rem; }
.entete .discret { margin: 0; }
.propose { overflow-wrap: anywhere; color: var(--provenance-assistant-texte); }
</style>
