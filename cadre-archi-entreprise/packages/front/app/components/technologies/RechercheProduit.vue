<script setup lang="ts">
import { useApiTechnologies } from '~/api/technologies'
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEnvoi } from '~/composables/useEnvoi'
import { MAX_RECHERCHE_PRODUIT, requeteProduits, type ChoixProduit, type RechercheProduitsApi } from '~/utils/technologies'

/**
 * Choix du produit endoflife.date (UX-E10-F15, maquette a et c) : proposition d'après le nom, recherche dans la liste officielle,
 * « Vouliez-vous dire », case « Pas suivi » ; liste indisponible ou synchronisation désactivée : saisie libre, non vérifiée.
 * Le serveur rend tout (proposition, résultats, `connu`). Une réponse n'est retenue que si sa recherche égale encore la saisie.
 * `choisi` annonce le choix courant (`null` tant qu'il n'y en a pas).
 */
const props = defineProps<{ nom: string }>()
const emit = defineEmits<{ choisi: [choix: ChoixProduit | null] }>()
const { t } = useI18n()
const api = useApiTechnologies()
const { erreur, dire } = useEnvoi()
const saisie = ref('')
const manuel = ref(false)
const reponse = shallowRef<{ nom: string; q: string; donnees: RechercheProduitsApi } | null>(null)
const nomCherche = computed(() => props.nom.trim().slice(0, MAX_RECHERCHE_PRODUIT))
const qCherche = computed(() => saisie.value.trim().slice(0, MAX_RECHERCHE_PRODUIT))
/** La réponse n'est lue que si elle répond à la saisie et au nom d'aujourd'hui. */
const lue = computed(() => (reponse.value?.nom === nomCherche.value && reponse.value.q === qCherche.value ? reponse.value.donnees : null))
const libre = computed(() => lue.value?.liste.etat === 'libre')
const choix = computed<ChoixProduit | null>(() => {
  if (manuel.value) return { produit: null, manuel: true }
  const retenu = lue.value?.retenu ?? null
  return retenu === null ? null : { produit: retenu, manuel: false }
})

const chercher = async (): Promise<void> => {
  const nom = nomCherche.value
  const q = qCherche.value
  try {
    const donnees = await api.rechercherProduits({ requete: requeteProduits(nom, q) })
    if (nom !== nomCherche.value || q !== qCherche.value) return
    reponse.value = { nom, q, donnees }
    erreur.value = ''
  } catch (e) {
    if (nom !== nomCherche.value || q !== qCherche.value) return
    reponse.value = null
    dire(e, { generique: 'technologie.ecran.produits.erreur' })
  }
}
/** Anti-rebond : la première recherche part tout de suite, les suivantes 250 ms après la dernière frappe. */
const DELAI_MS = 250
let attente: ReturnType<typeof setTimeout> | undefined
let premiere = true
watch([nomCherche, qCherche], () => {
  clearTimeout(attente)
  if (premiere) {
    premiere = false
    void chercher()
    return
  }
  attente = setTimeout(() => void chercher(), DELAI_MS)
}, { immediate: true })
onBeforeUnmount(() => clearTimeout(attente))
watch(choix, (c) => emit('choisi', c), { immediate: true })
// « Pas suivi » et un produit s'excluent : cocher la case vide le champ produit (la saisie revient si on la décoche).
let saisieMemorisee = ''
watch(manuel, (m) => {
  if (m) { saisieMemorisee = saisie.value; saisie.value = '' } else if (saisie.value === '') saisie.value = saisieMemorisee
})
</script>

<template>
  <div class="recherche">
    <p
      v-if="lue && libre"
      class="bandeau"
    >
      {{ t(`technologie.ecran.produits.libre.${lue.liste.raison ?? 'indisponible'}`) }}
    </p>
    <p
      v-else-if="lue?.liste.ancienne"
      class="bandeau"
    >
      {{ t('technologie.ecran.produits.ancienne') }}
    </p>
    <div
      v-if="lue?.proposition"
      class="proposition"
    >
      <i18n-t
        keypath="technologie.ecran.produits.propose"
        tag="span"
      >
        <template #produit>
          <span class="mono">{{ lue.proposition.produit }}</span>
        </template>
      </i18n-t>
      <Pill
        :couleur="lue.proposition.verifie ? 'conforme' : 'brouillon'"
        :libelle="t(lue.proposition.verifie ? 'technologie.ecran.produits.verifie' : 'technologie.ecran.produits.non_verifie')"
      />
      <button
        type="button"
        class="bouton petit"
        :disabled="manuel"
        @click="saisie = lue.proposition.produit"
      >
        {{ t('technologie.ecran.produits.retenir') }}
      </button>
    </div>
    <label>{{ t('technologie.ecran.produits.champ') }}
      <input
        v-model="saisie"
        :maxlength="MAX_RECHERCHE_PRODUIT"
        :disabled="manuel"
        :aria-describedby="lue && lue.resultats.length > 0 ? 'resultats-produits' : undefined"
        autocomplete="off"
      >
    </label>
    <ul
      v-if="lue && !manuel && lue.resultats.length > 0"
      id="resultats-produits"
      class="resultats"
      :aria-label="t('technologie.ecran.produits.resultats')"
    >
      <li
        v-for="p in lue.resultats"
        :key="p"
        :class="{ choisi: p === qCherche }"
      >
        <button
          type="button"
          class="lien mono"
          :aria-pressed="p === qCherche"
          @click="saisie = p"
        >
          {{ p }}
        </button>
      </li>
    </ul>
    <p
      v-if="erreur"
      class="ko"
      role="alert"
    >
      {{ erreur }}
    </p>
    <div
      v-if="lue && !manuel && qCherche !== ''"
      role="status"
    >
      <p :class="lue.connu ? 'ok' : 'ko'">
        <span aria-hidden="true">{{ t(lue.connu ? 'technologie.ecran.symbole.coche' : 'technologie.ecran.symbole.croix') }}</span>
        <i18n-t
          :keypath="`technologie.ecran.produits.${lue.connu ? (libre ? 'connu_libre' : 'connu') : (libre ? 'invalide' : 'inconnu')}`"
          tag="span"
        >
          <template #produit>
            <span class="mono">{{ qCherche }}</span>
          </template>
        </i18n-t>
      </p>
      <i18n-t
        v-if="lue.vouliezVousDire.length > 0"
        keypath="technologie.ecran.produits.vouliez"
        tag="p"
        class="vouliez"
      >
        <template #produits>
          <template
            v-for="(p, i) in lue.vouliezVousDire"
            :key="p"
          >
            <template v-if="i > 0">
              {{ t('technologie.ecran.produits.ou') }}
            </template>
            <button
              type="button"
              class="lien mono"
              @click="saisie = p"
            >
              {{ p }}
            </button>
          </template>
        </template>
      </i18n-t>
    </div>
    <label class="choix">
      <input
        v-model="manuel"
        type="checkbox"
      >
      {{ t('technologie.ecran.produits.manuel') }}
    </label>
  </div>
</template>

<style scoped>
.recherche { display: grid; gap: 0.6rem; }
@media (max-width: 56.25rem) { .recherche { grid-template-columns: minmax(0, 1fr); } }
p { margin: 0; font-size: 0.85rem; }
label { display: grid; gap: 0.25rem; font-weight: 600; font-size: 0.88rem; }
@media (max-width: 56.25rem) { label { grid-template-columns: minmax(0, 1fr); } }
input:not([type='checkbox']) { font: inherit; font-weight: 400; padding: 0.35rem 0.5rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.choix { display: flex; gap: 0.45rem; align-items: flex-start; font-weight: 400; font-size: 0.86rem; }
.bandeau { padding: 0.55rem 0.8rem; border-radius: var(--rayon-petit); color: var(--texte-secondaire); background: color-mix(in srgb, var(--statut-brouillon) 14%, var(--surface)); }
.proposition { display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: center; padding: 0.5rem 0.7rem; border: 1px dashed var(--couleur-accent); border-radius: var(--rayon-petit); }
.mono { font-family: ui-monospace, Consolas, monospace; font-size: 0.82rem; }
.resultats { list-style: none; margin: 0; padding: 0; max-height: 9rem; overflow: auto; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
.resultats li { padding: 0.2rem 0.6rem; border-top: 1px solid var(--bordure); }
.resultats li:first-child { border-top: 0; }
.resultats li.choisi { background: color-mix(in srgb, var(--couleur-accent) 10%, var(--surface)); }
.lien { padding: 0; font: inherit; color: var(--couleur-accent); background: none; border: 0; cursor: pointer; text-decoration: underline; }
.ok { color: color-mix(in srgb, var(--statut-conforme) 55%, var(--texte)); }
.ko { color: color-mix(in srgb, var(--statut-ecart) 60%, var(--texte)); }
.vouliez { margin-top: 0.3rem; color: color-mix(in srgb, var(--statut-attente) 55%, var(--texte)); }
</style>
