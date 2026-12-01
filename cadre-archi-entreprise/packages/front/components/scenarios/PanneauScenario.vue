<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
import { lireErreurApi } from '~/utils/actions'
import {
  couleurStatutScenario, statutsScenarioAtteignables, trimestreCourant, trimestresProposes, type PlacementApi, type VueScenarioApi,
} from '~/utils/scenarios'
import FormulaireScenario from './FormulaireScenario.vue'

/**
 * Un scénario : placements des lots (début et durée en trimestres), bac des lots à placer, alertes calculées par le serveur,
 * soumission, archivage, duplication et proposition d'élection. Aucune règle ici : le serveur annonce ce qui est modifiable
 * (`modifiable`), calcule les périodes et les alertes, et revalide chaque commande. Rien n'est refusé sur le fond : une alerte.
 */
const props = defineProps<{ id: string; depart?: { annee: number; trimestre: number } | undefined }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const api = useApi()
const session = useSession()

const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const vue = ref<VueScenarioApi | undefined>(undefined)
const erreur = ref('')
const info = ref('')
const occupe = ref(false)
const duplication = ref(false)
/** Saisie en cours par lot (placement existant ou lot du bac). */
const saisies = ref<Record<string, { debut: string; duree: number }>>({})

const charger = async (): Promise<void> => {
  try {
    vue.value = await api.lire<VueScenarioApi>(`scenarios/${encodeURIComponent(props.id)}`)
    saisies.value = Object.fromEntries(vue.value.lignes.map((l) => [l.lot, { debut: l.debut, duree: l.duree }]))
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
watch(() => props.id, () => { etat.value = 'chargement'; duplication.value = false; info.value = ''; void charger() })

const trimestres = computed(() => trimestresProposes(props.depart ?? trimestreCourant(), 12, vue.value?.lignes.map((l) => l.debut) ?? []))
const saisie = (cle: string): { debut: string; duree: number } => (saisies.value[cle] ??= { debut: trimestres.value[0] ?? '', duree: 1 })

const dire = (e: unknown): void => {
  const err = lireErreurApi(e)
  const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
  erreur.value = te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
}
const ecrire = async (commande: string, corps: Record<string, unknown>): Promise<boolean> => {
  if (occupe.value) return false
  occupe.value = true
  erreur.value = ''
  info.value = ''
  try {
    await api.ecrire(`commandes/${commande}`, 'POST', corps)
    await charger()
    emit('change')
    return true
  } catch (e) {
    dire(e)
    return false
  } finally {
    occupe.value = false
  }
}
const placer = (cle: string): Promise<boolean> => ecrire('placerLot', { id: props.id, lot: cle, debut: saisie(cle).debut, duree: Number(saisie(cle).duree) })
const retirer = (l: PlacementApi): Promise<boolean> => ecrire('retirerPlacement', { id: props.id, lot: l.lot })
const changerStatut = async (vers: 'brouillon' | 'soumis' | 'archive'): Promise<void> => {
  if (vers === 'archive' && typeof globalThis.window !== 'undefined' && !globalThis.window.confirm(t('scenarios.panneau.confirmer_archive'))) return
  await ecrire('changerStatutScenario', { id: props.id, vers })
}
const proposer = async (): Promise<void> => {
  if (await ecrire('proposerElection', { scenario: props.id })) info.value = t('scenarios.panneau.election_proposee')
}
const duplique = async (id: string): Promise<void> => {
  duplication.value = false
  await navigateTo(`/fiches/${encodeURIComponent(id)}`)
}

const peutProposer = computed(() => session.aRole('architecte') && vue.value !== undefined && ['brouillon', 'soumis'].includes(vue.value.scenario.statut) && vue.value.election === null)
const peutDupliquer = computed(() => session.aRole('architecte', 'porteur'))
const statuts = computed(() => (vue.value?.modifiable === true ? statutsScenarioAtteignables(vue.value.scenario.statut) : []))
const libelleAlerte = (a: { code: string; lot: string }): string => t(`scenarios.alerte.${a.code}`, { lot: a.lot })
const alertesDuLot = (lot: string): readonly string[] => vue.value?.alertes.filter((a) => a.lot === lot).map((a) => a.code) ?? []
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !vue"
    @reessayer="charger"
  />
  <div
    v-else
    class="panneau"
  >
    <Carte :titre="`${vue.scenario.id} · ${vue.scenario.titre}`">
      <div class="entete">
        <Pill
          :couleur="couleurStatutScenario(vue.scenario.statut)"
          :libelle="t(`statut.scenario.${vue.scenario.statut}`)"
        />
        <button
          v-for="s in statuts"
          :key="s"
          type="button"
          :disabled="occupe"
          @click="changerStatut(s)"
        >
          {{ t(`scenarios.panneau.statut_vers.${s}`) }}
        </button>
        <button
          v-if="peutProposer"
          type="button"
          :disabled="occupe"
          @click="proposer"
        >
          {{ t('scenarios.panneau.proposer_election') }}
        </button>
        <button
          v-if="peutDupliquer"
          type="button"
          @click="duplication = true"
        >
          {{ t('scenarios.creer.dupliquer') }}
        </button>
      </div>
      <p
        v-if="vue.election"
        class="note"
      >
        {{ t('scenarios.panneau.election_ouverte', { decision: vue.election.decision, statut: t(`statut.decision.${vue.election.statut}`) }) }}
        <IdLink :id="vue.election.decision" />
      </p>
      <p
        v-if="info"
        class="note"
        role="status"
      >
        {{ info }}
      </p>
      <p
        v-if="vue.plusieursElus"
        class="alerte"
        role="alert"
      >
        {{ t('scenarios.panneau.plusieurs_elus') }}
      </p>
      <p
        v-if="!vue.modifiable"
        class="note"
      >
        {{ t('scenarios.panneau.lecture_seule') }}
      </p>
      <p
        v-if="erreur"
        class="alerte"
        role="alert"
      >
        {{ erreur }}
      </p>
      <FormulaireScenario
        v-if="duplication"
        :portefeuille="vue.scenario.portefeuille"
        :copie-de="vue.scenario.id"
        @fait="duplique"
        @annule="duplication = false"
      />
    </Carte>

    <Carte :titre="t('scenarios.panneau.titre_placements')">
      <p
        v-if="vue.lignes.length === 0"
        class="note"
      >
        {{ t('scenarios.panneau.vide_placements') }}
      </p>
      <div
        v-else
        class="defile"
      >
        <table>
          <thead>
            <tr>
              <th scope="col">
                {{ t('scenarios.panneau.colonne.lot') }}
              </th>
              <th scope="col">
                {{ t('scenarios.panneau.colonne.debut') }}
              </th>
              <th scope="col">
                {{ t('scenarios.panneau.colonne.duree') }}
              </th>
              <th scope="col">
                {{ t('scenarios.panneau.colonne.periode') }}
              </th>
              <th
                v-if="vue.modifiable"
                scope="col"
              >
                {{ t('scenarios.panneau.colonne.actions') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="l in vue.lignes"
              :key="l.lot"
            >
              <th scope="row">
                <IdLink
                  v-if="l.initiative"
                  :id="l.initiative"
                  :titre="l.titreInitiative ?? undefined"
                />
                <code>{{ l.lot }}</code>
                <span class="meta">{{ l.titreLot ?? t('scenarios.panneau.implicite') }}</span>
                <Pill
                  v-for="a in alertesDuLot(l.lot)"
                  :key="a"
                  couleur="attente"
                  :libelle="t(`scenarios.alerte.${a}`, { lot: l.lot })"
                />
              </th>
              <template v-if="vue.modifiable">
                <td>
                  <select
                    v-model="saisie(l.lot).debut"
                    :aria-label="`${t('scenarios.panneau.colonne.debut')} ${l.lot}`"
                  >
                    <option
                      v-for="q in trimestres"
                      :key="q"
                      :value="q"
                    >
                      {{ q }}
                    </option>
                  </select>
                </td>
                <td>
                  <input
                    v-model.number="saisie(l.lot).duree"
                    type="number"
                    min="1"
                    max="40"
                    :aria-label="`${t('scenarios.panneau.colonne.duree')} ${l.lot}`"
                  >
                </td>
              </template>
              <template v-else>
                <td>{{ l.debut }}</td>
                <td>{{ l.duree }}</td>
              </template>
              <td>{{ t('scenarios.panneau.periode_valeur', { debut: l.periode.debut, fin: l.periode.fin }) }}</td>
              <td v-if="vue.modifiable">
                <button
                  type="button"
                  :disabled="occupe"
                  @click="placer(l.lot)"
                >
                  {{ t('scenarios.panneau.enregistrer') }}
                </button>
                <button
                  type="button"
                  :disabled="occupe"
                  @click="retirer(l)"
                >
                  {{ t('scenarios.panneau.retirer') }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </Carte>

    <Carte :titre="t('scenarios.panneau.titre_bac')">
      <p
        v-if="vue.bac.length === 0"
        class="note"
      >
        {{ t('scenarios.panneau.vide_bac') }}
      </p>
      <ul
        v-else
        class="bac"
      >
        <li
          v-for="b in vue.bac"
          :key="b.cle"
        >
          <IdLink
            :id="b.initiative"
            :titre="b.titreInitiative"
          />
          <code>{{ b.cle }}</code>
          <span class="meta">{{ b.titre ?? t('scenarios.panneau.implicite') }}</span>
          <template v-if="vue.modifiable">
            <select
              v-model="saisie(b.cle).debut"
              :aria-label="`${t('scenarios.panneau.choisir_debut')} ${b.cle}`"
            >
              <option
                v-for="q in trimestres"
                :key="q"
                :value="q"
              >
                {{ q }}
              </option>
            </select>
            <input
              v-model.number="saisie(b.cle).duree"
              type="number"
              min="1"
              max="40"
              :aria-label="`${t('scenarios.panneau.colonne.duree')} ${b.cle}`"
            >
            <button
              type="button"
              :disabled="occupe"
              @click="placer(b.cle)"
            >
              {{ t('scenarios.panneau.placer') }}
            </button>
          </template>
        </li>
      </ul>
    </Carte>

    <Carte
      v-if="vue.alertes.length > 0"
      :titre="t('scenarios.panneau.titre_alertes')"
    >
      <ul class="alertes">
        <li
          v-for="(a, i) in vue.alertes"
          :key="`${a.code}-${a.lot}-${String(i)}`"
        >
          {{ libelleAlerte(a) }}
        </li>
      </ul>
    </Carte>
  </div>
</template>

<style scoped>
.panneau { display: grid; gap: 1.25rem; }
.entete { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
.note { margin: 0.75rem 0 0; color: var(--texte-secondaire); }
.alerte { margin: 0.75rem 0 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.meta { margin: 0 0.4rem; color: var(--texte-secondaire); font-size: 0.8125rem; }
.defile { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; }
th, td { text-align: left; padding: 0.5rem 0.6rem; border-bottom: 1px solid var(--bordure); vertical-align: top; }
thead th { color: var(--texte-secondaire); font-weight: 600; }
tbody th { font-weight: 400; }
.bac, .alertes { margin: 0; padding: 0; list-style: none; display: grid; gap: 0.5rem; }
.bac li { display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: center; }
input[type='number'] { width: 4.5rem; }
input, select, button { font: inherit; padding: 0.25rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
button { cursor: pointer; margin-right: 0.3rem; }
</style>
