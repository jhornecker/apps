<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import PastilleOrigine from '~/components/socle/PastilleOrigine.vue'
import PastillePriorite from '~/components/socle/PastillePriorite.vue'
import { decalerDansListe, ECHELLE_WSJF, type AlerteClassementApi, type LignePriorisationApi, type NotesWsjfApi } from '~/utils/priorisation'

/**
 * Classement proposé (L4-E05-F02) : les P1 dans l'ordre du brouillon. On déplace une ligne par sa poignée (pointeur), par les boutons
 * Monter et Descendre, ou par les flèches haut et bas quand la poignée a le focus. Colonnes : rang en vigueur → proposé, initiative,
 * origine, valeur, coût, période, dépendances, adhérence, décisions bloquantes, WSJF. **Aucun calcul ici** : le serveur rend les chiffres,
 * les alertes et le score ; ce composant ne fait que de la présentation et émet les gestes.
 */
const props = defineProps<{
  lignes: readonly LignePriorisationApi[]
  origines: readonly string[]
  alertes: readonly AlerteClassementApi[]
  rangsProposes: ReadonlyMap<string, number>
  modifiable: boolean
  /** Rang suggéré par le WSJF, par initiative (jamais décisif). */
  rangsWsjf: ReadonlyMap<string, number>
}>()
const emit = defineEmits<{
  deplacer: [de: number, vers: number]
  declasser: [id: string, priorite: 'p2' | 'p3']
  noter: [id: string, notes: NotesWsjfApi | null]
}>()
const { t, n, te } = useI18n()

const racine = ref<HTMLElement | null>(null)
/** Geste qui vient de déplacer une ligne : le focus y revient après le réordonnancement (le DOM garde l'élément mais le navigateur le perd). */
const refocaliser = ref<{ id: string; geste: 'poignee' | 'monter' | 'descendre' } | null>(null)
watch(() => props.lignes.map((l) => l.id).join(), async () => {
  const r = refocaliser.value
  refocaliser.value = null
  if (r === null) return
  await nextTick()
  const ligne = racine.value?.querySelector(`tr[data-initiative="${r.id}"]`)
  ;(ligne?.querySelector<HTMLElement>(`[data-geste="${r.geste}"]:not([disabled])`) ?? ligne?.querySelector<HTMLElement>('[data-geste="poignee"]'))?.focus()
})
const deplacerDepuis = (de: number, vers: number, geste: 'poignee' | 'monter' | 'descendre'): void => {
  refocaliser.value = { id: props.lignes[de]?.id ?? '', geste }
  emit('deplacer', de, vers)
}

const glisse = ref<{ index: number; survol: number } | null>(null)
const notes = ref<string | null>(null)
const brouillonNotes = ref<NotesWsjfApi>({ valeurMetier: null, urgence: null, reductionRisque: null, taille: null })
const CHAMPS_WSJF = ['valeurMetier', 'urgence', 'reductionRisque', 'taille'] as const

const commencer = (e: PointerEvent, index: number): void => {
  if (!props.modifiable || e.button !== 0) {
    return
  }
  ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  glisse.value = { index, survol: index }
}
const bouger = (e: PointerEvent): void => {
  const g = glisse.value
  if (g === null) return
  const el = typeof document.elementFromPoint === 'function' ? document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-index]') : null
  const i = el === null || el === undefined ? Number.NaN : Number(el.dataset.index)
  if (!Number.isNaN(i)) glisse.value = { ...g, survol: i }
}
const finir = (): void => {
  const g = glisse.value
  glisse.value = null
  if (g !== null && g.survol !== g.index) emit('deplacer', g.index, g.survol)
}
const annuler = (): void => {
  glisse.value = null
}
const touche = (e: KeyboardEvent, index: number): void => {
  if (!props.modifiable) return
  const sensBas = e.key === 'ArrowDown' ? 1 : 0
  const sens = e.key === 'ArrowUp' ? -1 : sensBas
  if (sens === 0) return
  e.preventDefault()
  const apres = decalerDansListe(props.lignes.map((l) => l.id), index, sens)
  const vers = apres.indexOf(props.lignes[index]?.id ?? '')
  if (vers !== index && vers >= 0) deplacerDepuis(index, vers, 'poignee')
}

const alertesDe = (id: string): readonly AlerteClassementApi[] => props.alertes.filter((a) => a.id === id)
const texteAlerte = (a: AlerteClassementApi): string => t(`priorisation.alerte.${a.code}`, { id: a.id, avec: a.avec })
const natures = (l: LignePriorisationApi): string => l.valeur.nature.map((x) => (te(`priorisation.nature.${x}`) ? t(`priorisation.nature.${x}`) : x)).join(', ')
const cout = (l: LignePriorisationApi): string =>
  l.cout === null ? t('priorisation.ligne.cout_vide') : t('priorisation.ligne.cout', { build: n(l.cout.build, { style: 'currency', currency: l.cout.devise, maximumFractionDigits: 0 }), run: n(l.cout.runAnnuel, { style: 'currency', currency: l.cout.devise, maximumFractionDigits: 0 }) })
const rangVigueur = (l: LignePriorisationApi, index: number): string =>
  t('priorisation.classement.rang_vigueur', { avant: l.priorite === 'p1' && l.rang !== null ? String(l.rang) : t('priorisation.classement.rang_non_classe'), apres: String(props.rangsProposes.get(l.id) ?? index + 1) })

const ouvrirNotes = (l: LignePriorisationApi): void => {
  if (notes.value === l.id) {
    notes.value = null
    return
  }
  brouillonNotes.value = { valeurMetier: l.wsjf.notes?.valeurMetier ?? null, urgence: l.wsjf.notes?.urgence ?? null, reductionRisque: l.wsjf.notes?.reductionRisque ?? null, taille: l.wsjf.notes?.taille ?? null }
  notes.value = l.id
}
const choisir = (cle: (typeof CHAMPS_WSJF)[number], e: Event): void => {
  const v = (e.target as HTMLSelectElement).value
  brouillonNotes.value = { ...brouillonNotes.value, [cle]: v === '' ? null : Number(v) }
}
const enregistrerNotes = (id: string, effacer: boolean): void => {
  emit('noter', id, effacer ? null : brouillonNotes.value)
  notes.value = null
}
const declasser = (id: string, e: Event): void => {
  const v = (e.target as HTMLSelectElement).value
  if (v === 'p2' || v === 'p3') {
    emit('declasser', id, v)
  }
  ;(e.target as HTMLSelectElement).value = ''
}
</script>

<template>
  <div
    ref="racine"
    class="classement"
  >
    <p class="aide">
      {{ t('priorisation.classement.aide') }}
    </p>
    <div class="defile">
      <table>
        <thead>
          <tr>
            <th scope="col">
              {{ t('priorisation.classement.position') }}
            </th>
            <th scope="col">
              {{ t('priorisation.classement.rang') }}
            </th>
            <th scope="col">
              {{ t('priorisation.classement.initiative') }}
            </th>
            <th scope="col">
              {{ t('priorisation.classement.origine') }}
            </th>
            <th scope="col">
              {{ t('priorisation.classement.valeur') }}
            </th>
            <th scope="col">
              {{ t('priorisation.classement.cout') }}
            </th>
            <th scope="col">
              {{ t('priorisation.classement.periode') }}
            </th>
            <th scope="col">
              {{ t('priorisation.classement.dependances') }}
            </th>
            <th scope="col">
              {{ t('priorisation.classement.adherence') }}
            </th>
            <th scope="col">
              {{ t('priorisation.classement.bloquantes') }}
            </th>
            <th scope="col">
              {{ t('priorisation.classement.wsjf') }}
            </th>
            <th
              v-if="modifiable"
              scope="col"
            >
              {{ t('priorisation.classement.actions') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <template
            v-for="(l, i) in lignes"
            :key="l.id"
          >
            <tr
              class="ligne"
              :class="{ 'en-glisse': glisse?.index === i, survol: glisse !== null && glisse.survol === i && glisse.index !== i, alerte: alertesDe(l.id).length > 0 }"
              :data-index="i"
              :data-initiative="l.id"
            >
              <td class="position">
                <button
                  v-if="modifiable"
                  type="button"
                  class="poignee"
                  data-geste="poignee"
                  :aria-label="t('priorisation.ligne.poignee', { id: l.id })"
                  :title="t('priorisation.ligne.poignee', { id: l.id })"
                  @pointerdown.prevent="commencer($event, i)"
                  @pointermove="bouger"
                  @pointerup="finir"
                  @pointercancel="annuler"
                  @keydown="touche($event, i)"
                >
                  {{ t('priorisation.glyphe.poignee') }}
                </button>
                <span>{{ i + 1 }}</span>
              </td>
              <td>{{ rangVigueur(l, i) }}</td>
              <td class="ini">
                <IdLink :id="l.id" />
                <span class="titre">{{ l.titre }}</span>
                <PastillePriorite
                  :priorite="l.priorite"
                  :rang="l.rang"
                />
                <ul
                  v-if="alertesDe(l.id).length > 0"
                  class="alertes-ligne"
                >
                  <li
                    v-for="a in alertesDe(l.id)"
                    :key="`${a.code}-${a.avec}`"
                    role="img"
                    :aria-label="texteAlerte(a)"
                    :title="texteAlerte(a)"
                  >
                    {{ t('priorisation.glyphe.alerte') }}
                  </li>
                </ul>
              </td>
              <td>
                <PastilleOrigine
                  v-if="l.origine !== null"
                  :code="l.origine"
                  :origines="origines"
                />
              </td>
              <td class="large">
                <span v-if="l.valeur.nature.length === 0 && l.valeur.valeurAttendue === null">{{ t('priorisation.ligne.valeur_vide') }}</span>
                <template v-else>
                  <span>{{ natures(l) }}</span>
                  <span
                    v-if="l.valeur.valeurAttendue !== null"
                    class="secondaire"
                  >{{ l.valeur.valeurAttendue }}</span>
                </template>
              </td>
              <td>{{ cout(l) }}</td>
              <td>{{ l.periode === null ? t('priorisation.ligne.periode_vide') : t('priorisation.ligne.periode', { debut: l.periode.debut, fin: l.periode.fin }) }}</td>
              <td>{{ t('priorisation.ligne.dependances', { recues: l.dependances.recues, emises: l.dependances.emises }) }}</td>
              <td>{{ l.scoreAdherence }}</td>
              <td>{{ l.decisionsBloquantes }}</td>
              <td class="wsjf">
                <span v-if="l.wsjf.score === null">{{ t('priorisation.ligne.wsjf_vide') }}</span>
                <span
                  v-else
                  :title="t('priorisation.ligne.wsjf_detail', { cout: l.wsjf.coutDuRetard ?? 0 })"
                >{{ t('priorisation.ligne.wsjf_score', { score: n(l.wsjf.score, 'decimal') }) }}</span>
                <span
                  v-if="rangsWsjf.has(l.id) && l.wsjf.score !== null"
                  class="secondaire"
                >{{ t('priorisation.ligne.suggere', { n: rangsWsjf.get(l.id) ?? 0 }) }}</span>
              </td>
              <td
                v-if="modifiable"
                class="actions"
              >
                <button
                  type="button"
                  class="bouton petit"
                  :disabled="i === 0"
                  data-geste="monter"
                  :aria-label="t('priorisation.ligne.monter', { id: l.id })"
                  :title="t('priorisation.ligne.monter', { id: l.id })"
                  @click="deplacerDepuis(i, i - 1, 'monter')"
                >
                  {{ t('priorisation.glyphe.haut') }}
                </button>
                <button
                  type="button"
                  class="bouton petit"
                  :disabled="i === lignes.length - 1"
                  data-geste="descendre"
                  :aria-label="t('priorisation.ligne.descendre', { id: l.id })"
                  :title="t('priorisation.ligne.descendre', { id: l.id })"
                  @click="deplacerDepuis(i, i + 1, 'descendre')"
                >
                  {{ t('priorisation.glyphe.bas') }}
                </button>
                <select
                  class="selecteur"
                  :aria-label="t('priorisation.ligne.declasser', { id: l.id })"
                  @change="declasser(l.id, $event)"
                >
                  <option value="">
                    {{ t('priorisation.ligne.declasser_choix') }}
                  </option>
                  <option value="p2">
                    {{ t('priorisation.ligne.declasser_option', { priorite: t('priorisation.court.p2') }) }}
                  </option>
                  <option value="p3">
                    {{ t('priorisation.ligne.declasser_option', { priorite: t('priorisation.court.p3') }) }}
                  </option>
                </select>
                <button
                  type="button"
                  class="bouton petit"
                  :aria-expanded="notes === l.id"
                  :aria-label="t('priorisation.ligne.noter', { id: l.id })"
                  @click="ouvrirNotes(l)"
                >
                  {{ t('priorisation.classement.wsjf') }}
                </button>
              </td>
            </tr>
            <tr
              v-if="notes === l.id"
              class="notes"
            >
              <td :colspan="modifiable ? 12 : 11">
                <form
                  class="formulaire-wsjf"
                  :aria-label="t('priorisation.wsjf.titre')"
                  @submit.prevent="enregistrerNotes(l.id, false)"
                >
                  <p class="aide">
                    {{ t('priorisation.wsjf.aide') }}
                  </p>
                  <label
                    v-for="c in CHAMPS_WSJF"
                    :key="c"
                  >
                    {{ t(`priorisation.wsjf.${c}`) }}
                    <select
                      :value="brouillonNotes[c] === null ? '' : String(brouillonNotes[c])"
                      @change="choisir(c, $event)"
                    >
                      <option value="">{{ t('priorisation.wsjf.non_note') }}</option>
                      <option
                        v-for="v in ECHELLE_WSJF"
                        :key="v"
                        :value="String(v)"
                      >{{ v }}</option>
                    </select>
                  </label>
                  <button
                    type="submit"
                    class="bouton"
                  >
                    {{ t('priorisation.wsjf.enregistrer') }}
                  </button>
                  <button
                    type="button"
                    class="bouton"
                    @click="enregistrerNotes(l.id, true)"
                  >
                    {{ t('priorisation.wsjf.effacer') }}
                  </button>
                  <button
                    type="button"
                    class="bouton"
                    :aria-label="t('priorisation.ligne.fermer_notes', { id: l.id })"
                    @click="notes = null"
                  >
                    {{ t('priorisation.glyphe.fermer') }}
                  </button>
                </form>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.aide { margin: 0 0 0.6rem; color: var(--texte-secondaire); font-size: 0.8125rem; }
.defile { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
th { text-align: left; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--texte-secondaire); padding: 0.4rem 0.5rem; border-bottom: 1px solid var(--bordure); white-space: nowrap; }
td { padding: 0.45rem 0.5rem; border-bottom: 1px solid var(--bordure); vertical-align: top; white-space: nowrap; }
td.large { white-space: normal; min-width: 11rem; }
.ligne.en-glisse { opacity: 0.55; background: var(--surface-douce); }
.ligne.survol { box-shadow: inset 0 2px 0 var(--couleur-accent); }
.ligne.alerte { background: color-mix(in srgb, var(--statut-attente) 8%, var(--surface)); }
.position { white-space: nowrap; }
.poignee { cursor: grab; touch-action: none; border: 0; background: transparent; color: var(--texte-secondaire); font-size: 1rem; padding: 0 0.3rem; }
.poignee:focus-visible { outline: 2px solid var(--couleur-accent); }
.ini { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem; min-width: 16rem; white-space: normal; }
.titre { font-weight: 600; }
.alertes-ligne { list-style: none; margin: 0; padding: 0; display: inline-flex; gap: 0.2rem; color: var(--statut-attente); }
.secondaire { display: block; color: var(--texte-secondaire); font-size: 0.75rem; }
.actions { white-space: normal; min-width: 14rem; }
.bouton { font: inherit; padding: 0.3rem 0.7rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
.bouton.petit { padding: 0.15rem 0.5rem; }
.bouton:disabled { opacity: 0.45; cursor: default; }
.selecteur { font: inherit; padding: 0.15rem 0.3rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.formulaire-wsjf { display: flex; flex-wrap: wrap; gap: 0.5rem 1rem; align-items: end; }
.formulaire-wsjf .aide { flex: 1 1 100%; margin: 0; }
.formulaire-wsjf label { display: grid; gap: 0.2rem; font-size: 0.8125rem; }
</style>
