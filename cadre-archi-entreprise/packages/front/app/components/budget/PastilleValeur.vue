<script setup lang="ts">
import { computed, ref } from 'vue'
import PastilleEditable from '~/components/socle/PastilleEditable.vue'
import type { CouleurStatut } from '~/utils/statuts'

/**
 * Valeur énumérée du budget (nature, source, statut, trimestre…) : une pastille, modifiable d'un clic quand `modifiable` (la liste des
 * valeurs s'ouvre), simple pastille sinon. Une couche mince sur `PastilleEditable` : elle ferme le menu après le choix et annonce
 * `choisi` ; l'appelant écrit. `libelles` traduit chaque code neutre à l'affichage.
 */
const props = defineProps<{
  valeur: string | null
  options: readonly string[]
  libelles: (code: string) => string
  /** Libellé affiché quand `valeur` est nulle (« non défini »). */
  vide: string
  etiquette: string
  menu: string
  modifiable: boolean
  couleurs?: Readonly<Record<string, CouleurStatut>>
  /** Autorise le choix « vide » (efface la valeur) : proposé en tête du menu. */
  effacable?: boolean
  /** Titre de groupe d'une option (l'année d'un trimestre) : le menu sépare les groupes. */
  groupe?: (code: string) => string
}>()
const emit = defineEmits<{ choisi: [valeur: string | null] }>()
const pastille = ref<InstanceType<typeof PastilleEditable> | null>(null)
const VIDE = '__vide'
const options = computed(() => [
  ...(props.effacable === true ? [{ valeur: VIDE, libelle: props.vide, couleur: 'brouillon' as const }] : []),
  ...props.options.map((o) => ({ valeur: o, libelle: props.libelles(o), couleur: props.couleurs?.[o] ?? ('brouillon' as const), ...(props.groupe === undefined ? {} : { groupe: props.groupe(o) }) })),
])
const choisir = (v: string): void => {
  pastille.value?.fermer()
  emit('choisi', v === VIDE ? null : v)
}
</script>

<template>
  <PastilleEditable
    ref="pastille"
    :libelle="valeur === null ? vide : libelles(valeur)"
    :couleur="valeur === null ? 'brouillon' : (couleurs?.[valeur] ?? 'brouillon')"
    :options="modifiable ? options : []"
    :etiquette="etiquette"
    :menu="menu"
    @choisi="choisir"
  />
</template>
