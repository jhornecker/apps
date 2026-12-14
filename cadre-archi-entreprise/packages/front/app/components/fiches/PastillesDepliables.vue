<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * Pastilles dépliables « Ce que touche … » (UX-E20, composant commun aux fiches initiative et application) : une pastille par liste, un clic
 * déplie la liste sous les pastilles, sans quitter la fiche ; une seule liste dépliée à la fois. Une pastille en pointillé renvoie vers
 * l'onglet où le détail existe déjà. Composant d'affichage : le contenu des listes (colonnes, lignes, actions) vient du parent par le slot `liste`.
 */
export type PastilleDepliable = { cle: string; libelle: string; /** Liste vide et rien à y ajouter : pastille grisée, elle ne s'ouvre pas. */ vide?: boolean; /** Renvoi vers un onglet de la fiche au lieu d'une liste dépliable. */ renvoi?: { onglet: string; vers: string } }
defineProps<{ titre: string; pastilles: readonly PastilleDepliable[] }>()
const emit = defineEmits<{ ouvrir: [onglet: string]; deplie: [cle: string | undefined] }>()
const { t } = useI18n()
const ouverte = ref<string | undefined>(undefined)
const basculer = (cle: string): void => {
  ouverte.value = ouverte.value === cle ? undefined : cle
  emit('deplie', ouverte.value)
}
defineExpose({ replier: (): void => { ouverte.value = undefined } })
</script>

<template>
  <section
    class="touche"
    :aria-label="titre"
    data-testid="ce-que-touche"
  >
    <h2>{{ titre }}</h2>
    <ul class="pastilles">
      <li
        v-for="p in pastilles"
        :key="p.cle"
      >
        <button
          v-if="p.renvoi === undefined"
          type="button"
          class="pastille"
          :class="{ active: ouverte === p.cle, vide: p.vide === true }"
          :disabled="p.vide === true"
          :aria-expanded="ouverte === p.cle"
          :aria-controls="`touche-${p.cle}`"
          :data-testid="`pastille-${p.cle}`"
          @click="basculer(p.cle)"
        >
          {{ p.libelle }}
          <span
            class="chevron"
            aria-hidden="true"
          >{{ ouverte === p.cle ? '⌄' : '›' }}</span>
        </button>
        <button
          v-else
          type="button"
          class="pastille renvoi"
          :data-testid="`pastille-${p.cle}`"
          :title="t('fiche.touche.renvoi_titre', { onglet: p.renvoi.vers })"
          @click="emit('ouvrir', p.renvoi.onglet)"
        >
          {{ t('fiche.touche.renvoi', { libelle: p.libelle, onglet: p.renvoi.vers }) }}
        </button>
      </li>
    </ul>
    <div
      v-if="ouverte !== undefined"
      :id="`touche-${ouverte}`"
      class="liste"
      role="region"
      :aria-label="pastilles.find((p) => p.cle === ouverte)?.libelle"
    >
      <slot
        name="liste"
        :cle="ouverte"
      />
    </div>
  </section>
</template>

<style scoped>
.touche { display: grid; gap: 0.75rem; padding: 1rem 1.25rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
h2 { margin: 0; font-size: 1.0625rem; }
.pastilles { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.5rem; }
.pastille { font: inherit; padding: 0.3rem 0.85rem; border: 1px solid var(--bordure); border-radius: 999px; background: var(--surface); color: var(--texte); cursor: pointer; }
.pastille:hover { border-color: var(--couleur-accent); color: var(--couleur-accent); }
.pastille.active { background: var(--couleur-accent); border-color: var(--couleur-accent); color: var(--couleur-sur-accent); }
.pastille.vide, .pastille.vide:hover { color: var(--texte-secondaire); border-color: var(--bordure); background: var(--surface-douce); cursor: default; opacity: 0.7; }
.pastille.renvoi { border-style: dashed; color: var(--texte-secondaire); }
.chevron { margin-left: 0.2rem; }
.liste { padding: 0.75rem 1rem; border: 1px solid color-mix(in srgb, var(--couleur-accent) 35%, var(--bordure)); border-radius: var(--rayon); background: color-mix(in srgb, var(--couleur-accent) 4%, var(--surface)); }
</style>
