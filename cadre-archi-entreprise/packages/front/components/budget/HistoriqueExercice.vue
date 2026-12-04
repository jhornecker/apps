<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Auteur from '~/components/socle/Auteur.vue'
import Carte from '~/components/socle/Carte.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import IdLink from '~/components/socle/IdLink.vue'
import { useFormatHistorique } from '~/composables/useFormatHistorique'
import type { HistoriqueExerciceApi, LigneHistoriqueApi } from '~/utils/historique'

/**
 * Historique de la campagne (maquette 33) : qui a changé quoi, quand, avec quel motif, tous objets confondus. Les lignes (valeurs avant
 * et après) sont calculées par le serveur ; l'écran filtre par objet, auteur et période, intercale les repères de snapshots et présente
 * les montants en K€ (unité dans l'en-tête). `dernierSnapshot` est l'instant du dernier snapshot (borne de la période). `actualisation` change quand l'écran a écrit : l'historique est relu.
 */
const props = defineProps<{ exercice: string; actualisation: number; dernierSnapshot: string | undefined; nomSnapshot: (id: string) => string | undefined; libelle: (code: string) => string }>()
const { t, d } = useI18n()
const api = useApi()
const { valeur, champ, source } = useFormatHistorique()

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

const titreObjet = (l: LigneHistoriqueApi): string | undefined => historique.value?.titres[l.objet]
/** Objet d'une ligne de l'exercice : le portefeuille (libellé) ou l'exercice lui-même. */
const nomObjet = (l: LigneHistoriqueApi): string => (l.cle !== null ? props.libelle(l.cle) : t('historique.exercice.objet_exercice'))
const champCle = (l: LigneHistoriqueApi): string => (l.typeObjet === 'initiative' && l.cle !== null ? t('historique.exercice.champ_ligne', { champ: champ(l.champ), cle: l.cle }) : champ(l.champ))

/** Lignes et repères de snapshots intercalés par instant décroissant : un repère se place avant la première ligne plus ancienne que lui. */
type Rang = { type: 'ligne'; ligne: LigneHistoriqueApi; cle: string } | { type: 'repere'; nom: string; quand: string; cle: string }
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
              <th>{{ t('historique.exercice.colonne.quand') }}</th>
              <th>{{ t('historique.exercice.colonne.qui') }}</th>
              <th>{{ t('historique.exercice.colonne.objet') }}</th>
              <th>{{ t('historique.exercice.colonne.champ') }}</th>
              <th class="num">
                {{ t('historique.exercice.colonne.avant') }}
              </th>
              <th class="num">
                {{ t('historique.exercice.colonne.apres') }}
              </th>
              <th>{{ t('historique.exercice.colonne.source') }}</th>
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
                <td colspan="7">
                  {{ t('historique.exercice.repere', { nom: r.nom, date: r.quand }) }}
                </td>
              </tr>
              <tr
                v-else
                data-testid="ligne-historique"
              >
                <td>{{ d(new Date(r.ligne.instant), 'jourHeure') }}</td>
                <td><Auteur :nom="r.ligne.auteur" /></td>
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
.repere td { text-align: center; color: var(--texte-secondaire); font-size: 0.82rem; background: var(--surface-douce); }
.note { margin: 0.9rem 0 0; color: var(--texte-secondaire); font-size: 0.82rem; }
</style>
