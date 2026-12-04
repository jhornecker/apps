<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
import { lireErreurApi } from '~/utils/actions'
import { couleurEtatRoadmap, ecartSigne, selectionEnCorps, selectionEnRequete, type ComparaisonApi, type ResumeClicheApi } from '~/utils/scenarios'

/**
 * Clichés : figer la roadmap affichée avec un motif (architecte), lister, comparer à la roadmap d'aujourd'hui (ce qui a glissé,
 * apparu, disparu). Un cliché ne se modifie jamais : aucune action de modification ni de suppression n'existe. Les écarts et l'état
 * sont calculés par le serveur.
 */
const props = defineProps<{ choix: Readonly<Record<string, string>>; composition: string }>()
const { t, te } = useI18n()
const api = useApi()
const session = useSession()
const { active } = useExtensions()
const { libelle } = useParametrage()

const cliches = ref<readonly ResumeClicheApi[]>([])
const motif = ref('')
const message = ref('')
const erreur = ref('')
const occupe = ref(false)
const comparaison = ref<ComparaisonApi | undefined>(undefined)

const charger = async (): Promise<void> => {
  try {
    cliches.value = await api.lire<ResumeClicheApi[]>('cliches')
  } catch {
    cliches.value = []
  }
}
onMounted(charger)

const dire = (e: unknown): void => {
  const err = lireErreurApi(e)
  const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
  erreur.value = te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
}
const peutFiger = computed(() => session.aRole('architecte'))
const figer = async (): Promise<void> => {
  if (occupe.value) return
  erreur.value = ''
  message.value = ''
  if (motif.value.trim() === '') {
    erreur.value = t('erreur.detail.motif_requis')
    return
  }
  occupe.value = true
  try {
    const corpsDe = () => {
      if (props.composition !== '') return { composition: props.composition }
      if (selectionEnCorps(props.choix).length > 0) return { selection: selectionEnCorps(props.choix) }
      return {}
    }
    const corps = corpsDe()
    const cree = await api.ecrire<{ id: string }>('commandes/creerCliche', 'POST', { motif: motif.value.trim(), ...corps })
    message.value = t('scenarios.cliche.figee', { id: cree.id })
    motif.value = ''
    await charger()
  } catch (e) {
    dire(e)
  } finally {
    occupe.value = false
  }
}
const comparer = async (id: string): Promise<void> => {
  erreur.value = ''
  const parametresDe = (): string => {
    if (props.composition !== '') return `&composition=${encodeURIComponent(props.composition)}`
    if (Object.values(props.choix).some((v) => v !== '')) return `&selection=${encodeURIComponent(selectionEnRequete(props.choix))}`
    return ''
  }
  const chemin = parametresDe()
  try {
    comparaison.value = await api.lire<ComparaisonApi>(`cliches/${encodeURIComponent(id)}/comparaison?${chemin.slice(1)}`)
  } catch (e) {
    dire(e)
  }
}
const periode = (p: { debut: string; fin: string }): string => t('scenarios.panneau.periode_valeur', p)
</script>

<template>
  <Carte :titre="t('scenarios.cliche.titre')">
    <p class="note">
      {{ t('scenarios.cliche.intro') }}
    </p>
    <form
      v-if="peutFiger"
      class="figer"
      :aria-label="t('scenarios.cliche.figer_titre')"
      @submit.prevent="figer"
    >
      <label>
        {{ t('scenarios.cliche.motif') }}
        <input
          v-model="motif"
          type="text"
          maxlength="500"
        >
      </label>
      <button
        type="submit"
        :disabled="occupe"
      >
        {{ t('scenarios.cliche.figer') }}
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
    <p
      v-if="cliches.length === 0"
      class="note"
    >
      {{ t('scenarios.cliche.liste_vide') }}
    </p>
    <div
      v-else
      class="defile"
    >
      <table class="tableau-lisible">
        <thead>
          <tr>
            <th scope="col">
              {{ t('scenarios.cliche.colonne.id') }}
            </th>
            <th scope="col">
              {{ t('scenarios.cliche.colonne.date') }}
            </th>
            <th scope="col">
              {{ t('scenarios.cliche.colonne.auteur') }}
            </th>
            <th scope="col">
              {{ t('scenarios.cliche.colonne.motif') }}
            </th>
            <th scope="col">
              {{ t('scenarios.cliche.colonne.etat') }}
            </th>
            <th scope="col">
              {{ t('scenarios.cliche.colonne.actions') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="c in cliches"
            :key="c.id"
          >
            <th scope="row">
              <code>{{ c.id }}</code>
              <template v-if="active('budget')">
                <Pill
                  v-if="c.officiel === true"
                  class="pastille"
                  :libelle="t('budget.snapshot.pastille.officiel')"
                  couleur="derogation"
                  data-testid="pastille-officiel"
                />
                <Pill
                  v-if="c.nature !== undefined && c.nature !== 'manuel'"
                  class="pastille"
                  :libelle="t('budget.snapshot.pastille.auto')"
                  couleur="brouillon"
                  data-testid="pastille-auto"
                />
                <Pill
                  v-if="c.acte"
                  class="pastille"
                  :libelle="t('budget.snapshot.pastille.acte', { decision: c.acte.decision })"
                  couleur="conforme"
                  data-testid="pastille-acte"
                />
              </template>
            </th>
            <td>{{ c.date }}</td>
            <td>{{ c.auteur }}</td>
            <td>{{ c.motif }}</td>
            <td>
              <Pill
                :couleur="couleurEtatRoadmap(c.etat)"
                :libelle="t(`scenarios.etat.${c.etat}`)"
              />
            </td>
            <td>
              <button
                type="button"
                :aria-label="`${t('scenarios.cliche.comparer')} : ${c.id}`"
                @click="comparer(c.id)"
              >
                {{ t('scenarios.cliche.comparer') }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <section
      v-if="comparaison"
      class="comparaison"
      :aria-label="t('scenarios.cliche.comparaison_titre', { id: comparaison.cliche.id })"
    >
      <h3>{{ t('scenarios.cliche.comparaison_titre', { id: comparaison.cliche.id }) }}</h3>
      <p class="note">
        {{ t('scenarios.cliche.etat_change', { avant: t(`scenarios.etat.${comparaison.comparaison.etat.avant}`), apres: t(`scenarios.etat.${comparaison.comparaison.etat.apres}`) }) }}
        · {{ t('scenarios.cliche.inchanges', { n: comparaison.comparaison.inchanges }) }}
      </p>
      <h4>{{ t('scenarios.cliche.glisses') }}</h4>
      <p
        v-if="comparaison.comparaison.glisses.length === 0"
        class="note"
      >
        {{ t('scenarios.cliche.aucun') }}
      </p>
      <ul
        v-else
        class="glisses"
      >
        <li
          v-for="g in comparaison.comparaison.glisses"
          :key="g.lot"
        >
          {{ t('scenarios.cliche.ligne_glisse', { lot: g.lot, avant: periode(g.avant), apres: periode(g.apres), ecart: t('scenarios.cliche.ecart_trimestres', { n: ecartSigne(g.ecartDebut) }) }) }}
        </li>
      </ul>
      <h4>{{ t('scenarios.cliche.apparus') }}</h4>
      <p
        v-if="comparaison.comparaison.apparus.length === 0"
        class="note"
      >
        {{ t('scenarios.cliche.aucun') }}
      </p>
      <ul
        v-else
        class="apparus"
      >
        <li
          v-for="l in comparaison.comparaison.apparus"
          :key="l.lot"
        >
          {{ t('scenarios.cliche.ligne_placement', { lot: l.lot, portefeuille: libelle(l.portefeuille), debut: l.debut, fin: l.fin }) }}
        </li>
      </ul>
      <h4>{{ t('scenarios.cliche.disparus') }}</h4>
      <p
        v-if="comparaison.comparaison.disparus.length === 0"
        class="note"
      >
        {{ t('scenarios.cliche.aucun') }}
      </p>
      <ul
        v-else
        class="disparus"
      >
        <li
          v-for="l in comparaison.comparaison.disparus"
          :key="l.lot"
        >
          {{ t('scenarios.cliche.ligne_placement', { lot: l.lot, portefeuille: libelle(l.portefeuille), debut: l.debut, fin: l.fin }) }}
        </li>
      </ul>
    </section>
  </Carte>
</template>

<style scoped>
.note { margin: 0.75rem 0 0; color: var(--texte-secondaire); }
.alerte { margin: 0.75rem 0 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.figer { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: end; margin: 0.75rem 0; }
label { display: grid; gap: 0.25rem; color: var(--texte-secondaire); min-width: 18rem; }
input, button { font: inherit; padding: 0.3rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
button { cursor: pointer; }
.defile { overflow-x: auto; margin-top: 0.75rem; }
.pastille { margin-left: 0.4rem; }
.comparaison { margin-top: 1.25rem; }
.glisses, .apparus, .disparus { margin: 0; padding-left: 1.25rem; display: grid; gap: 0.25rem; }
h3, h4 { margin: 0.75rem 0 0.25rem; }
</style>
