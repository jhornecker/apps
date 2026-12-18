<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { PROFILS, type ProfilMenu } from '~/utils/menu-profil'
import { profilEffectif, voirEnTantQue } from '~/utils/vue-en-tant-que'

/** Choix du profil de « Voir en tant que » (admin seulement) : un bouton par profil, avec ce qu'il voit. */
const emit = defineEmits<{ ferme: [] }>()
const { t } = useI18n()
const choisir = async (p: ProfilMenu): Promise<void> => {
  voirEnTantQue(p)
  emit('ferme')
  await navigateTo('/flash')
}
</script>

<template>
  <Dialogue
    :titre="t('profils.voir.titre')"
    variante="simple"
    @ferme="emit('ferme')"
  >
    <p class="intro">
      {{ t('profils.voir.intro') }}
    </p>
    <ul class="profils">
      <li
        v-for="p in PROFILS"
        :key="p"
      >
        <button
          type="button"
          class="profil"
          :aria-current="profilEffectif === p ? 'true' : undefined"
          :aria-label="t('profils.voir.choisir', { profil: t(`profils.nom.${p}`) })"
          @click="choisir(p)"
        >
          <span class="nom">
            {{ t(`profils.nom.${p}`) }}
            <span
              v-if="profilEffectif === p"
              class="actuel"
            >{{ t('profils.voir.actuel') }}</span>
          </span>
          <span class="description">{{ t(`profils.description.${p}`) }}</span>
        </button>
      </li>
    </ul>
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('profils.voir.annuler') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.intro { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.profils { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
.profil {
  width: 100%; display: grid; gap: 0.2rem; text-align: left; padding: 0.65rem 0.85rem; font: inherit; color: inherit; cursor: pointer;
  background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon);
}
.profil:hover, .profil:focus-visible { border-color: var(--couleur-accent); outline: none; }
.profil[aria-current='true'] { border-color: var(--couleur-accent); background: var(--surface-douce); }
.nom { font-weight: 600; display: flex; gap: 0.5rem; align-items: baseline; }
.actuel { font-weight: 400; font-size: 0.8125rem; color: var(--texte-secondaire); }
.description { font-size: 0.875rem; color: var(--texte-secondaire); }
</style>
