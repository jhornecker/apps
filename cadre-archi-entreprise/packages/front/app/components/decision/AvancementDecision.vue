<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { DossierDecisionApi } from '~/api/instances.types'

/**
 * Avancement du dossier d'une décision (fiche décision unique, PNG `fiche-adr`) : le pourcentage est celui que le serveur sert (`dossier.presents` sur `dossier.attendus`), les
 * manques sont dits en mots. Rien n'est calculé ici hors la mise en pourcentage de deux nombres du serveur.
 */
const props = defineProps<{ dossier: DossierDecisionApi | null; figee: boolean }>()
const { t } = useI18n()
const pourcent = computed(() => (props.dossier === null || props.dossier.attendus === 0 ? 0 : Math.round((props.dossier.presents / props.dossier.attendus) * 100)))
</script>

<template>
  <section
    class="carte"
    data-testid="avancement-decision"
  >
    <div class="ligne">
      <h2>{{ t('geste_decision.avancement.titre') }} <b>{{ pourcent }} %</b></h2>
      <progress
        class="barre"
        max="100"
        :value="pourcent"
        :aria-label="t('geste_decision.avancement.titre')"
      />
      <span
        v-if="dossier"
        class="aide"
      >{{ t('geste_decision.avancement.resume', { presents: dossier.presents, attendus: dossier.attendus }) }}</span>
    </div>
    <p
      v-if="!figee"
      class="aide"
    >
      {{ t('geste_decision.entete.au_fil_de_l_eau') }}
    </p>
  </section>
</template>

<style scoped>
.carte { padding: 0.8rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.ligne { display: flex; align-items: center; gap: 1rem; flex-wrap: wrap; }
h2 { margin: 0; font-size: 1rem; }
.barre { flex: 1 1 10rem; max-width: 22rem; height: 0.6rem; accent-color: var(--couleur-accent); }
.aide { color: var(--texte-secondaire); font-size: 0.875rem; margin: 0.3rem 0 0; }
.ligne .aide { margin: 0; }
</style>
