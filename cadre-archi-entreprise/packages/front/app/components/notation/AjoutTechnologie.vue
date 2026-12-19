<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiNotation } from '~/api/notation'
import Dialogue from '~/components/socle/Dialogue.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { REFERENCES_DELAI_MS } from '~/composables/useReferences'
import type { TechnologieRechercheeApi } from '~/api/notation.types'
import { useApiObjets } from '~/api/objets'

/**
 * Ajout ou changement de version d'une technologie utilisée (maquette 06, audit L4 i et m9). La recherche accepte un nom suivi d'une version
 * (« redis 6 ») : le serveur rapproche et rend, pour chaque technologie trouvée, toutes ses versions connues ; le front affiche des cases à cocher
 * (celles que le serveur pré-coche, ou les versions déjà liées). Une technologie déjà liée reste sélectionnable : l'enregistrement modifie les versions
 * du lien (`modifier`), sinon il l'ajoute. Le serveur revalide (`version_inconnue`, 1 à 20 versions).
 */
const props = defineProps<{ application: string; deja: readonly string[] }>()
const emit = defineEmits<{ ferme: []; ajoute: [] }>()
const { t } = useI18n()
const apiNotation = useApiNotation()
const api = useApiObjets()
const { envoi, erreur, executer } = useEnvoi()
const dialogue = ref<InstanceType<typeof Dialogue> | null>(null)
const saisie = ref('')
const trouvees = ref<readonly TechnologieRechercheeApi[]>([])
const choisie = ref<string | null>(null)
/** Versions cochées par technologie : choisir une autre technologie garde les cases déjà cochées jusqu'à « Ajouter » (rejeu 19/12, B2). */
const selections = ref<Record<string, string[]>>({})
const connues = new Map<string, TechnologieRechercheeApi>()
const versions = computed<string[]>({
  get: () => (choisie.value === null ? [] : selections.value[choisie.value] ?? []),
  set: (v) => { if (choisie.value !== null) selections.value = { ...selections.value, [choisie.value]: v } },
})
const aEnregistrer = computed(() => Object.entries(selections.value).filter(([, v]) => v.length > 0))
const autresCochees = computed(() => aEnregistrer.value.filter(([k]) => k !== choisie.value).map(([k]) => connues.get(k)?.titre ?? k))
const charge = ref(false)
let minuteur: ReturnType<typeof setTimeout> | undefined
let courante = 0

const chercher = async (): Promise<void> => {
  const numero = ++courante
  try {
    const r = await apiNotation.rechercherTechnologies({ id: props.application, q: saisie.value.trim() })
    if (numero !== courante) return
    trouvees.value = r
    for (const x of r) connues.set(x.technologie, x)
    const unique = r.length === 1 ? r[0] : undefined
    // Un seul résultat : il est retenu d'office, avec les versions que le serveur pré-coche.
    if (unique !== undefined) retenir(unique)
    else if (choisie.value !== null && !r.some((x) => x.technologie === choisie.value)) choisie.value = null
  } finally {
    if (numero === courante) charge.value = true
  }
}
const saisir = (): void => {
  clearTimeout(minuteur)
  minuteur = setTimeout(() => void chercher(), REFERENCES_DELAI_MS)
}
const retenir = (tec: TechnologieRechercheeApi): void => {
  choisie.value = tec.technologie
  if (selections.value[tec.technologie] === undefined) selections.value = { ...selections.value, [tec.technologie]: tec.versions.filter((v) => v.coche).map((v) => v.cycle) }
}
const courante_ = (): TechnologieRechercheeApi | undefined => trouvees.value.find((x) => x.technologie === choisie.value)
onMounted(() => void chercher())
onBeforeUnmount(() => clearTimeout(minuteur))

const valider = async (): Promise<void> => {
  if (aEnregistrer.value.length === 0) return
  const ok = await executer(async () => {
    for (const [cle, vers] of aEnregistrer.value) {
      const action = connues.get(cle)?.dejaLiee === true ? 'modifier' : 'ajouter'
      await api.gererLien({ id: props.application, action, lien: { type: 'utilise', cible: cle, versions: vers } })
    }
  })
  if (ok) emit('ajoute')
}
</script>

<template>
  <Dialogue
    ref="dialogue"
    :titre="t('notation.technologies.dialogue')"
    variante="simple"
    largeur="large"
    espace-titre="serre"
    @ferme="emit('ferme')"
  >
    <p class="aide">
      {{ t('notation.technologies.aide') }}
    </p>
    <label
      for="recherche-technologie"
      class="visuel-cache"
    >{{ t('notation.technologies.champ') }}</label>
    <input
      id="recherche-technologie"
      v-model="saisie"
      type="search"
      maxlength="100"
      autocomplete="off"
      :placeholder="t('notation.technologies.champ')"
      @input="saisir"
    >
    <p
      v-if="charge && trouvees.length === 0"
      class="aide"
    >
      {{ t('socle.recherche.aucun') }}
    </p>
    <ul
      v-if="trouvees.length > 0"
      class="resultats"
    >
      <li
        v-for="tec in trouvees"
        :key="tec.technologie"
        :class="{ retenue: choisie === tec.technologie }"
      >
        <div class="tete">
          <IdLink
            :id="tec.technologie"
            :titre="tec.titre"
          />
          <span
            v-if="tec.dejaLiee"
            class="pris"
          >{{ t('notation.technologies.deja_liee') }}</span>
          <button
            v-if="choisie !== tec.technologie"
            type="button"
            class="ajouter"
            :aria-label="`${t('notation.technologies.choisir')} ${tec.titre}`"
            @click="retenir(tec)"
          >
            {{ t('notation.technologies.choisir') }}
          </button>
        </div>
        <p
          v-if="tec.versionInconnue"
          class="inconnue"
          role="status"
        >
          {{ t('notation.technologies.version_inconnue') }}
        </p>
        <fieldset
          v-if="choisie === tec.technologie"
          class="versions"
        >
          <legend>{{ t('notation.technologies.versions_de', { titre: tec.titre }) }}</legend>
          <label
            v-for="v in tec.versions"
            :key="v.cycle"
            :class="{ correspond: v.correspond }"
          >
            <input
              v-model="versions"
              type="checkbox"
              :value="v.cycle"
            >
            {{ v.cycle }}
          </label>
          <span
            v-if="tec.versions.length === 0"
            class="discret"
          >{{ t('notation.technologies.sans_version') }}</span>
        </fieldset>
      </li>
    </ul>
    <p
      v-if="autresCochees.length > 0"
      class="aide"
      role="status"
    >
      {{ t('notation.technologies.autres_cochees', { liste: autresCochees.join(', ') }) }}
    </p>
    <MessageErreur :message="erreur" />
    <template #pied>
      <button
        type="button"
        class="valider"
        :disabled="envoi || aEnregistrer.length === 0"
        @click="valider"
      >
        {{ courante_()?.dejaLiee === true ? t('notation.technologies.enregistrer') : t('notation.technologies.valider') }}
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
.resultats li { padding: 0.5rem 0.25rem; border-bottom: 1px solid var(--bordure); }
.resultats li.retenue { background: var(--surface-douce); }
.tete { display: flex; align-items: center; flex-wrap: wrap; gap: 0.6rem; }
.tete > :first-child { flex: 1; min-width: 0; }
.pris { color: var(--texte-secondaire); font-size: 0.875rem; }
.inconnue { margin: 0.35rem 0 0; color: var(--texte-secondaire); font-size: 0.85rem; font-style: italic; }
.versions { display: flex; flex-wrap: wrap; gap: 0.4rem 1rem; margin: 0.5rem 0 0; padding: 0.5rem 0.75rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
.versions legend { font-weight: 600; padding: 0 0.25rem; }
.versions label { display: inline-flex; align-items: center; gap: 0.4rem; }
.versions label.correspond { font-weight: 600; }
.discret { color: var(--texte-secondaire); font-size: 0.85rem; }
button { font: inherit; padding: 0.3rem 0.9rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
button.secondaire { background: var(--surface); color: var(--couleur-accent); }
.valider:disabled { opacity: 0.55; cursor: not-allowed; }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
