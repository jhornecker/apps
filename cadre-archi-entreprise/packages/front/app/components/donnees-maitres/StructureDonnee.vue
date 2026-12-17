<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BarreZoom from '~/components/donnees-maitres/BarreZoom.vue'
import type { RefDonneeApi } from '~/api/donnees-maitres.types'
import {
  ajouterReference, ajouterValueObject, CARDINALITES, estVide, modifierValueObject, retirerReference, retirerValueObject, structureDepart, type Cardinalite, type Structure,
} from '~/utils/donnees-maitres-structure'

/**
 * Vue « Structure » de la fiche d'une donnée maître (UX-E38) : l'agrégat (racine) et ses Value objects, avec les références vers d'autres
 * données maîtres, par ID. La structure vient du serveur ; « Enregistrer » émet la structure au parent, qui l'envoie (contrôle de version) et dit
 * `envoi` puis `erreur`. Consultation d'abord, comme le flux : « Modifier la structure » passe en édition (brouillon de départ proposé si vide).
 */
const props = defineProps<{
  titre: string; structure: Structure
  /** Données actives qu'on peut référencer (hors la donnée elle-même). */
  autres: readonly { id: string; titre: string }[]
  /** Références servies (titre et statut résolus par le serveur). */
  refs: readonly RefDonneeApi[]
  peutModifier: boolean; envoi?: boolean; erreur?: string | null; focus?: string | null
}>()
const emit = defineEmits<{ enregistrer: [Structure] }>()
const { t } = useI18n()
const copie = (x: Structure): Structure => JSON.parse(JSON.stringify(x)) as Structure
const servie = computed(() => props.structure)
const brouillon = ref<Structure>(copie(props.structure))
const edition = ref(false)
const enregistre = ref(false)
const selection = ref<string | null>(props.focus ?? null)
const courante = computed(() => (edition.value ? brouillon.value : servie.value))
const choisie = computed(() => courante.value.valueObjects.find((v) => v.cle === selection.value) ?? null)
const modifie = computed(() => JSON.stringify(brouillon.value) !== JSON.stringify(servie.value))
const libresPourReference = computed(() => props.autres.filter((a) => !brouillon.value.references.includes(a.id)))
/** Titre d'une référence : servi, sinon celui d'une donnée proposée, sinon l'ID ; une donnée retirée ou disparue est dite telle. */
const nomRef = (id: string): string => props.refs.find((r) => r.id === id)?.titre ?? props.autres.find((a) => a.id === id)?.titre ?? id
const statutRef = (id: string): 'active' | 'retiree' | 'disparue' => props.refs.find((r) => r.id === id)?.statut ?? (props.autres.some((a) => a.id === id) ? 'active' : props.refs.some((r) => r.id === id) ? 'disparue' : 'active')
const reference = ref('')
/** Zoom et plein écran (même instance : rien n'est perdu en ouvrant en grand). */
const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const
const rang = ref(2)
const plein = ref(false)
const pas = (sens: -1 | 1): void => { rang.value = Math.min(ZOOMS.length - 1, Math.max(0, rang.value + sens)) }
/** Historique d'annulation : une photo du brouillon avant chaque geste. */
const passe = ref<Structure[]>([])
const marquer = (): void => { passe.value = [...passe.value.slice(-29), copie(brouillon.value)] }
const annuler = (): void => { const d = passe.value.at(-1); if (d) { brouillon.value = d; passe.value = passe.value.slice(0, -1); if (!d.valueObjects.some((v) => v.cle === selection.value)) selection.value = null } }
/** Mise en page automatique : Value objects rangés du plus simple (1) au plus fréquent (0 à n), puis par nom ; zoom remis à 100 %. */
const ORDRE: Record<Cardinalite, number> = { un: 0, un_n: 1, zero_n: 2 }
const miseEnPage = (): void => {
  marquer()
  brouillon.value = { ...brouillon.value, valueObjects: [...brouillon.value.valueObjects].sort((a, b) => ORDRE[a.cardinalite] - ORDRE[b.cardinalite] || a.nom.localeCompare(b.nom, 'fr')) }
  rang.value = 2
}
watch(() => props.focus, (f) => { if (f) selection.value = f })

const modifier = (): void => {
  brouillon.value = estVide(servie.value) ? structureDepart(t('donnees_maitres.structure.depart_cle', { nom: props.titre.toLowerCase() }), t('donnees_maitres.structure.depart_statut'), t('donnees_maitres.structure.depart_identite')) : copie(servie.value)
  passe.value = []; edition.value = true; enregistre.value = false
}
const fermer = (): void => { edition.value = false; selection.value = null }
const garder = (): void => { emit('enregistrer', copie(brouillon.value)) }
/** Le parent a fini l'envoi : sans erreur, la structure servie est celle qu'on a envoyée ; avec une erreur, on reste en édition. */
watch(() => props.envoi, (e, avant) => { if (avant === true && e !== true && !props.erreur) { enregistre.value = true; fermer() } })
const choisir = (cle: string): void => { selection.value = selection.value === cle && !edition.value ? null : cle }
const ajouterVo = (): void => {
  marquer()
  const r = ajouterValueObject(brouillon.value, t('donnees_maitres.structure.nouveau_vo'))
  brouillon.value = r.structure
  selection.value = r.cle
}
const renommer = (cle: string, nom: string): void => { marquer(); brouillon.value = modifierValueObject(brouillon.value, cle, { nom }) }
const cardinalite = (cle: string, c: Cardinalite): void => { marquer(); brouillon.value = modifierValueObject(brouillon.value, cle, { cardinalite: c }) }
const supprimer = (cle: string): void => { marquer(); brouillon.value = retirerValueObject(brouillon.value, cle); selection.value = null }
const ajouterAttribut = (cle: string): void => {
  marquer()
  const v = brouillon.value.valueObjects.find((x) => x.cle === cle)
  if (v) brouillon.value = modifierValueObject(brouillon.value, cle, { attributs: [...v.attributs, t('donnees_maitres.structure.nouvel_attribut')] })
}
const renommerAttribut = (cle: string, i: number, nom: string): void => {
  const v = brouillon.value.valueObjects.find((x) => x.cle === cle)
  if (v) brouillon.value = modifierValueObject(brouillon.value, cle, { attributs: v.attributs.map((a, k) => (k === i ? nom : a)) })
}
const retirerAttribut = (cle: string, i: number): void => {
  marquer()
  const v = brouillon.value.valueObjects.find((x) => x.cle === cle)
  if (v) brouillon.value = modifierValueObject(brouillon.value, cle, { attributs: v.attributs.filter((_, k) => k !== i) })
}
const glisser = (e: DragEvent, genre: 'vo' | 'reference'): void => { e.dataTransfer?.setData('text/plain', genre); if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy' }
const survoler = (e: DragEvent): void => { if (edition.value) e.preventDefault() }
const deposer = (e: DragEvent): void => {
  if (!edition.value) return
  const genre = e.dataTransfer?.getData('text/plain')
  if (genre === 'vo') ajouterVo()
  else if (genre === 'reference') poserReference()
}
const poserReference = (): void => {
  marquer()
  const cible = reference.value !== '' ? reference.value : libresPourReference.value[0]?.id
  if (cible !== undefined) brouillon.value = ajouterReference(brouillon.value, cible)
  reference.value = ''
}
</script>

<template>
  <section
    :class="['structure', { plein }]"
    data-testid="vue-structure"
  >
    <div class="barre">
      <p class="aide">
        {{ t('donnees_maitres.structure.aide') }}
      </p>
      <div class="outils">
        <BarreZoom
          :rang="rang"
          :zooms="ZOOMS"
          :plein="plein"
          @pas="pas"
          @plein="plein = !plein"
        />
        <button
          v-if="edition"
          type="button"
          class="bouton petit"
          @click="miseEnPage"
        >
          {{ t('donnees_maitres.structure.mise_en_page') }}
        </button>
        <button
          v-if="edition"
          type="button"
          class="bouton petit"
          :disabled="passe.length === 0"
          @click="annuler"
        >
          {{ t('donnees_maitres.structure.annuler') }}
        </button>
        <button
          v-if="!edition && peutModifier"
          type="button"
          class="bouton petit"
          @click="modifier"
        >
          {{ t('donnees_maitres.structure.modifier') }}
        </button>
        <template v-else-if="edition">
          <button
            type="button"
            class="bouton petit"
            @click="fermer"
          >
            {{ t('donnees_maitres.structure.fermer') }}
          </button>
          <button
            type="button"
            class="bouton petit principal"
            :disabled="!modifie || envoi"
            @click="garder"
          >
            {{ t('donnees_maitres.structure.enregistrer') }}
          </button>
        </template>
      </div>
    </div>
    <p
      v-if="erreur"
      class="note erreur"
      role="alert"
    >
      {{ erreur }}
    </p>
    <p
      v-if="enregistre && !edition"
      class="note"
      role="status"
    >
      {{ t('donnees_maitres.structure.enregistre') }}
    </p>
    <div :class="['corps', { 'avec-palette': edition }]">
      <aside
        v-if="edition"
        class="palette"
      >
        <h4>{{ t('donnees_maitres.structure.ajouter') }}</h4>
        <button
          type="button"
          class="bouton"
          draggable="true"
          @dragstart="glisser($event, 'vo')"
          @click="ajouterVo"
        >
          {{ t('donnees_maitres.structure.ajouter_vo') }}
        </button>
        <label class="champ">
          <span class="visuel-cache">{{ t('donnees_maitres.structure.ajouter_reference') }}</span>
          <select v-model="reference">
            <option value="">
              {{ t('donnees_maitres.structure.reference_autre') }}
            </option>
            <option
              v-for="a in libresPourReference"
              :key="a.id"
              :value="a.id"
            >{{ a.titre }}</option>
          </select>
        </label>
        <button
          type="button"
          class="bouton"
          :disabled="libresPourReference.length === 0"
          :draggable="libresPourReference.length > 0"
          @dragstart="glisser($event, 'reference')"
          @click="poserReference"
        >
          {{ t('donnees_maitres.structure.ajouter_reference') }}
        </button>
        <p class="petit">
          {{ t('donnees_maitres.structure.aide_palette') }}
        </p>
        <h4>{{ t('donnees_maitres.structure.selection') }}</h4>
        <template v-if="choisie">
          <label class="champ">
            <span>{{ t('donnees_maitres.structure.nom') }}</span>
            <input
              type="text"
              :value="choisie.nom"
              @input="renommer(choisie.cle, ($event.target as HTMLInputElement).value)"
            >
          </label>
          <label class="champ">
            <span>{{ t('donnees_maitres.structure.cardinalite') }}</span>
            <select
              :value="choisie.cardinalite"
              @change="cardinalite(choisie.cle, ($event.target as HTMLSelectElement).value as Cardinalite)"
            >
              <option
                v-for="c in CARDINALITES"
                :key="c"
                :value="c"
              >{{ t(`donnees_maitres.structure.cardinalites.${c}`) }}</option>
            </select>
          </label>
          <button
            type="button"
            class="bouton"
            @click="ajouterAttribut(choisie.cle)"
          >
            {{ t('donnees_maitres.structure.ajouter_attribut') }}
          </button>
          <button
            type="button"
            class="bouton danger"
            @click="supprimer(choisie.cle)"
          >
            {{ t('donnees_maitres.structure.supprimer') }}
          </button>
        </template>
        <p
          v-else
          class="petit"
        >
          {{ t('donnees_maitres.structure.aucune_selection') }}
        </p>
      </aside>
      <div
        class="toile"
        @dragover="survoler"
        @drop.prevent="deposer"
      >
        <div
          class="zoomable"
          :style="{ zoom: ZOOMS[rang] }"
        >
          <div class="ligne-racine">
            <div class="racine">
              <header>
                <b>{{ titre }}</b>
                <span class="tag racine-tag">{{ t('donnees_maitres.structure.racine') }}</span>
              </header>
              <ul>
                <li
                  v-for="a in courante.attributs"
                  :key="a"
                >
                  {{ a }}
                </li>
              </ul>
            </div>
            <div class="references">
              <h4>{{ t('donnees_maitres.structure.references') }}</h4>
              <ul v-if="courante.references.length > 0">
                <li
                  v-for="r in courante.references"
                  :key="r"
                >
                  <b :class="{ retiree: statutRef(r) !== 'active' }">{{ nomRef(r) }}</b>
                  <span
                    v-if="statutRef(r) !== 'active'"
                    class="tag"
                  >{{ t(`donnees_maitres.structure.${statutRef(r)}`) }}</span>
                  <button
                    v-if="edition"
                    type="button"
                    class="retirer"
                    :aria-label="t('donnees_maitres.structure.retirer_reference', { nom: nomRef(r) })"
                    @click="marquer(); brouillon = retirerReference(brouillon, r)"
                  >
                    {{ t('donnees_maitres.structure.croix') }}
                  </button>
                </li>
              </ul>
              <p
                v-else
                class="petit"
              >
                {{ t('donnees_maitres.structure.aucune_reference') }}
              </p>
              <p class="petit">
                {{ t('donnees_maitres.structure.reference_aide') }}
              </p>
            </div>
          </div>
          <div
            v-if="courante.valueObjects.length > 0"
            class="arbre"
          >
            <div
              v-for="v in courante.valueObjects"
              :key="v.cle"
              class="branche"
            >
              <i
                class="losange"
                aria-hidden="true"
              />
              <component
                :is="edition ? 'button' : 'div'"
                :type="edition ? 'button' : undefined"
                :class="['vo', { choisi: selection === v.cle }]"
                :aria-pressed="edition ? selection === v.cle : undefined"
                @click="choisir(v.cle)"
              >
                <header>
                  <b>{{ v.nom }}</b>
                  <span class="tag">{{ t('donnees_maitres.structure.value_object') }}</span>
                </header>
                <span class="card">{{ t(`donnees_maitres.structure.cardinalites.${v.cardinalite}`) }}</span>
                <ul>
                  <li
                    v-for="(a, i) in v.attributs"
                    :key="i"
                  >
                    <template v-if="edition && selection === v.cle">
                      <input
                        type="text"
                        class="attribut"
                        :aria-label="t('donnees_maitres.structure.attribut_nom')"
                        :value="a"
                        @click.stop
                        @input="renommerAttribut(v.cle, i, ($event.target as HTMLInputElement).value)"
                      >
                      <span
                        class="retirer"
                        role="button"
                        tabindex="0"
                        :aria-label="t('donnees_maitres.structure.retirer_attribut', { nom: a })"
                        @click.stop="retirerAttribut(v.cle, i)"
                        @keydown.enter.stop="retirerAttribut(v.cle, i)"
                        @keydown.space.stop.prevent="retirerAttribut(v.cle, i)"
                      >{{ t('donnees_maitres.structure.croix') }}</span>
                    </template>
                    <template v-else>
                      {{ a }}
                    </template>
                  </li>
                  <li
                    v-if="v.attributs.length === 0"
                    class="vide"
                  >
                    {{ t('donnees_maitres.structure.sans_attribut') }}
                  </li>
                </ul>
              </component>
            </div>
          </div>
          <p
            v-else
            class="petit"
          >
            {{ t('donnees_maitres.structure.aucun_vo') }}
          </p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.retiree { color: var(--texte-secondaire); text-decoration: line-through; }
.erreur { color: var(--texte-ecart); }
.structure { display: grid; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.barre { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; padding: 0.6rem 0.75rem; border-bottom: 1px solid var(--bordure); }
.aide { margin: 0; flex: 1 1 16rem; min-width: 0; color: var(--texte-secondaire); font-size: 0.875rem; }
.outils { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 0.5rem; margin-inline-start: auto; }
/* Désactivé : surface douce et texte lisible (contraste AA), plus un bleu pâle sous du texte pâle. */
.bouton.principal:disabled { background: var(--surface-douce); color: var(--texte-secondaire); border-color: var(--bordure-controle, var(--bordure)); opacity: 1; }
.note { margin: 0; padding: 0.4rem 0.75rem; font-size: 0.875rem; color: var(--texte-secondaire); }
.corps { display: grid; grid-template-columns: minmax(0, 1fr); }
.corps.avec-palette { grid-template-columns: 14rem minmax(0, 1fr); }
@media (max-width: 56.25rem) { .corps.avec-palette { grid-template-columns: minmax(0, 1fr); } }
.palette { min-width: 0; display: grid; align-content: start; gap: 0.5rem; padding: 0.75rem; border-inline-end: 1px solid var(--bordure); }
.palette h4 { margin: 0.5rem 0 0; font-size: 0.75rem; letter-spacing: 0.06em; text-transform: uppercase; color: var(--texte-secondaire); }
.petit { margin: 0; overflow-wrap: anywhere; font-size: 0.8125rem; color: var(--texte-secondaire); }
.champ { display: grid; gap: 0.2rem; font-size: 0.875rem; }
.champ input, .champ select { width: 100%; min-width: 0; box-sizing: border-box; font: inherit; padding: 0.25rem 0.4rem; border: 1px solid var(--bordure-controle, var(--bordure)); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.danger { color: var(--texte-ecart); }
.toile { display: grid; gap: 0; padding: 1.25rem 1rem 1.5rem; min-width: 0; background-image: radial-gradient(var(--bordure) 1px, transparent 1px); background-size: 20px 20px; }
.ligne-racine { display: flex; flex-wrap: wrap; gap: 1.5rem; justify-content: center; align-items: flex-start; }
.racine { min-width: 18rem; max-width: 26rem; border: 3px solid var(--texte-secondaire); border-radius: var(--rayon); background: var(--surface-douce); padding: 0.7rem 1rem; }
.racine header, .vo header { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; }
.racine b { font-size: 1.2rem; }
.racine ul, .vo ul { margin: 0.4rem 0 0; padding-inline-start: 1.1rem; font-size: 0.875rem; text-align: start; }
.tag { font-size: 0.7rem; font-weight: 600; padding: 0.05rem 0.5rem; border-radius: 999px; background: var(--couleur-accent); color: var(--couleur-sur-accent); white-space: nowrap; }
.racine-tag { background: var(--statut-nuance); }
.references { min-width: 14rem; max-width: 22rem; border: 2px dashed var(--bordure-controle, var(--bordure)); border-radius: var(--rayon); background: var(--surface); padding: 0.6rem 0.9rem; }
.references h4 { margin: 0 0 0.3rem; font-size: 0.8125rem; }
.references ul { list-style: none; margin: 0 0 0.3rem; padding: 0; display: grid; gap: 0.2rem; }
.references li { display: flex; align-items: center; gap: 0.4rem; }
.arbre { position: relative; display: flex; flex-wrap: wrap; justify-content: center; gap: 1.25rem; margin-top: 2.2rem; padding-top: 1.4rem; border-top: 2.5px solid var(--couleur-accent); }
.arbre::before { content: ''; position: absolute; top: -2.2rem; left: 50%; height: 2.2rem; border-inline-start: 2.5px solid var(--couleur-accent); }
.branche { position: relative; flex: 1 1 13rem; max-width: 17rem; display: grid; }
.branche::before { content: ''; position: absolute; top: -1.4rem; left: 50%; height: 1.4rem; border-inline-start: 2.5px solid var(--couleur-accent); }
.losange { position: absolute; top: -0.5rem; left: calc(50% - 0.45rem); width: 0.9rem; height: 0.9rem; transform: rotate(45deg); background: var(--surface); border: 2px solid var(--couleur-accent); z-index: 1; }
.vo { font: inherit; text-align: start; color: var(--texte); border: 2px solid var(--couleur-accent); border-radius: var(--rayon); background: color-mix(in srgb, var(--couleur-accent) 8%, var(--surface)); padding: 0.55rem 0.8rem; display: grid; gap: 0.25rem; align-content: start; }
button.vo { cursor: pointer; }
.vo.choisi { border-color: var(--statut-attente); box-shadow: 0 0 0 3px color-mix(in srgb, var(--statut-attente) 30%, transparent); }
.card { justify-self: start; font-size: 0.8125rem; font-weight: 600; padding: 0 0.45rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); }
.vide { color: var(--texte-secondaire); list-style: none; margin-inline-start: -1.1rem; }
.attribut { font: inherit; width: 8.5rem; padding: 0 0.25rem; border: 1px solid var(--bordure-controle, var(--bordure)); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.retirer { margin-inline-start: 0.3rem; padding: 0 0.35rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; font: inherit; line-height: 1.2; }
.structure.plein { position: fixed; inset: 0; z-index: 60; overflow: auto; border-radius: 0; align-content: start; }
.zoomable { min-width: 0; }
</style>
