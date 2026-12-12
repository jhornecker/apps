<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useFormat } from '~/composables/useFormat'
import { lienSource, type LigneManuelle } from '~/utils/technologies'

/** « Dates saisies à la main » (maquette 07) : versions absentes de la source ou sans calendrier ; chaque ligne ouvre sa technologie. */
defineProps<{ manuelles: readonly LigneManuelle[] }>()
const emit = defineEmits<{ ouvrir: [technologie: string] }>()
const { t } = useI18n()
const { date } = useFormat()
</script>

<template>
  <Carte :titre="t('technologie.ecran.manuelles.titre')">
    <template #action>
      <Pill
        couleur="attente"
        :libelle="String(manuelles.length)"
      />
    </template>
    <p class="discret">
      {{ t('technologie.ecran.manuelles.aide') }}
    </p>
    <p v-if="manuelles.length === 0">
      {{ t('technologie.ecran.manuelles.vide') }}
    </p>
    <ul class="def">
      <li
        v-for="m in manuelles"
        :key="`${m.technologie}:${m.cycle ?? ''}`"
      >
        <i18n-t
          keypath="technologie.ecran.ligne"
          tag="span"
        >
          <template #version>
            <b>{{ m.cycle ? t('technologie.ecran.version_cycle', { titre: m.titre, cycle: m.cycle }) : m.titre }}</b>
          </template>
          <template #detail>
            {{ m.etat !== 'saisie' ? t(`technologie.ecran.manuelles.${m.etat}`) : m.motif ? t('technologie.ecran.manuelles.saisie', { date: date(m.finRetenue, 'mois'), motif: m.motif }) : t('technologie.ecran.manuelles.saisie_sans_motif', { date: date(m.finRetenue, 'mois') }) }}
          </template>
        </i18n-t>
        <button
          type="button"
          class="lien"
          @click="emit('ouvrir', m.technologie)"
        >
          {{ t(m.etat === 'a_saisir' ? 'technologie.ecran.manuelles.saisir' : 'technologie.ecran.manuelles.modifier') }}
        </button>
        <a
          v-if="m.produitEndoflife ?? m.produitPropose"
          class="lien"
          :href="lienSource(m.produitEndoflife ?? m.produitPropose ?? '')"
          target="_blank"
          rel="noopener noreferrer"
        >{{ t('technologie.ecran.manuelles.chercher') }}</a>
      </li>
    </ul>
  </Carte>
</template>

<style scoped>
p { margin: 0 0 0.5rem; font-size: 0.86rem; }
.discret { color: var(--texte-secondaire); font-size: 0.82rem; }
.def { list-style: none; margin: 0; padding: 0; font-size: 0.85rem; }
.def li { padding: 0.3rem 0; border-top: 1px solid var(--bordure); }
.def li:first-child { border-top: 0; }
.lien { margin-left: 0.4rem; padding: 0; font: inherit; font-size: 0.82rem; color: var(--couleur-accent); background: none; border: 0; cursor: pointer; text-decoration: underline; }
</style>
