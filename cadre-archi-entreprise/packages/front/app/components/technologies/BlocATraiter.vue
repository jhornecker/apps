<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiTechnologies } from '~/api/technologies'
import BlocRattachement from '~/components/technologies/BlocRattachement.vue'
import DialogueRattachement from '~/components/technologies/DialogueRattachement.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormat } from '~/composables/useFormat'
import type { EcranTechnologiesApi, EntreeATraiterApi, LigneRattachementApi, TypeATraiterApi } from '~/utils/technologies'

/**
 * Bloc unique « À traiter » (UX-E43) : la source travaille, l'architecte ne voit que les exceptions. Tout est servi par le serveur
 * (`ecran.aTraiter` : types triés par gravité, raisons, applications touchées, gestes permis) ; le front affiche et appelle les gestes.
 */
const props = defineProps<{ ecran: EcranTechnologiesApi }>()
const emit = defineEmits<{ ouvrir: [technologie: string]; change: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const api = useApiTechnologies()
const { erreur, executer } = useEnvoi()
const choisie = ref<LigneRattachementApi | null>(null)

const ORDRE: readonly TypeATraiterApi[] = ['erreur_synchronisation', 'hors_support', 'source_changee', 'position_a_confirmer', 'sans_position', 'rattachement', 'relecture']
const groupes = computed(() => ORDRE.map((type) => ({ type, entrees: props.ecran.aTraiter.entrees.filter((e) => e.type === type) })).filter((g) => g.entrees.length > 0))
const cle = (e: EntreeATraiterApi): string => `${e.type}:${e.technologie ?? ''}:${e.cycle ?? ''}`
const intitule = (e: EntreeATraiterApi): string => (e.cycle === null ? e.titre : `${e.titre} ${e.cycle}`)

/** La raison est un code neutre et des paramètres servis par le serveur ; les dates sont mises en forme ici. */
const raison = (e: EntreeATraiterApi): string => {
  const p = Object.fromEntries(Object.entries(e.raison.parametres).map(([k, v]) => [k, v !== null && /^\d{4}-\d{2}-\d{2}$/.test(v) ? date(v) : (v ?? '')]))
  return t(`technologie.ecran.a_traiter.raison.${e.raison.code}`, p)
}

const faire = async (action: () => Promise<unknown>): Promise<void> => {
  if (await executer(action)) emit('change')
}
const revenir = (e: EntreeATraiterApi): Promise<void> => faire(() => api.enregistrerVersion({ id: e.technologie ?? '', cycle: e.cycle ?? '', suivreSource: true }))
const garder = (e: EntreeATraiterApi): Promise<void> => faire(() => api.garderCorrection({ id: e.technologie ?? '', cycle: e.cycle ?? '' }))
const confirmer = (e: EntreeATraiterApi): Promise<void> => faire(() => api.positionnerVersion({ id: e.technologie ?? '', cycle: e.cycle ?? '', position: e.raison.parametres['position'] ?? null }))
const relue = (e: EntreeATraiterApi): Promise<void> => faire(() => api.marquerRelue({ id: e.technologie ?? '' }))
/** « Choisir… » pour une erreur « produit inconnu » : la même fenêtre de recherche que le rattachement. */
const choisir = (e: EntreeATraiterApi): void => {
  choisie.value = {
    technologie: e.technologie ?? '', titre: e.titre, categorie: 'autre', etat: 'rattachee', produitEndoflife: e.raison.parametres['produit'] ?? null, suiviEndoflife: null,
    proposition: null, fin: { le: null, atteinte: false, enAttente: false },
  }
}
</script>

<template>
  <section
    class="a-traiter"
    :aria-label="t('technologie.ecran.a_traiter.titre')"
  >
    <h2>{{ t('technologie.ecran.a_traiter.titre') }} <span class="n">{{ ecran.aTraiter.total }}</span></h2>
    <p
      v-if="ecran.aTraiter.total === 0"
      class="vide"
    >
      {{ t('technologie.ecran.a_traiter.rien') }}
    </p>
    <MessageErreur :message="erreur" />
    <template
      v-for="g in groupes"
      :key="g.type"
    >
      <h3>{{ t(`technologie.ecran.a_traiter.type.${g.type}`, g.entrees.length) }}</h3>
      <BlocRattachement
        v-if="g.type === 'rattachement'"
        :bloc="ecran.rattachement"
        :rattacher="ecran.gestes.rattacher"
        @change="emit('change')"
        @ouvrir="(id) => emit('ouvrir', id)"
      />
      <ul v-else>
        <li
          v-for="e in g.entrees"
          :key="cle(e)"
        >
          <button
            v-if="e.technologie !== null"
            type="button"
            class="lien"
            @click="emit('ouvrir', e.technologie)"
          >
            {{ intitule(e) }}
          </button>
          <span class="discret">{{ raison(e) }}</span>
          <span
            v-if="e.applications.length > 0"
            class="discret"
          >{{ t('technologie.ecran.a_traiter.applications', { n: e.applications.length }, e.applications.length) }}</span>
          <span class="actions">
            <button
              v-if="e.gestes.choisirProduit?.permis && e.type === 'erreur_synchronisation'"
              type="button"
              class="bouton petit"
              :aria-label="t('technologie.ecran.a_traiter.geste.choisir_libelle', { titre: intitule(e) })"
              @click="choisir(e)"
            >{{ t('technologie.ecran.a_traiter.geste.choisir') }}</button>
            <button
              v-if="e.gestes.revenirALaSource?.permis"
              type="button"
              class="bouton petit"
              :aria-label="t('technologie.ecran.a_traiter.geste.revenir_libelle', { titre: intitule(e) })"
              @click="revenir(e)"
            >{{ t('technologie.ecran.detail.revenir_source') }}</button>
            <button
              v-if="e.gestes.garderCorrection?.permis"
              type="button"
              class="bouton petit"
              :aria-label="t('technologie.ecran.a_traiter.geste.garder_libelle', { titre: intitule(e) })"
              @click="garder(e)"
            >{{ t('technologie.ecran.detail.garder_correction') }}</button>
            <button
              v-if="e.type === 'position_a_confirmer' && e.gestes.positionner?.permis"
              type="button"
              class="bouton petit"
              :aria-label="t('technologie.ecran.a_traiter.geste.confirmer_libelle', { titre: intitule(e) })"
              @click="confirmer(e)"
            >{{ t('technologie.ecran.detail.confirmer') }}</button>
            <button
              v-if="e.gestes.marquerRelue?.permis"
              type="button"
              class="bouton petit"
              :aria-label="t('technologie.ecran.a_traiter.geste.relue_libelle', { titre: intitule(e) })"
              @click="relue(e)"
            >{{ t('technologie.ecran.a_traiter.geste.relue') }}</button>
          </span>
        </li>
      </ul>
    </template>
    <DialogueRattachement
      v-if="choisie"
      :ligne="choisie"
      @ferme="choisie = null"
      @rattachee="choisie = null; emit('change')"
    />
  </section>
</template>

<style scoped>
.a-traiter { padding: 0.75rem 1rem; background: var(--surface); border: 1px solid color-mix(in srgb, var(--statut-attente) 40%, var(--bordure)); border-radius: var(--rayon); }
h2 { margin: 0 0 0.4rem; font-size: 1rem; }
h3 { margin: 0.7rem 0 0.25rem; font-size: 0.85rem; color: var(--texte-secondaire); }
.n { display: inline-block; min-width: 1.4rem; padding: 0 0.4rem; text-align: center; font-size: 0.8rem; color: var(--couleur-sur-statut); background: var(--statut-attente); border-radius: 1rem; }
ul { list-style: none; margin: 0; padding: 0; font-size: 0.88rem; }
li { display: flex; flex-wrap: wrap; gap: 0.2rem 0.7rem; align-items: baseline; padding: 0.25rem 0; border-top: 1px solid var(--bordure); }
li:first-child { border-top: 0; }
.lien { padding: 0; font: inherit; font-weight: 600; color: var(--couleur-accent); background: none; border: 0; cursor: pointer; text-decoration: underline; }
.discret { color: var(--texte-secondaire); font-size: 0.82rem; }
.actions { display: inline-flex; flex-wrap: wrap; gap: 0.3rem; margin-left: auto; }
.vide { margin: 0; color: var(--texte-secondaire); }
</style>
