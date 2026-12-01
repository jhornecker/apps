<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
import ClichesRoadmap from './ClichesRoadmap.vue'
import { lireErreurApi } from '~/utils/actions'
import { couleurEtatRoadmap, selectionEnCorps, selectionEnRequete, type CompositionResumeApi, type RoadmapApi } from '~/utils/scenarios'

/**
 * Composition de la roadmap : un sélecteur de scénario par portefeuille et l'état (officielle, simulée, non arbitrée), **toujours
 * affiché**. Changer un sélecteur relit une composition simulée (rien n'est écrit) ; elle peut être enregistrée et partagée par son ID.
 * L'état, les périodes et les alertes sont calculés par le serveur.
 */
const { t, te } = useI18n()
const api = useApi()
const session = useSession()
const { libelle, charger: chargerParametrage } = useParametrage()

const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const roadmap = ref<RoadmapApi | undefined>(undefined)
const compositions = ref<readonly CompositionResumeApi[]>([])
/** Choix de l'utilisateur par portefeuille ; vide = défaut. */
const choix = ref<Record<string, string>>({})
const ouverte = ref('')
const titre = ref('')
const message = ref('')
const erreur = ref('')
const occupe = ref(false)

const charger = async (): Promise<void> => {
  try {
    const cheminDe = (): string => {
      if (ouverte.value !== '') return `roadmap?composition=${encodeURIComponent(ouverte.value)}`
      if (Object.values(choix.value).some((v) => v !== '')) return `roadmap?selection=${encodeURIComponent(selectionEnRequete(choix.value))}`
      return 'roadmap'
    }
    const chemin = cheminDe()
    roadmap.value = await api.lire<RoadmapApi>(chemin)
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
const chargerCompositions = async (): Promise<void> => {
  try {
    compositions.value = await api.lire<CompositionResumeApi[]>('compositions')
  } catch {
    compositions.value = []
  }
}
onMounted(async () => {
  await chargerParametrage()
  await Promise.all([charger(), chargerCompositions()])
})

const changer = async (portefeuille: string, valeur: string): Promise<void> => {
  ouverte.value = ''
  message.value = ''
  choix.value = { ...choix.value, [portefeuille]: valeur }
  await charger()
}
const reinitialiser = async (): Promise<void> => {
  ouverte.value = ''
  choix.value = {}
  message.value = ''
  await charger()
}
const ouvrirComposition = async (id: string): Promise<void> => {
  ouverte.value = id
  choix.value = {}
  message.value = ''
  await charger()
}
const valeurSelecteur = (portefeuille: string): string => {
  if (ouverte.value !== '' && roadmap.value !== undefined) {
    const v = roadmap.value.portefeuilles.find((p) => p.portefeuille === portefeuille)
    if (v === undefined) return ''
    if (v.alerte === 'choix_invalide') return ''
    if (v.source.type === 'souhaite') {
      if (v.elu === null) return ''
      return 'souhaite'
    }
    if (v.source.id === v.elu) return ''
    return v.source.id
  }
  return choix.value[portefeuille] ?? ''
}

const peutEnregistrer = computed(() => session.aRole('architecte', 'porteur'))
const enregistrer = async (): Promise<void> => {
  if (occupe.value) return
  erreur.value = ''
  message.value = ''
  if (titre.value.trim() === '') {
    erreur.value = t('edition.erreur.requis')
    return
  }
  occupe.value = true
  try {
    const selection = ouverte.value === '' || roadmap.value === undefined
      ? selectionEnCorps(choix.value)
      : roadmap.value.portefeuilles.map((p) => ({ portefeuille: p.portefeuille, choix: p.source.type === 'souhaite' ? 'souhaite' : p.source.id }))
    const cree = await api.ecrire<{ id: string }>('commandes/enregistrerComposition', 'POST', { titre: titre.value.trim(), selection })
    message.value = t('scenarios.composition.enregistree', { id: cree.id })
    titre.value = ''
    await chargerCompositions()
  } catch (e) {
    const err = lireErreurApi(e)
    const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
    erreur.value = te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
  } finally {
    occupe.value = false
  }
}
const liste = (codes: readonly string[]): string => codes.map((c) => libelle(c)).join(', ')
defineExpose({ charger })
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !roadmap"
    @reessayer="charger"
  />
  <div
    v-else
    class="composition"
  >
    <Carte :titre="t('scenarios.composition.etat_titre')">
      <div
        class="etat"
        role="status"
        :data-etat="roadmap.etat"
      >
        <Pill
          :couleur="couleurEtatRoadmap(roadmap.etat)"
          :libelle="t(`scenarios.etat.${roadmap.etat}`)"
        />
        <span>{{ t(`scenarios.etat.${roadmap.etat}_texte`) }}</span>
      </div>
      <p
        v-if="roadmap.composition"
        class="note"
      >
        {{ roadmap.composition.id }} · {{ roadmap.composition.titre }}
      </p>
      <p
        v-if="roadmap.raisons.simules.length > 0"
        class="note"
      >
        {{ t('scenarios.composition.raison_simules', { liste: liste(roadmap.raisons.simules) }) }}
      </p>
      <p
        v-if="roadmap.raisons.nonArbitres.length > 0"
        class="note"
      >
        {{ t('scenarios.composition.raison_non_arbitres', { liste: liste(roadmap.raisons.nonArbitres) }) }}
      </p>
    </Carte>

    <Carte :titre="t('scenarios.composition.titre')">
      <p class="note">
        {{ t('scenarios.composition.intro') }}
      </p>
      <EtatVide
        v-if="roadmap.portefeuilles.length === 0"
        :titre="t('scenarios.titre')"
        :texte="t('scenarios.composition.vide')"
      />
      <div
        v-else
        class="defile"
      >
        <table>
          <thead>
            <tr>
              <th scope="col">
                {{ t('scenarios.composition.colonne.portefeuille') }}
              </th>
              <th scope="col">
                {{ t('scenarios.composition.colonne.choix') }}
              </th>
              <th scope="col">
                {{ t('scenarios.composition.colonne.affiche') }}
              </th>
              <th scope="col">
                {{ t('scenarios.composition.colonne.placements') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="p in roadmap.portefeuilles"
              :key="p.portefeuille"
            >
              <th scope="row">
                {{ libelle(p.portefeuille) }}
              </th>
              <td>
                <select
                  :value="valeurSelecteur(p.portefeuille)"
                  :aria-label="`${t('scenarios.composition.colonne.choix')} : ${libelle(p.portefeuille)}`"
                  @change="changer(p.portefeuille, ($event.target as HTMLSelectElement).value)"
                >
                  <option value="">
                    {{ t('scenarios.composition.defaut') }}
                  </option>
                  <option value="souhaite">
                    {{ t('scenarios.composition.souhaite') }}
                  </option>
                  <option
                    v-for="s in roadmap.choix.find((c) => c.portefeuille === p.portefeuille)?.scenarios ?? []"
                    :key="s.id"
                    :value="s.id"
                  >
                    {{ s.id }} · {{ s.titre }} ({{ t(`statut.scenario.${s.statut}`) }})
                  </option>
                </select>
                <span
                  v-if="p.alerte"
                  class="alerte"
                >{{ t('scenarios.composition.choix_invalide') }}</span>
              </td>
              <td>
                <template v-if="p.source.type === 'scenario'">
                  {{ t('scenarios.composition.source_scenario', { id: p.source.id, titre: p.source.titre }) }}
                  <Pill
                    :couleur="p.source.statut === 'elu' ? 'conforme' : 'derogation'"
                    :libelle="t(`statut.scenario.${p.source.statut}`)"
                  />
                </template>
                <template v-else>
                  {{ t('scenarios.composition.source_souhaite') }}
                </template>
              </td>
              <td>{{ p.placements.length }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="gestes">
        <button
          type="button"
          @click="reinitialiser"
        >
          {{ t('scenarios.composition.reinitialiser') }}
        </button>
        <label v-if="compositions.length > 0">
          {{ t('scenarios.composition.ouvrir') }}
          <select
            :value="ouverte"
            @change="ouvrirComposition(($event.target as HTMLSelectElement).value)"
          >
            <option value="">
              {{ t('scenarios.composition.aucune') }}
            </option>
            <option
              v-for="c in compositions"
              :key="c.id"
              :value="c.id"
            >
              {{ c.id }} · {{ c.titre }}
            </option>
          </select>
        </label>
      </div>
      <form
        v-if="peutEnregistrer"
        class="enregistrer"
        @submit.prevent="enregistrer"
      >
        <label>
          {{ t('scenarios.composition.titre_composition') }}
          <input
            v-model="titre"
            type="text"
            maxlength="200"
          >
        </label>
        <button
          type="submit"
          :disabled="occupe"
        >
          {{ t('scenarios.composition.enregistrer') }}
        </button>
      </form>
      <p
        v-if="message"
        class="note"
        role="status"
      >
        {{ message }}
      </p>
      <p
        v-if="erreur"
        class="alerte"
        role="alert"
      >
        {{ erreur }}
      </p>
    </Carte>

    <ClichesRoadmap
      :choix="choix"
      :composition="ouverte"
    />
  </div>
</template>

<style scoped>
.composition { display: grid; gap: 1.25rem; }
.etat { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center; }
.note { margin: 0.75rem 0 0; color: var(--texte-secondaire); }
.alerte { margin-left: 0.5rem; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.defile { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; }
th, td { text-align: left; padding: 0.5rem 0.6rem; border-bottom: 1px solid var(--bordure); vertical-align: top; }
thead th { color: var(--texte-secondaire); font-weight: 600; }
tbody th { font-weight: 400; }
.gestes, .enregistrer { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: end; margin-top: 1rem; }
label { display: grid; gap: 0.25rem; color: var(--texte-secondaire); }
input, select, button { font: inherit; padding: 0.3rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
button { cursor: pointer; }
</style>
