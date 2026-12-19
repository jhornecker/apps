<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { useApiParametrage } from '~/api/parametrage'
import { useI18n } from 'vue-i18n'
import NomPersonne from '~/components/socle/NomPersonne.vue'
import { deplacer } from '~/composables/useRecherche'
import { encoderPersonne, idAnnuaireSaisi, PERSONNES_DELAI_MS, type NomsApi, type PersonneTrouvee } from '~/utils/personnes'

/**
 * Désigner une personne (porteur, responsable) : un champ de texte avec des suggestions de l'annuaire (LLD annuaire-partout § 4). Choisir une
 * suggestion retient la personne de l'annuaire ; sans choix, le texte tapé est gardé tel quel (texte libre). La valeur du modèle est une
 * chaîne de formulaire (`encoderPersonne` : le texte, ou la référence d'annuaire) ; `decoderPersonne` en tire la valeur à envoyer.
 * Recherche temporisée (250 ms), la dernière réponse gagne. Combobox ARIA : flèches, Entrée choisit la suggestion active (sinon
 * l'Entrée appartient au formulaire), Échap ferme la liste sans fermer le dialogue qui porte le champ.
 */
const MIN = 2
/** Identifiant d'annuaire brut (UUID) resté en texte : jamais une saisie au clavier, donc sans risque de faire disparaître le champ en cours de frappe. */
const IDENTIFIANT_BRUT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const props = defineProps<{
  modelValue: string
  /** `id` de l'`input` (ou du bouton qui retire la personne choisie), pour que le `<label for>` du formulaire le désigne. */
  id: string
  /** Noms déjà servis par l'API (fiche, liste) : la personne choisie en base s'affiche par son nom. */
  noms?: NomsApi | undefined
  invalide?: boolean
  decrit?: string | undefined
}>()
const emit = defineEmits<{ 'update:modelValue': [valeur: string]; retenue: [personne: PersonneTrouvee] }>()
const { t } = useI18n()
const api = useApiParametrage()

const base = useId()
const liste = `${base}-liste`
const option = (i: number): string => `${base}-opt-${String(i)}`
const conteneur = ref<HTMLElement | null>(null)
const champ = ref<HTMLInputElement | null>(null)
const retrait = ref<HTMLButtonElement | null>(null)

// Un texte qui est l'identifiant d'une personne que l'annuaire connaît s'affiche par son nom, comme une personne choisie (M7).
const choisie = computed(() => idAnnuaireSaisi(props.modelValue) ?? (IDENTIFIANT_BRUT.test(props.modelValue.trim()) && props.noms?.[props.modelValue.trim()] !== undefined ? props.modelValue.trim() : null))
const texte = ref(choisie.value === null ? props.modelValue : '')
watch(() => props.modelValue, (v) => {
  if (idAnnuaireSaisi(v) === null && v.trim() !== texte.value.trim()) texte.value = v
})
/** Personnes de l'annuaire retenues pendant cette saisie : leur nom s'affiche sans attendre que la fiche soit relue. */
const retenues = ref<Readonly<Record<string, { nom: string; direction: string | null }>>>({})
const nomsAffiches = computed<NomsApi>(() => ({ ...props.noms, ...retenues.value }))

const suggestions = ref<readonly PersonneTrouvee[]>([])
const etat = ref<'repos' | 'attente' | 'chargement' | 'erreur'>('repos')
const actif = ref(-1)
const ouvert = ref(false)
let minuteur: ReturnType<typeof setTimeout> | undefined
let courante = 0

const chercher = async (saisie: string): Promise<void> => {
  const numero = ++courante
  const q = saisie.trim()
  actif.value = -1
  if (q.length < MIN) {
    suggestions.value = []
    etat.value = 'repos'
    return
  }
  etat.value = 'chargement'
  try {
    const r = await api.rechercherPersonnes({ q })
    if (numero !== courante) return
    suggestions.value = r.annuaireActif ? r.personnes : []
    etat.value = 'repos'
  } catch {
    if (numero !== courante) return
    suggestions.value = []
    etat.value = 'erreur'
  }
}
const saisir = (saisie: string): void => {
  // Une réponse déjà partie pour la saisie précédente est périmée.
  courante++
  actif.value = -1
  suggestions.value = []
  if (minuteur !== undefined) clearTimeout(minuteur)
  if (saisie.trim().length < MIN) {
    etat.value = 'repos'
    return
  }
  etat.value = 'attente'
  minuteur = setTimeout(() => void chercher(saisie), PERSONNES_DELAI_MS)
}
const arreter = (): void => {
  if (minuteur !== undefined) clearTimeout(minuteur)
  courante++
  etat.value = 'repos'
}
onBeforeUnmount(arreter)

const message = computed(() => {
  if (etat.value === 'attente' || etat.value === 'chargement') return t('personne.chargement')
  if (etat.value === 'erreur') return t('personne.erreur')
  if (texte.value.trim().length < MIN) return t('personne.aide')
  return suggestions.value.length === 0 ? t('personne.aucun') : ''
})
const annonce = computed(() => {
  if (!ouvert.value) return ''
  return message.value !== '' ? message.value : t('personne.nb_suggestions', { n: suggestions.value.length }, suggestions.value.length)
})

const surSaisie = (e: Event): void => {
  texte.value = (e.target as HTMLInputElement).value
  emit('update:modelValue', encoderPersonne(texte.value))
  ouvert.value = true
  saisir(texte.value)
}
const choisir = (p: PersonneTrouvee): void => {
  retenues.value = { ...retenues.value, [p.id]: { nom: p.nom, direction: p.direction } }
  texte.value = ''
  ouvert.value = false
  arreter()
  suggestions.value = []
  actif.value = -1
  emit('retenue', p)
  emit('update:modelValue', encoderPersonne({ annuaire: p.id }))
  void nextTick(() => retrait.value?.focus())
}
const retirer = async (): Promise<void> => {
  texte.value = ''
  emit('update:modelValue', '')
  await nextTick()
  champ.value?.focus()
}
const clavier = (e: KeyboardEvent): void => {
  if (e.key === 'Escape') {
    if (ouvert.value) {
      // Ferme la liste seulement : le dialogue qui porte le champ ne doit pas se fermer.
      e.preventDefault()
      e.stopPropagation()
      ouvert.value = false
    }
    return
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    ouvert.value = true
    if (suggestions.value.length > 0) actif.value = deplacer(actif.value, suggestions.value.length, e.key === 'ArrowDown' ? 'bas' : 'haut')
    return
  }
  if (e.key === 'Enter' && ouvert.value) {
    const p = suggestions.value[actif.value]
    // Sans suggestion active, l'Entrée valide le texte libre : elle appartient au formulaire.
    if (p !== undefined) {
      e.preventDefault()
      choisir(p)
    }
  }
}
const sortie = (e: FocusEvent): void => {
  if (conteneur.value?.contains(e.relatedTarget as Node | null)) return
  ouvert.value = false
}
</script>

<template>
  <div
    ref="conteneur"
    class="choix-personne"
    @focusout="sortie"
  >
    <div
      v-if="choisie !== null"
      class="choisie"
    >
      <NomPersonne
        :id="choisie"
        :noms="nomsAffiches"
      />
      <button
        :id="id"
        ref="retrait"
        type="button"
        class="retirer"
        :aria-label="t('personne.retirer')"
        :title="t('personne.annuaire')"
        @click="retirer"
      />
    </div>
    <template v-else>
      <input
        :id="id"
        ref="champ"
        type="text"
        maxlength="200"
        role="combobox"
        autocomplete="off"
        spellcheck="false"
        :value="texte"
        :aria-expanded="ouvert"
        aria-autocomplete="list"
        :aria-controls="liste"
        :aria-activedescendant="ouvert && actif >= 0 ? option(actif) : undefined"
        :aria-invalid="invalide ? 'true' : undefined"
        :aria-describedby="decrit"
        @input="surSaisie"
        @focus="ouvert = true"
        @keydown="clavier"
      >
      <p
        class="visuel-cache"
        role="status"
        aria-live="polite"
      >
        {{ annonce }}
      </p>
      <div
        v-show="ouvert && (suggestions.length > 0 || message !== '')"
        class="panneau"
      >
        <div
          :id="liste"
          class="options"
          role="listbox"
          :aria-label="t('personne.suggestions')"
        >
          <div
            v-for="(s, i) in suggestions"
            :id="option(i)"
            :key="s.id"
            role="option"
            :aria-selected="i === actif"
            class="option"
            :class="{ actif: i === actif }"
            @mousedown.prevent
            @click="choisir(s)"
            @mousemove="actif = i"
          >
            <span class="nom">{{ s.nom }}</span>
            <span
              v-if="s.direction"
              class="direction"
            >{{ s.direction }}</span>
          </div>
        </div>
        <p
          v-if="message"
          class="message"
        >
          {{ message }}
        </p>
      </div>
    </template>
  </div>
</template>

<style scoped>
.choix-personne { display: grid; gap: 0.3rem; min-width: 0; position: relative; }
@media (max-width: 56.25rem) { .choix-personne { grid-template-columns: minmax(0, 1fr); } }
input { font: inherit; padding: 0.45rem 0.65rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
input[aria-invalid='true'] { border-color: var(--statut-ecart); }
input:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 1px; }
.choisie { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; padding: 0.3rem 0.65rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface-douce); }
.retirer { border: 0; background: none; color: var(--texte-secondaire); font: inherit; font-size: 1.2rem; line-height: 1; padding: 0.1rem 0.4rem; cursor: pointer; }
.retirer::before { content: '\00d7'; }
.retirer:hover { color: var(--texte); }
.retirer:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 1px; }
/* Dans le flux (pas en position absolue) : un dialogue natif couperait une liste qui déborde. */
.panneau { position: absolute; top: 100%; inset-inline: 0; z-index: 5; margin-top: 0.15rem; box-shadow: 0 4px 12px color-mix(in srgb, var(--texte) 15%, transparent); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); max-height: 14rem; overflow-y: auto; }
.options { margin: 0; padding: 0; }
.option { display: flex; align-items: baseline; gap: 0.6rem; padding: 0.45rem 0.65rem; cursor: pointer; }
.option.actif { background: var(--surface-douce); }
.direction { font-size: 0.8125rem; color: var(--texte-secondaire); }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); margin: 0; }
.message { margin: 0; padding: 0.5rem 0.65rem; color: var(--texte-secondaire); font-size: 0.875rem; }
</style>
