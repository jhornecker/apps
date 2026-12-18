<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import BlocRattachement from '~/components/technologies/BlocRattachement.vue'
import { aTraiter } from '~/utils/a-traiter-technologies'
import type { EcranTechnologiesApi } from '~/utils/technologies'

/**
 * Bloc unique « À traiter » (maquette, 18 déc.) : remplace l'alerte rouge, le bloc de rattachement, le journal et « Dates saisies à la main ».
 * Calcul SIMULÉ côté front (voir `utils/a-traiter-technologies.ts`) ; les gestes de rattachement restent ceux du serveur.
 */
const props = defineProps<{ ecran: EcranTechnologiesApi }>()
const emit = defineEmits<{ ouvrir: [technologie: string]; change: [] }>()
const { t } = useI18n()
const a = computed(() => aTraiter(props.ecran))
</script>

<template>
  <section
    class="a-traiter"
    :aria-label="t('technologie.ecran.a_traiter.titre')"
  >
    <h2>{{ t('technologie.ecran.a_traiter.titre') }} <span class="n">{{ a.total }}</span></h2>
    <p
      v-if="a.total === 0"
      class="vide"
    >
      {{ t('technologie.ecran.a_traiter.rien') }}
    </p>
    <p
      v-if="a.erreur"
      class="erreur"
      role="alert"
    >
      {{ t(`technologie.synchronisation.erreur.${a.erreur}`) }}
    </p>
    <template v-if="a.horsSupport.length > 0">
      <h3>{{ t('technologie.ecran.a_traiter.hors_support', a.horsSupport.length) }}</h3>
      <ul>
        <li
          v-for="l in a.horsSupport"
          :key="`${l.technologie}:${l.cycle}`"
        >
          <button
            type="button"
            class="lien"
            @click="emit('ouvrir', l.technologie)"
          >
            {{ l.titre }} {{ l.cycle }}
          </button>
          <span class="discret">{{ t('technologie.ecran.a_traiter.applications', { n: l.applications }, l.applications) }}</span>
        </li>
      </ul>
    </template>
    <template v-if="a.sansPosition.length > 0">
      <h3>{{ t('technologie.ecran.a_traiter.sans_position', a.sansPosition.length) }}</h3>
      <ul>
        <li
          v-for="l in a.sansPosition"
          :key="`${l.technologie}:${l.cycle}`"
        >
          <button
            type="button"
            class="lien"
            @click="emit('ouvrir', l.technologie)"
          >
            {{ l.titre }} {{ l.cycle }}
          </button>
          <span class="discret">{{ t('technologie.ecran.a_traiter.applications', { n: l.applications }, l.applications) }}</span>
        </li>
      </ul>
    </template>
    <template v-if="a.rattachements > 0">
      <h3>{{ t('technologie.ecran.a_traiter.rattachements', a.rattachements) }}</h3>
      <BlocRattachement
        :bloc="ecran.rattachement"
        :rattacher="ecran.gestes.rattacher"
        @change="emit('change')"
        @ouvrir="(id) => emit('ouvrir', id)"
      />
    </template>
  </section>
</template>

<style scoped>
.a-traiter { padding: 0.75rem 1rem; background: var(--surface); border: 1px solid color-mix(in srgb, var(--statut-attente) 40%, var(--bordure)); border-radius: var(--rayon); }
h2 { margin: 0 0 0.4rem; font-size: 1rem; }
h3 { margin: 0.7rem 0 0.25rem; font-size: 0.85rem; color: var(--texte-secondaire); }
.n { display: inline-block; min-width: 1.4rem; padding: 0 0.4rem; text-align: center; font-size: 0.8rem; color: var(--couleur-sur-statut); background: var(--statut-attente); border-radius: 1rem; }
ul { list-style: none; margin: 0; padding: 0; font-size: 0.88rem; }
li { display: flex; flex-wrap: wrap; gap: 0.2rem 0.7rem; align-items: baseline; padding: 0.25rem 0; border-top: 1px solid var(--bordure); }
li:first-child { border-top: 0; }
.lien { padding: 0; font: inherit; font-weight: 600; color: var(--couleur-accent); background: none; border: 0; cursor: pointer; text-decoration: underline; }
.discret { color: var(--texte-secondaire); font-size: 0.82rem; }
.vide { margin: 0; color: var(--texte-secondaire); }
.erreur { margin: 0.3rem 0; color: var(--statut-ecart); }
</style>
