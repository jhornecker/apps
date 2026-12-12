<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { lirePlanning } from '~/composables/planning/contexte'

/** Sous l'en-tête de la carte Planning : aide ou mode « lier », légende du graphique, formulaire du nouveau lot. */
const { t } = useI18n()
const { lots, modeLien, depart, nouveau, titre, duree, occupe, libelleTrimestre, rechercherCible, annulerLien, ajouterLot } = lirePlanning()
</script>

<template>
  <p
    v-if="modeLien"
    class="aide mode-lien"
    role="status"
  >
    <span>{{ t('planning.mode_lien', { lot: modeLien }) }}</span>
    <button
      type="button"
      class="bouton petit"
      @click="rechercherCible"
    >
      {{ t('planning.chercher_cible') }}
    </button>
    <button
      type="button"
      class="bouton petit"
      @click="annulerLien"
    >
      {{ t('planning.annuler') }}
    </button>
  </p>
  <p
    v-else
    class="aide"
  >
    {{ lots?.demarrage === null ? t('planning.aide_sans_date', { depart: libelleTrimestre(depart) }) : t('planning.aide', { depart: libelleTrimestre(depart) }) }}
  </p>
  <ul class="legende">
    <li><span class="echantillon lot" />{{ t('planning.legende.lot') }}</li>
    <li><span class="echantillon externe" />{{ t('planning.legende.externe') }}</li>
    <li><span class="echantillon externe estimee" />{{ t('planning.legende.estimee') }}</li>
    <li><span class="trait sequence" />{{ t('planning.legende.sequence') }}</li>
    <li><span class="trait tenue" />{{ t('planning.legende.tenue') }}</li>
    <li><span class="trait rouge" />{{ t('planning.legende.non_tenue') }}</li>
  </ul>
  <div
    v-if="nouveau"
    class="nouveau-lot"
  >
    <label>
      <span class="legende-champ">{{ t('planning.nouveau.titre') }}</span>
      <input
        v-model="titre"
        type="text"
        maxlength="200"
        @keydown.enter.prevent="ajouterLot"
      >
    </label>
    <label>
      <span class="legende-champ">{{ t('planning.nouveau.duree') }}</span>
      <input
        v-model="duree"
        type="text"
        inputmode="numeric"
        maxlength="2"
        class="court"
        @keydown.enter.prevent="ajouterLot"
      >
    </label>
    <button
      type="button"
      class="bouton principal"
      :disabled="occupe"
      @click="ajouterLot"
    >
      {{ t('planning.nouveau.ajouter') }}
    </button>
  </div>
</template>

<style scoped>
.aide { margin: 0 0 0.9rem; padding: 0.6rem 0.9rem; border-radius: var(--rayon); background: var(--surface-douce); color: var(--texte); font-size: 0.9rem; }
.aide.mode-lien { display: flex; flex-wrap: wrap; align-items: center; gap: 0.7rem; background: color-mix(in srgb, var(--statut-nuance) 12%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-nuance) 45%, var(--surface)); }
.aide.mode-lien span { flex: 1 1 24rem; }
.legende { display: flex; flex-wrap: wrap; gap: 0.4rem 1.3rem; list-style: none; margin: 0 0 1rem; padding: 0 0 0.9rem; border-bottom: 1px solid var(--bordure); font-size: 0.85rem; color: var(--texte-secondaire); }
.legende li { display: inline-flex; align-items: center; gap: 0.4rem; }
.echantillon { display: inline-block; width: 0.9rem; height: 0.7rem; border-radius: 3px; border: 1.5px solid var(--couleur-accent); background: color-mix(in srgb, var(--couleur-accent) 16%, var(--surface)); }
.echantillon.externe { border-style: dashed; border-color: var(--bordure-controle); background: var(--surface-douce); }
.echantillon.externe.estimee { background: repeating-linear-gradient(135deg, var(--surface-douce) 0 3px, var(--surface) 3px 6px); }
.trait { display: inline-block; width: 1.3rem; border-top: 2px solid var(--texte-secondaire); }
.trait.tenue { border-top: 2px dashed var(--statut-conforme); }
.trait.rouge { border-top-color: var(--statut-ecart); }
.legende-champ { display: block; margin-bottom: 0.3rem; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.nouveau-lot { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0.8rem; margin-bottom: 1rem; padding: 0.9rem 1rem; border: 1px dashed var(--couleur-accent); border-radius: var(--rayon); background: color-mix(in srgb, var(--couleur-accent) 6%, var(--surface)); }
.nouveau-lot input { font: inherit; padding: 0.4rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); min-width: 16rem; }
.nouveau-lot input.court { min-width: 0; width: 4rem; }
</style>
