<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/** Légende : les quatre signes (PNG 02 du 17 déc.), puis l'explication du chiffre (score) et du fond rose (conflit). */
withDefaults(defineProps<{ toutVoir?: boolean }>(), { toutVoir: false })
const { t } = useI18n()
</script>

<template>
  <ul
    class="legende"
    :aria-label="t('adherences.legende')"
  >
    <li><i class="disque" /> {{ t('adherences.legende_obligatoire') }}</li>
    <li><i class="anneau" /> {{ t('adherences.legende_souhaitable') }}</li>
    <li><i class="echantillon"><i class="disque rouge" /></i> {{ t('adherences.legende_conflit') }}</li>
    <li><i class="puce">{{ t('adherences.exemple_score') }}</i> {{ t('adherences.legende_a_traiter') }}</li>
    <li v-if="toutVoir">
      <i class="cercle" /> {{ t('adherences.legende_ignoree') }}
    </li>
  </ul>
  <div class="explications">
    <p>{{ t('adherences.explication_score') }}</p>
    <p>{{ t('adherences.explication_conflit') }}</p>
  </div>
</template>

<style scoped>
.legende { list-style: none; display: flex; flex-wrap: wrap; gap: 0.5rem 1.6rem; align-items: center; margin: 1rem 0 0; padding: 0; font-size: 0.86rem; color: var(--texte-secondaire); }
li { display: inline-flex; gap: 0.45rem; align-items: center; }
i { display: inline-block; flex: none; font-style: normal; }
.disque, .anneau, .cercle { border-radius: 50%; box-sizing: border-box; }
.disque { width: 0.8rem; height: 0.8rem; background: var(--symbole); }
.anneau { width: 0.8rem; height: 0.8rem; border: 2px solid var(--symbole); }
.cercle { width: 0.9rem; height: 0.9rem; border: 2px solid var(--statut-brouillon); }
.disque.rouge { background: var(--statut-ecart); }
.explications { margin: 0.6rem 0 0; display: grid; gap: 0.3rem; font-size: 0.84rem; color: var(--texte-secondaire); max-width: 60rem; }
.explications p { margin: 0; }
.echantillon { display: inline-flex; align-items: center; justify-content: center; width: 1.6rem; height: 1.3rem; border-radius: 3px; background: color-mix(in srgb, var(--statut-ecart) 14%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-ecart) 35%, var(--surface)); }
.puce { min-width: 1.9rem; padding: 0.12rem 0.4rem; border-radius: 999px; text-align: center; font-weight: 700; font-size: 0.8rem; color: var(--couleur-accent); background: color-mix(in srgb, var(--couleur-accent) 14%, var(--surface)); }
</style>
