<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { definirPersonneMaquette, personneMaquette, personnesMaquette, reinitialiser } from '#porte'

/** Bandeau du mode maquette (construction `build:maquette` seulement) : rappelle que les données sont fictives et permet de tout remettre à zéro. */
const { t } = useI18n()
const message = ref('')
const personne = ref(personneMaquette?.() ?? '')
/** Change la personne fictive (avec son rôle) puis recharge la page : chaque écran relit ses droits et ses données. */
const changerPersonne = (): void => {
  definirPersonneMaquette?.(personne.value)
  globalThis.location.reload()
}
const remettre = (): void => {
  reinitialiser?.()
  // Le serveur repasse en architecte : la liste reflète la personne réelle.
  personne.value = personneMaquette?.() ?? ''
  message.value = t('maquette.bandeau.reinitialise')
  // Les pages relisent leurs données au montage : on recharge la page courante.
  setTimeout(() => globalThis.location.reload(), 300)
}
</script>

<template>
  <section
    class="bandeau-maquette"
    :aria-label="t('maquette.bandeau.texte')"
  >
    <span>{{ t('maquette.bandeau.texte') }}</span>
    <label
      v-if="personnesMaquette"
      class="role"
    >
      {{ t('maquette.bandeau.role') }}
      <select
        v-model="personne"
        @change="changerPersonne"
      >
        <option
          v-for="p in personnesMaquette"
          :key="p.id"
          :value="p.id"
        >{{ t(`maquette.bandeau.personnes.${p.id.replace('.', '_')}`) }}</option>
      </select>
    </label>
    <button
      type="button"
      class="bouton"
      @click="remettre"
    >
      {{ t('maquette.bandeau.reinitialiser') }}
    </button>
    <span
      v-if="message"
      role="status"
    >{{ message }}</span>
  </section>
</template>

<style scoped>
.bandeau-maquette { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; padding: 0.4rem 1rem; color: var(--texte); background: color-mix(in srgb, var(--statut-ecart) 18%, var(--surface)); border-bottom: 1px solid var(--bordure); font-size: 0.9rem; }
.bandeau-maquette .role { flex: 0 1 auto; min-width: 0; max-width: 100%; display: inline-flex; align-items: center; gap: 0.4rem; }
.bandeau-maquette select { min-width: 0; max-width: 100%; font: inherit; padding: 0.15rem 0.4rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-forte); border-radius: var(--rayon); }
.bandeau-maquette button { font: inherit; padding: 0.2rem 0.7rem; color: var(--couleur-accent); background: var(--surface); border: 1px solid var(--couleur-accent); border-radius: var(--rayon); cursor: pointer; }
</style>
