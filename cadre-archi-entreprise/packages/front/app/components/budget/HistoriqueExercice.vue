<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import NomPersonne from '~/components/socle/NomPersonne.vue'
import Carte from '~/components/socle/Carte.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import IdLink from '~/components/socle/IdLink.vue'
import { useFormatHistorique } from '~/composables/useFormatHistorique'
import { estChampCampagne, type HistoriqueExerciceApi, type LigneHistoriqueApi } from '~/utils/historique'

/**
 * Historique de la campagne (maquette 33) : qui a changé quoi, quand, avec quel motif, tous objets confondus. Les lignes (valeurs avant
 * et après) sont calculées par le serveur ; l'écran filtre par objet, auteur et période, intercale les repères de snapshots et présente
 * les montants en K€ (unité dans l'en-tête). `dernierSnapshot` est l'instant du dernier snapshot (borne de la période). `actualisation` change quand l'écran a écrit : l'historique est relu.
 */
const props = defineProps<{ exercice: string; actualisation: number; dernierSnapshot: string | undefined; nomSnapshot: (id: string) => string | undefined; libelle: (code: string) => string }>()
const { t, d } = useI18n()
const api = useApi()
const { valeur, champ, source, action, campagne } = useFormatHistorique()

const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const historique = ref<HistoriqueExerciceApi | undefined>(undefined)
const objet = ref('')
const auteur = ref('')
const periode = ref<'ouverture' | 'snapshot'>('ouverture')
// Les options des filtres viennent de l'historique complet de la période (pas de la liste déjà filtrée).
const objets = ref<readonly string[]>([])
const auteurs = ref<readonly string[]>([])

const charger = async (): Promise<void> => {
  const q = new URLSearchParams()
  if (objet.value !== '') q.set('objet', objet.value)
  if (auteur.value !== '') q.set('auteur', auteur.value)
  if (periode.value === 'snapshot' && props.dernierSnapshot !== undefined) q.set('depuis', props.dernierSnapshot)
  const suite = q.size > 0 ? `?${q.toString()}` : ''
  try {
    const lu = await api.lire<HistoriqueExerciceApi>(`budget/exercices/${encodeURIComponent(props.exercice)}/historique${suite}`)
    historique.value = lu
    if (objet.value === '' && auteur.value === '') {
      objets.value = [...new Set(lu.lignes.map((l) => l.objet))]
      auteurs.value = [...new Set(lu.lignes.map((l) => l.auteur))]
    }
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
watch([() => props.exercice, () => props.actualisation, () => props.dernierSnapshot, objet, auteur, periode], charger)

const COLONNES = ['quand', 'qui', 'objet', 'champ', 'avant', 'apres', 'source'] as const
const ouvertes = ref<ReadonlySet<string>>(new Set())
const basculer = (cle: string): void => {
  const suite = new Set(ouvertes.value)
  if (!suite.delete(cle)) suite.add(cle)
  ouvertes.value = suite
}
const nomDuSnapshot = (id: string): string => props.nomSnapshot(id) ?? id

const titreObjet = (l: LigneHistoriqueApi): string | undefined => historique.value?.titres[l.objet]
/** Objet d'une ligne de l'exercice : la campagne (« T1 »), le portefeuille (libellé) ou l'exercice lui-même. */
const nomObjet = (l: LigneHistoriqueApi): string => {
  if (l.cle === null) return t('historique.exercice.objet_exercice')
  return l.typeObjet === 'exercice' && estChampCampagne(l.champ) ? campagne(l.cle) : props.libelle(l.cle)
}
const champCle = (l: LigneHistoriqueApi): string => (l.typeObjet === 'initiative' && l.cle !== null ? t('historique.exercice.champ_ligne', { champ: champ(l.champ), cle: l.cle }) : champ(l.champ))

/** Lignes et repères de snapshots intercalés par instant décroissant : un repère se place avant la première ligne plus ancienne que lui. */
type Rang =
  | { type: 'ligne'; ligne: LigneHistoriqueApi; cle: string }
  | { type: 'repere'; nom: string; quand: string; cle: string }
  /** Une restauration de snapshot : les lignes qu'elle a écrites, regroupées sous une ligne de synthèse dépliable (maquette 33). */
  | { type: 'restauration'; lignes: readonly LigneHistoriqueApi[]; snapshot: string; cle: string }
const estRestauration = (l: LigneHistoriqueApi): boolean => l.note?.action === 'restaurerSnapshot' && l.note.snapshot !== null
const rangs = computed<readonly Rang[]>(() => {
  const h = historique.value
  if (h === undefined) return []
  const reperes = [...h.reperes].sort((a, b) => b.instant.localeCompare(a.instant))
  const sortie: Rang[] = []
  let i = 0
  h.lignes.forEach((ligne, k) => {
    while (i < reperes.length && (reperes[i]?.instant ?? '') > ligne.instant) {
      const r = reperes[i]
      if (r !== undefined) sortie.push({ type: 'repere', nom: props.nomSnapshot(r.snapshot) ?? r.motif, quand: d(new Date(r.instant), 'heure'), cle: `r-${r.snapshot}` })
      i += 1
    }
    const precedent = sortie.at(-1)
    const snapshot = ligne.note?.snapshot ?? null
    if (estRestauration(ligne) && snapshot !== null) {
      // Lignes consécutives d'une même restauration (même snapshot, même auteur, aucun repère entre elles) : un seul groupe.
      if (precedent?.type === 'restauration' && precedent.snapshot === snapshot && precedent.lignes[0]?.auteur === ligne.auteur) {
        sortie[sortie.length - 1] = { ...precedent, lignes: [...precedent.lignes, ligne] }
      } else {
        sortie.push({ type: 'restauration', lignes: [ligne], snapshot, cle: `restauration-${String(k)}` })
      }
      return
    }
    sortie.push({ type: 'ligne', ligne, cle: `l-${String(k)}` })
  })
  return sortie
})
</script>

<template>
  <Carte :titre="t('historique.exercice.titre')">
    <template #action>
      <small class="aide">{{ t(periode === 'snapshot' ? 'historique.exercice.depuis_snapshot' : 'historique.exercice.depuis_ouverture') }}</small>
    </template>
    <Chargement v-if="etat === 'chargement' && !historique" />
    <Erreur
      v-else-if="etat === 'erreur'"
      :texte="t('historique.exercice.erreur')"
      @reessayer="charger"
    />
    <template v-else-if="historique">
      <div class="filtres">
        <span>{{ t('historique.exercice.filtrer') }}</span>
        <select
          v-model="objet"
          class="selecteur"
          :aria-label="t('historique.exercice.filtre_objet')"
          data-testid="filtre-objet"
        >
          <option value="">
            {{ t('historique.exercice.tous_objets') }}
          </option>
          <option
            v-for="o in objets"
            :key="o"
            :value="o"
          >
            {{ o }}
          </option>
        </select>
        <select
          v-model="auteur"
          class="selecteur"
          :aria-label="t('historique.exercice.filtre_auteur')"
          data-testid="filtre-auteur"
        >
          <option value="">
            {{ t('historique.exercice.tous_auteurs') }}
          </option>
          <option
            v-for="a in auteurs"
            :key="a"
            :value="a"
          >
            {{ a }}
          </option>
        </select>
        <select
          v-model="periode"
          class="selecteur"
          :aria-label="t('historique.exercice.filtre_periode')"
          data-testid="filtre-periode"
        >
          <option value="ouverture">
            {{ t('historique.exercice.periode_ouverture') }}
          </option>
          <option value="snapshot">
            {{ t('historique.exercice.periode_snapshot') }}
          </option>
        </select>
        <span
          class="compteur"
          data-testid="compteur-historique"
        >{{ t('historique.exercice.compteur', { depuis: historique.depuisDernierSnapshot, total: historique.total }) }}</span>
      </div>
      <EtatVide
        v-if="rangs.length === 0"
        :titre="t('historique.exercice.vide_titre')"
        :texte="t('historique.exercice.vide_texte')"
      />
      <div
        v-else
        class="defilement"
      >
        <table class="histo">
          <thead>
            <tr>
              <th
                v-for="c in COLONNES"
                :key="c"
                :class="{ num: c === 'avant' || c === 'apres' }"
              >
                {{ t(`historique.exercice.colonne.${c}`) }}
              </th>
            </tr>
          </thead>
          <tbody>
            <template
              v-for="r in rangs"
              :key="r.cle"
            >
              <tr
                v-if="r.type === 'repere'"
                class="repere"
                data-testid="repere-snapshot"
              >
                <td :colspan="COLONNES.length">
                  {{ t('historique.exercice.repere', { nom: r.nom, date: r.quand }) }}
                </td>
              </tr>
              <template v-else-if="r.type === 'restauration'">
                <tr
                  class="synthese"
                  data-testid="restauration-synthese"
                >
                  <td>{{ d(new Date(r.lignes[0]?.instant ?? ''), 'jourHeure') }}</td>
                  <td>
                    <NomPersonne
                      :id="r.lignes[0]?.auteur ?? ''"
                      :noms="historique?.noms"
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      class="deplier"
                      :aria-expanded="ouvertes.has(r.cle)"
                      :aria-label="t(ouvertes.has(r.cle) ? 'historique.exercice.replier' : 'historique.exercice.deplier')"
                      data-testid="deplier-restauration"
                      @click="basculer(r.cle)"
                    >
                      <span aria-hidden="true">{{ t(ouvertes.has(r.cle) ? 'historique.symbole.replie' : 'historique.symbole.deplie') }}</span>
                    </button>
                    {{ t('historique.exercice.objet_exercice') }}
                  </td>
                  <td>{{ action('restaurerSnapshot') }}</td>
                  <td
                    class="num"
                    colspan="2"
                  >
                    {{ t('historique.exercice.restauration_de', { nom: nomDuSnapshot(r.snapshot) }) }}
                  </td>
                  <td class="source">
                    {{ t('historique.exercice.restauration_compte', { n: r.lignes.length }, r.lignes.length) }}
                  </td>
                </tr>
                <template v-if="ouvertes.has(r.cle)">
                  <tr
                    v-for="(l, j) in r.lignes"
                    :key="`${r.cle}-${String(j)}`"
                    class="detail"
                    data-testid="ligne-historique"
                  >
                    <td>{{ d(new Date(l.instant), 'jourHeure') }}</td>
                    <td>
                      <NomPersonne
                        :id="l.auteur"
                        :noms="historique?.noms"
                      />
                    </td>
                    <td>
                      <IdLink
                        v-if="l.typeObjet === 'initiative'"
                        :id="l.objet"
                        :titre="titreObjet(l)"
                      />
                      <template v-else>
                        {{ nomObjet(l) }}
                      </template>
                    </td>
                    <td>{{ champCle(l) }}</td>
                    <td class="num">
                      {{ valeur(l.champ, l.avant, 'tableau') }}
                    </td>
                    <td class="num">
                      {{ valeur(l.champ, l.apres, 'tableau') }}
                    </td>
                    <td class="source">
                      {{ source(l.note, nomSnapshot) }}
                    </td>
                  </tr>
                </template>
              </template>
              <tr
                v-else
                data-testid="ligne-historique"
              >
                <td>{{ d(new Date(r.ligne.instant), 'jourHeure') }}</td>
                <td>
                  <NomPersonne
                    :id="r.ligne.auteur"
                    :noms="historique?.noms"
                  />
                </td>
                <td>
                  <IdLink
                    v-if="r.ligne.typeObjet === 'initiative'"
                    :id="r.ligne.objet"
                    :titre="titreObjet(r.ligne)"
                  />
                  <template v-else>
                    {{ nomObjet(r.ligne) }}
                  </template>
                </td>
                <td>{{ champCle(r.ligne) }}</td>
                <td class="num">
                  {{ valeur(r.ligne.champ, r.ligne.avant, 'tableau') }}
                </td>
                <td class="num">
                  {{ valeur(r.ligne.champ, r.ligne.apres, 'tableau') }}
                </td>
                <td class="source">
                  {{ source(r.ligne.note, nomSnapshot) }}
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
      <p class="note">
        {{ t('historique.exercice.note') }}
      </p>
    </template>
  </Carte>
</template>

<style scoped>
.aide { color: var(--texte-secondaire); }
.filtres { display: flex; gap: 0.6rem; flex-wrap: wrap; align-items: center; margin-bottom: 0.9rem; color: var(--texte-secondaire); font-size: 0.88rem; }
.compteur { margin-left: auto; }
.defilement { overflow-x: auto; }
.histo { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
.histo th { text-align: left; padding: 0.55rem 0.6rem; background: var(--tableau-entete); color: var(--texte-secondaire); font-size: 0.75rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; border-bottom: 1px solid var(--bordure); white-space: nowrap; }
.histo th.num { text-align: right; }
.histo td { padding: 0.55rem 0.6rem; border-top: 1px solid var(--bordure); vertical-align: top; }
.num { text-align: right; font-variant-numeric: tabular-nums; }
.source { color: var(--texte-secondaire); }
.synthese td { background: var(--surface-douce); }
.detail td:first-child { padding-left: 1.4rem; }
.deplier { font: inherit; border: 0; background: none; color: var(--couleur-accent); cursor: pointer; padding: 0 0.3rem 0 0; }
.deplier:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.repere td { text-align: center; color: var(--texte-secondaire); font-size: 0.82rem; background: var(--surface-douce); }
.note { margin: 0.9rem 0 0; color: var(--texte-secondaire); font-size: 0.82rem; }
</style>
