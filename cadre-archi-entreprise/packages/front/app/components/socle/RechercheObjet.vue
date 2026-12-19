<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import Dialogue from '~/components/socle/Dialogue.vue'
import { useReferences } from '~/composables/useReferences'
import type { TypeObjet } from '~/composables/useI18nStatut'
import type { Reference } from '~/utils/references'

/**
 * Écran de recherche ouvert par tout « + » : un champ et, dessous, les résultats toujours visibles (« ID · libellé · statut »).
 * Un seul composant pour toutes les listes ; ce qui change (types, statuts, filtre `pour`, titre) vient de la configuration.
 * `multiple` : on ajoute autant d'objets qu'on veut sans refermer ; sinon le choix referme l'écran.
 * `choixEnPlace` : le choix ne referme pas l'écran et marque l'objet « retenu » ; l'appelant complète dans le même écran (slot par défaut,
 * attributs du lien) et valide par son bouton (slot `actions`, au pied). Ajout additif : sans lui, rendu inchangé.
 */
const props = defineProps<{
  titre: string
  aide?: string | undefined
  types: readonly TypeObjet[]
  statuts?: readonly string[] | undefined
  pour?: 'ordre_du_jour' | undefined
  /** Capacités : niveaux proposés. */
  niveaux?: readonly string[] | undefined
  dejaPris: readonly string[]
  multiple?: boolean
  /** Créations proposées sous les résultats (« Créer : Nouvelle non-conformité ») : on crée l'objet puis on l'ajoute. */
  creations?: readonly { libelle: string }[]
  choixEnPlace?: boolean
  /** Écarte des suggestions (filtre côté écran, quand le serveur ne sait pas encore filtrer). */
  filtre?: ((r: Reference) => boolean) | undefined
}>()
const emit = defineEmits<{ choisi: [objet: Reference]; creer: [index: number]; ferme: [] }>()
const { t } = useI18n()
const dialogue = ref<InstanceType<typeof Dialogue> | null>(null)
const champ = ref<HTMLInputElement | null>(null)
const saisie = ref('')
const ajoutes = ref<readonly string[]>([])
const retenu = ref('')
const { suggestions, etat, saisir, chercher, arreter } = useReferences(useApiObjets().listerReferences, () => ({ types: props.types, statuts: props.statuts, pour: props.pour, niveaux: props.niveaux, limite: props.filtre === undefined ? undefined : 20 }))

onMounted(() => {
  void chercher('')
  champ.value?.focus()
})
onBeforeUnmount(arreter)
const visibles = computed(() => (props.filtre === undefined ? suggestions.value : suggestions.value.filter(props.filtre)))
const pris = (id: string): boolean => props.dejaPris.includes(id) || ajoutes.value.includes(id)
const ajouter = (r: Reference): void => {
  if (pris(r.id)) return
  if (props.choixEnPlace === true) {
    retenu.value = r.id
    emit('choisi', r)
    return
  }
  ajoutes.value = [...ajoutes.value, r.id]
  emit('choisi', r)
  if (props.multiple !== true) dialogue.value?.fermer()
}
</script>

<template>
  <Dialogue
    ref="dialogue"
    :titre="titre"
    variante="simple"
    largeur="large"
    espace-titre="serre"
    @ferme="emit('ferme')"
  >
    <p
      v-if="aide"
      class="aide"
    >
      {{ aide }}
    </p>
    <label
      for="recherche-objet"
      class="visuel-cache"
    >{{ t('socle.recherche.champ') }}</label>
    <input
      id="recherche-objet"
      ref="champ"
      v-model="saisie"
      type="search"
      maxlength="100"
      autocomplete="off"
      :placeholder="t('socle.recherche.champ')"
      @input="saisir(saisie)"
    >
    <p
      class="visuel-cache"
      role="status"
    >
      {{ t('reference.nb_suggestions', { n: visibles.length }, visibles.length) }}
    </p>
    <ul
      v-if="visibles.length > 0"
      class="resultats"
    >
      <li
        v-for="r in visibles"
        :key="r.id"
      >
        <IdLink
          :id="r.id"
          :titre="r.titre"
        />
        <Pill
          :type="r.type"
          :code="r.statut"
        />
        <span
          v-if="pris(r.id)"
          class="pris"
        >{{ t('socle.recherche.ajoute') }}</span>
        <span
          v-else-if="retenu === r.id"
          class="pris retenu"
        >{{ t('socle.recherche.retenu') }}</span>
        <button
          v-else
          type="button"
          class="ajouter"
          :aria-label="`${t('socle.recherche.ajouter')} ${r.id}`"
          @click="ajouter(r)"
        >
          {{ t('socle.recherche.ajouter') }}
        </button>
      </li>
    </ul>
    <p
      v-else-if="etat === 'repos'"
      class="aide"
    >
      {{ t('socle.recherche.aucun') }}
    </p>
    <slot />
    <template #pied>
      <slot name="actions" />
      <button
        v-for="(c, i) in creations ?? []"
        :key="c.libelle"
        type="button"
        class="secondaire creer"
        @click="emit('creer', i)"
      >
        {{ t('action.lien.creer', { objet: c.libelle }) }}
      </button>
      <button
        type="button"
        class="secondaire"
        @click="dialogue?.fermer()"
      >
        {{ t('socle.recherche.fermer') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); font-size: 0.875rem; }
input[type='search'] { box-sizing: border-box; width: 100%; font: inherit; padding: 0.55rem 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
input[type='search']:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 1px; }
.resultats { list-style: none; margin: 0.75rem 0 0; padding: 0; display: grid; max-height: 50vh; overflow-y: auto; }
@media (max-width: 56.25rem) { .resultats { grid-template-columns: minmax(0, 1fr); } }
.resultats li { display: flex; align-items: center; flex-wrap: wrap; gap: 0.6rem; padding: 0.5rem 0.25rem; border-bottom: 1px solid var(--bordure); }
.resultats li > :first-child { flex: 1; min-width: 0; }
.pris { color: var(--texte-secondaire); font-size: 0.875rem; }
button { font: inherit; padding: 0.3rem 0.9rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
button.secondaire { background: var(--surface); color: var(--couleur-accent); }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
