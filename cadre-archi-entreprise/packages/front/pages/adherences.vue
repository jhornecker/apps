<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BandeauAdherences from '~/components/adherences/BandeauAdherences.vue'
import FiltresAccordeon from '~/components/socle/FiltresAccordeon.vue'
import FiltresAdherences from '~/components/adherences/FiltresAdherences.vue'
import MatriceAdherences from '~/components/adherences/MatriceAdherences.vue'
import PanneauAdherence from '~/components/adherences/PanneauAdherence.vue'
import { adherenceEntre, FILTRES_VIDES, matriceAffichable, nombreConflitsPriorite, unites, type Filtres, type MatriceAdherencesApi, type Mode } from '~/utils/adherences'

/**
 * Matrice des adhérences (spec-roadmap › Écran : matrice des adhérences) : le pendant de la matrice des gaps. Initiatives en lignes et
 * en colonnes (groupées par portefeuille), flèches de dépendance, points d'adhérence, panneau latéral d'une paire, bandeau de lecture.
 * Tout chiffre est calculé par le serveur ; ce fichier ne fait que de la présentation.
 */
const { t } = useI18n()
const api = useApi()
const matrice = ref<MatriceAdherencesApi | undefined>(undefined)
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const mode = ref<Mode>('initiatives')
const filtres = ref<Filtres>({ ...FILTRES_VIDES })
const portefeuilles = ref<string[]>([])
const origines = ref<string[]>([])
const statuts = ref<string[]>([])
const priorites = ref<string[]>([])
const choix = ref<{ portefeuilles: readonly string[]; origines: readonly string[] }>({ portefeuilles: [], origines: [] })
const selection = ref<{ ligne: string; colonne: string; a: string; b: string } | null>(null)
const STATUTS = ['brouillon', 'en_qualification', 'en_instruction', 'en_arbitrage', 'decidee', 'en_realisation', 'cloturee', 'abandonnee'] as const

const requete = (): string => {
  const p = new URLSearchParams()
  if (portefeuilles.value.length > 0) p.set('portefeuilles', portefeuilles.value.join(','))
  if (origines.value.length > 0) p.set('origines', origines.value.join(','))
  if (statuts.value.length > 0) p.set('statuts', statuts.value.join(','))
  if (priorites.value.length > 0) p.set('priorites', priorites.value.join(','))
  const q = p.toString()
  return q === '' ? 'adherences/matrice' : `adherences/matrice?${q}`
}

const charger = async (): Promise<void> => {
  if (matrice.value === undefined) etat.value = 'chargement'
  try {
    const m = await api.lire<MatriceAdherencesApi>(requete())
    matrice.value = m
    // Les choix de filtre viennent de la première lecture complète : ils ne rétrécissent pas quand on filtre.
    if (choix.value.portefeuilles.length === 0 && choix.value.origines.length === 0) choix.value = { portefeuilles: m.portefeuilles, origines: m.origines }
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
watch([portefeuilles, origines, statuts, priorites], () => {
  selection.value = null
  void charger()
})

/** Filtres actifs (ce que dit le compteur de l'accordéon) : chaque case cochée et chaque réglage d'affichage posé. */
const nbFiltres = computed(
  () => portefeuilles.value.length + origines.value.length + statuts.value.length + priorites.value.length + (filtres.value.de === '' ? 0 : 1) + (filtres.value.a === '' ? 0 : 1) + (filtres.value.seuil > (matrice.value?.seuil ?? 0) ? 1 : 0) + (filtres.value.nonQualifieesSeulement ? 1 : 0),
)
const lignes = computed(() => (matrice.value === undefined ? [] : unites(matrice.value, mode.value, filtres.value)))
const conflitsPriorite = computed(() => (matrice.value === undefined ? 0 : nombreConflitsPriorite(matrice.value)))
const affichable = computed(() => matrice.value !== undefined && matriceAffichable(matrice.value))
const paire = computed(() => (selection.value === null || matrice.value === undefined ? undefined : adherenceEntre(matrice.value, selection.value.a, selection.value.b)))
const choisir = (ligne: { id: string; initiative: string }, colonne: { id: string; initiative: string }): void => {
  selection.value = { ligne: ligne.id, colonne: colonne.id, a: ligne.initiative, b: colonne.initiative }
}
const apresChangement = async (): Promise<void> => {
  await charger()
}
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !matrice"
    @reessayer="charger"
  />
  <div
    v-else
    class="page"
  >
    <header class="entete">
      <h1>{{ t('adherences.titre') }}</h1>
      <p>{{ t('adherences.sous_titre') }}</p>
      <button
        type="button"
        class="compteur"
        :aria-pressed="filtres.nonQualifieesSeulement"
        @click="filtres = { ...filtres, nonQualifieesSeulement: !filtres.nonQualifieesSeulement }"
      >
        {{ t('adherences.a_traiter', { n: matrice.bandeau.nonQualifiees }) }}
      </button>
      <Pill
        v-if="conflitsPriorite > 0"
        class="conflits"
        couleur="ecart"
        :libelle="t('adherences.conflits_priorite', { n: conflitsPriorite })"
      />
    </header>
    <FiltresAccordeon :nombre="nbFiltres">
      <FiltresAdherences
        v-model:portefeuilles="portefeuilles"
        v-model:origines="origines"
        v-model:statuts="statuts"
        v-model:priorites="priorites"
        v-model:filtres="filtres"
        v-model:mode="mode"
        :choix-portefeuilles="choix.portefeuilles"
        :choix-origines="choix.origines"
        :choix-statuts="STATUTS"
        :seuil="matrice.seuil"
      />
    </FiltresAccordeon>
    <div class="corps">
      <Carte>
        <EtatVide
          v-if="matrice.filtreObligatoire"
          :titre="t('adherences.filtre_obligatoire_titre')"
          :texte="t('adherences.filtre_obligatoire_texte', { total: matrice.total, limite: matrice.limite }) + ' ' + t('adherences.reduction_p1')"
        >
          <template #action>
            <button
              type="button"
              class="bouton"
              @click="priorites = ['p1']"
            >
              {{ t('adherences.reduire_p1') }}
            </button>
          </template>
        </EtatVide>
        <EtatVide
          v-else-if="!affichable || lignes.length === 0"
          :titre="t('adherences.vide_titre')"
          :texte="t('adherences.vide_texte')"
        />
        <MatriceAdherences
          v-else
          :matrice="matrice"
          :unites="lignes"
          :mode="mode"
          :filtres="filtres"
          :selection="selection"
          @choisir="choisir"
        />
      </Carte>
      <aside class="lateral">
        <BandeauAdherences :bandeau="matrice.bandeau" />
        <Carte
          :titre="t('adherences.assistant')"
        >
          <p class="discret">
            {{ t('adherences.assistant_texte') }}
          </p>
          <p class="discret">
            {{ t('adherences.panneau_vide') }}
          </p>
        </Carte>
      </aside>
    </div>
    <PanneauAdherence
      v-if="selection"
      :matrice="matrice"
      :a="selection.a"
      :b="selection.b"
      :adherence="paire"
      @ferme="selection = null"
      @change="apresChangement"
    />
  </div>
</template>

<style scoped>
.page { display: grid; gap: 1.25rem; }
.entete h1 { margin: 0; font-size: 1.4rem; }
.entete p { margin: 0.2rem 0 0; color: var(--texte-secondaire); }
.corps { display: grid; grid-template-columns: minmax(0, 1fr) 22rem; gap: 1.25rem; align-items: start; }
.lateral { display: grid; gap: 1.25rem; }
.conflits { margin-left: 0.5rem; }
.compteur { margin-top: 0.5rem; padding: 0.25rem 0.8rem; border-radius: 999px; border: 1px solid var(--statut-attente); background: var(--surface); color: var(--texte); cursor: pointer; font: inherit; }
.compteur[aria-pressed='true'] { background: var(--statut-attente); color: var(--couleur-sur-accent); }
.discret { color: var(--texte-secondaire); margin: 0 0 0.5rem; }
@media (max-width: 70rem) { .corps { grid-template-columns: minmax(0, 1fr); } }
</style>
