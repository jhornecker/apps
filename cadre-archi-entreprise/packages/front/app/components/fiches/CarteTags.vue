<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import Carte from '~/components/socle/Carte.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useTagsParc } from '~/composables/useTagsParc'
import type { FicheVue } from '~/utils/fiches/types'
import { analyserTag, suggererTags } from '~/utils/tags'

/**
 * Carte « Tags » de la fiche d'une initiative : les tags « famille : valeur » posés, et une saisie avec auto-complétion sur les familles et valeurs déjà
 * utilisées dans le parc. L'écriture est la vraie commande `modifierObjet` (champ `tags`, droits et empreinte contrôlés par le serveur).
 */
/** `integre` : les tags se montrent dans la carte Description (UX-E20), sans carte ni titre propres. */
const props = defineProps<{ fiche: FicheVue; integre?: boolean }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const api = useApiObjets()
const { parc, charger, recharger } = useTagsParc()
const { erreur, executer, envoi: occupe } = useEnvoi({ generique: 'tags.erreur' })

const tags = computed<readonly string[]>(() => {
  const v = props.fiche.brut['tags']
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
})
const modifiable = computed(() => props.fiche.modifiable.includes('tags'))
const saisie = ref('')
/** La saisie d'un tag n'apparaît qu'au clic sur « + tag » : la carte se lit comme du texte tant qu'on ne modifie rien. */
const saisieOuverte = ref(false)
const champ = ref<HTMLInputElement | null>(null)
const ouvrirSaisie = async (): Promise<void> => {
  saisieOuverte.value = true
  await nextTick()
  champ.value?.focus()
}
const actif = ref(0)
const ouvert = ref(false)
const suggestions = computed(() => suggererTags(saisie.value, parc.value, tags.value))
/** Combobox ARIA : la liste est liée au champ, l'option active est annoncée sans quitter le champ. */
const idListe = useId()
const idOption = (i: number): string => `${idListe}-${i}`
const deroulee = computed(() => ouvert.value && suggestions.value.length > 0)
const ecrire = async (nouveaux: readonly string[]): Promise<void> => {
  // Une écriture à la fois : la suivante partirait avec l'empreinte d'avant et serait refusée en conflit.
  if (occupe.value) return
  await executer(async () => {
    await api.modifierObjet({ id: props.fiche.id, champs: { tags: nouveaux }, ...(props.fiche.empreinte === null ? {} : { empreinte: props.fiche.empreinte }) })
    saisie.value = ''
    ouvert.value = false
    emit('change')
    void recharger()
  })
}
const ajouter = (brut: string): Promise<void> => ecrire([...tags.value, analyserTag(brut).brut])
const retirer = (brut: string): Promise<void> => ecrire(tags.value.filter((x) => x !== brut))
const valider = (): void => {
  const s = suggestions.value[actif.value] ?? suggestions.value[0]
  if (s !== undefined) void ajouter(s.brut)
}
const clavier = (e: KeyboardEvent): void => {
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    if (deroulee.value) actif.value = Math.min(actif.value + 1, suggestions.value.length - 1)
    else { ouvert.value = true; actif.value = 0 }
  }
  else if (e.key === 'ArrowUp') { e.preventDefault(); actif.value = Math.max(actif.value - 1, 0) }
  else if (e.key === 'Enter') { e.preventDefault(); if (deroulee.value) valider() }
  else if (e.key === 'Escape' && deroulee.value) { e.preventDefault(); ouvert.value = false }
}
onMounted(() => void charger())
const CROIX = '×'
</script>

<template>
  <component
    :is="integre === true ? 'div' : Carte"
    v-bind="integre === true ? {} : { titre: t('tags.titre') }"
  >
    <p
      v-if="integre !== true"
      class="aide"
    >
      {{ t('tags.aide') }}
    </p>
    <ul
      v-if="tags.length > 0"
      class="tags"
    >
      <li
        v-for="x in tags"
        :key="x"
        class="tag"
      >
        <template v-if="analyserTag(x).famille !== null">
          <span class="famille">{{ analyserTag(x).famille }} :</span>{{ analyserTag(x).valeur }}
        </template>
        <template v-else>
          {{ x }}
        </template>
        <button
          v-if="modifiable"
          type="button"
          class="retirer"
          :aria-label="t('tags.retirer', { tag: x })"
          :disabled="occupe"
          @click="retirer(x)"
        >
          {{ CROIX }}
        </button>
      </li>
    </ul>
    <p
      v-else
      class="aide"
    >
      {{ t('tags.aucun') }}
    </p>
    <button
      v-if="modifiable && !saisieOuverte"
      type="button"
      class="ajouter-tag"
      @click="ouvrirSaisie"
    >
      {{ t('tags.saisie.ajouter') }}
    </button>
    <div
      v-if="modifiable && saisieOuverte"
      class="saisie"
    >
      <input
        ref="champ"
        v-model="saisie"
        type="text"
        role="combobox"
        aria-autocomplete="list"
        :aria-expanded="deroulee"
        :aria-controls="idListe"
        :aria-activedescendant="deroulee && actif >= 0 ? idOption(actif) : undefined"
        :aria-label="t('tags.saisie.etiquette')"
        :placeholder="t('tags.saisie.placeholder')"
        maxlength="80"
        @input="ouvert = true; actif = 0"
        @focus="ouvert = true"
        @blur="ouvert = false; if (saisie === '') saisieOuverte = false"
        @keydown="clavier"
      >
      <div
        v-if="deroulee"
        :id="idListe"
        class="suggestions"
        role="listbox"
        :aria-label="t('tags.saisie.existantes')"
      >
        <div
          v-for="(s, i) in suggestions"
          :id="idOption(i)"
          :key="s.brut"
          role="option"
          :aria-selected="i === actif"
          :class="{ actif: i === actif }"
          @mousedown.prevent="ajouter(s.brut)"
        >
          <template v-if="s.creation">
            <span class="creer">{{ t('tags.saisie.creer', { tag: s.brut }) }}</span>
            <span class="note">{{ s.famille === null ? t('tags.saisie.sans_famille') : t('tags.saisie.entree') }}</span>
          </template>
          <template v-else>
            <span class="tag"><span class="famille">{{ s.famille }} :</span>{{ s.valeur }}</span>
            <span class="note">{{ t('tags.saisie.initiatives', s.nombre) }}</span>
          </template>
        </div>
      </div>
    </div>
    <MessageErreur :message="erreur" />
  </component>
</template>

<style scoped>
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.tags { list-style: none; margin: 0 0 0.75rem; padding: 0; display: flex; flex-wrap: wrap; gap: 0.5rem; }
.tag { display: inline-flex; align-items: center; gap: 0.35rem; padding: 0.15rem 0.7rem; border: 1px solid var(--bordure); border-radius: 999px; background: var(--surface-douce); font-size: 0.9rem; }
.famille { color: var(--texte-secondaire); font-weight: 600; }
.retirer { border: 0; background: none; color: var(--texte-secondaire); cursor: pointer; font-size: 1.05rem; padding: 0; line-height: 1; }
.ajouter-tag { font: inherit; font-size: 0.875rem; padding: 0.15rem 0.7rem; border: 1px dashed var(--bordure-controle); border-radius: 999px; background: none; color: var(--couleur-accent); cursor: pointer; }
.saisie { position: relative; max-width: 28rem; }
input { width: 100%; font: inherit; padding: 0.45rem 0.7rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
input:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 1px; }
.suggestions { position: absolute; z-index: 10; left: 0; right: 0; top: calc(100% + 0.25rem); list-style: none; margin: 0; padding: 0.3rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); box-shadow: var(--ombre); display: grid; gap: 0.1rem; }
@media (max-width: 56.25rem) { .suggestions { grid-template-columns: minmax(0, 1fr); } }
.suggestions [role="option"] { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; padding: 0.35rem 0.5rem; border-radius: var(--rayon-petit); cursor: pointer; }
.suggestions [role="option"].actif { background: var(--surface-douce); }
.creer { color: var(--couleur-accent); font-weight: 600; }
.note { color: var(--texte-secondaire); font-size: 0.8rem; }
</style>
