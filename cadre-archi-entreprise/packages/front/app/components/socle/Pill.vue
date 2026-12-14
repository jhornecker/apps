<script setup lang="ts">
import { computed } from 'vue'
import type { TypeObjet } from '~/composables/useI18nStatut'
import { useI18nStatut } from '~/composables/useI18nStatut'
import { couleurStatut, type CouleurPastille } from '~/utils/statuts'

/** Pastille de statut : la couleur vient du code neutre, le libellé de vue-i18n. Mêmes couleurs dans tous les thèmes. */
const props = defineProps<{
  type?: TypeObjet
  code?: string
  /** Libellé déjà traduit (pastille libre : « Classement : cible »). Prioritaire sur `code`. */
  libelle?: string
  couleur?: CouleurPastille
}>()

const { libelleStatut } = useI18nStatut()
const couleurRetenue = computed<CouleurPastille>(() => props.couleur ?? (props.type && props.code ? couleurStatut(props.type, props.code) : 'brouillon'))
const texte = computed(() => props.libelle ?? (props.type && props.code ? libelleStatut(props.type, props.code) : (props.code ?? '')))
</script>

<template>
  <span
    class="pill"
    :class="`pill--${couleurRetenue}`"
  >{{ texte }}</span>
</template>

<style scoped>
.pill {
  --pill-couleur: var(--statut-brouillon);
  display: inline-block;
  padding: 0.1rem 0.6rem;
  border-radius: 999px;
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 1.5;
  white-space: nowrap;
  color: color-mix(in srgb, var(--pill-couleur) 50%, var(--texte));
  background: color-mix(in srgb, var(--pill-couleur) 16%, var(--surface));
}
.pill--conforme { --pill-couleur: var(--statut-conforme); }
.pill--attente { --pill-couleur: var(--statut-attente); }
.pill--ecart { --pill-couleur: var(--statut-ecart); }
.pill--nuance { --pill-couleur: var(--statut-nuance); }
.pill--brouillon { --pill-couleur: var(--statut-brouillon); }
.pill--niveau-1, .pill--niveau-2, .pill--niveau-3 { color: var(--texte); background: color-mix(in srgb, var(--pill-couleur) 28%, var(--surface)); }
.pill--niveau-1 { --pill-couleur: var(--niveau-1); }
.pill--niveau-2 { --pill-couleur: var(--niveau-2); }
.pill--niveau-3 { --pill-couleur: var(--niveau-3); }
.pill--accent { --pill-couleur: var(--couleur-accent); }
</style>
