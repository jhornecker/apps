<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { couleurOccupation, type VueTransverseApi } from '~/utils/capacite'

/**
 * Bande « Ressources transverses » (L5-E01-F06) : pour chaque équipe (architecture, sécurité, data…), l'occupation par trimestre : vert, orange
 * au-delà de 85 %, rouge au-delà de 100 %. Les insights nomment le trimestre et les initiatives. **Aucun calcul ici** : le serveur rend besoins,
 * occupations, niveaux et insights (`GET /capacite/:scenario/transverse`). Les surcharges d'une initiative se saisissent sur place.
 */
const props = defineProps<{ vue: VueTransverseApi; modifiable: boolean; occupe: boolean }>()
const emit = defineEmits<{
  surcharger: [surcharge: { initiative: string; equipe: string; pourcentage: number | null; jours: number | null; justification: string }]
  retirer: [initiative: string, equipe: string]
}>()
const { t, n } = useI18n()
const { echeance } = useFormat()

const libelleEquipe = (code: string): string => props.vue.equipes.find((e) => e.code === code)?.libelle ?? code
const initiatives = computed(() => Object.entries(props.vue.titres).map(([id, titre]) => ({ id, titre })))
const saisie = ref({ initiative: '', equipe: '', valeur: '', justification: '' })
const mode = computed(() => props.vue.equipes.find((e) => e.code === saisie.value.equipe)?.mode ?? 'pourcentage')
const valide = computed(() => saisie.value.initiative !== '' && saisie.value.equipe !== '' && saisie.value.valeur !== '' && Number.isFinite(Number(saisie.value.valeur)) && Number(saisie.value.valeur) >= 0)
const envoyer = (): void => {
  if (!valide.value) return
  const v = Number(saisie.value.valeur)
  emit('surcharger', { initiative: saisie.value.initiative, equipe: saisie.value.equipe, pourcentage: mode.value === 'pourcentage' ? v : null, jours: mode.value === 'forfait' ? v : null, justification: saisie.value.justification.trim() })
  saisie.value = { initiative: '', equipe: '', valeur: '', justification: '' }
}
const texteAlerte = (a: VueTransverseApi['alertes'][number]): string =>
  t(`capacite.transverse.alerte.${a.code}`, { initiative: a.initiative, equipe: a.equipe === null ? '' : libelleEquipe(a.equipe) })
</script>

<template>
  <div class="transverse">
    <Carte :titre="t('capacite.transverse.titre')">
      <p class="aide">
        {{ t('capacite.transverse.aide') }}
      </p>
      <EtatVide
        v-if="vue.equipes.length === 0"
        :titre="t('capacite.transverse.aucune_titre')"
        :texte="t('capacite.transverse.aucune')"
      />
      <template v-else>
        <p class="legende">
          {{ t('capacite.transverse.legende') }}
        </p>
        <div class="defilement">
          <table class="bande">
            <thead>
              <tr>
                <th scope="col">
                  {{ t('capacite.transverse.equipe') }}
                </th>
                <th
                  v-for="q in vue.trimestres"
                  :key="q"
                  scope="col"
                >
                  {{ echeance(q) }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="e in vue.equipes"
                :key="e.code"
              >
                <th scope="row">
                  {{ e.libelle ?? e.code }}
                  <span class="note">{{ t('capacite.transverse.capacite', { jours: n(e.capaciteJTrimestre) }) }} · {{ t(`capacite.transverse.mode_${e.mode}`) }}</span>
                </th>
                <td
                  v-for="c in e.trimestres"
                  :key="c.trimestre"
                  :class="`niveau-${c.niveau}`"
                  :title="c.contributions.map((x) => `${x.initiative} : ${n(x.jours, 'decimal')} j`).join(' · ')"
                >
                  <Pill
                    :libelle="c.occupation === null ? t('capacite.tailles.aucune') : t('capacite.transverse.occupation', { pourcentage: n(Math.round(c.occupation * 100)) })"
                    :couleur="couleurOccupation(c.niveau)"
                  />
                  <span class="jours">{{ t('capacite.transverse.cellule', { jours: n(c.besoin, 'decimal'), capacite: n(c.capacite) }) }}</span>
                  <span class="sr-only">{{ t(`capacite.transverse.niveau.${c.niveau}`) }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </Carte>

    <Carte :titre="t('capacite.transverse.insights')">
      <EtatVide
        v-if="vue.insights.length === 0"
        :texte="t('capacite.transverse.aucune_tension')"
      />
      <ul
        v-else
        class="insights"
      >
        <li
          v-for="i in vue.insights"
          :key="`${i.equipe}-${i.trimestre}`"
          :class="`insight-${i.niveau}`"
        >
          {{ t('capacite.transverse.insight', { trimestre: echeance(i.trimestre), equipe: libelleEquipe(i.equipe), pourcentage: n(i.pourcentage), nombre: i.demarrent }) }}
          <span class="en-cause">{{ t('capacite.transverse.insight_en_cause') }}
            <IdLink
              v-for="id in i.initiatives"
              :id="id"
              :key="id"
              :titre="vue.titres[id]"
            />
          </span>
        </li>
      </ul>
      <template v-if="vue.alertes.length > 0">
        <h3>{{ t('capacite.transverse.alertes') }}</h3>
        <ul class="alertes">
          <li
            v-for="a in vue.alertes"
            :key="`${a.code}-${a.initiative}-${a.equipe ?? ''}`"
          >
            {{ texteAlerte(a) }}
          </li>
        </ul>
      </template>
    </Carte>

    <Carte :titre="t('capacite.transverse.surcharges.titre')">
      <p class="aide">
        {{ t('capacite.transverse.surcharges.aide') }}
      </p>
      <EtatVide
        v-if="vue.surcharges.length === 0"
        :texte="t('capacite.transverse.surcharges.vide')"
      />
      <ul
        v-else
        class="liste-surcharges"
      >
        <li
          v-for="s in vue.surcharges"
          :key="`${s.initiative}-${s.equipe}`"
        >
          <IdLink
            :id="s.initiative"
            :titre="vue.titres[s.initiative]"
          />
          · {{ libelleEquipe(s.equipe) }} : {{ s.pourcentage !== null ? `${n(s.pourcentage)} %` : `${n(s.jours ?? 0)} j` }}
          <span class="note">{{ s.justification === '' ? t('capacite.transverse.surcharges.sans_justification') : s.justification }}</span>
          <button
            v-if="modifiable"
            type="button"
            class="lien"
            :disabled="occupe"
            @click="emit('retirer', s.initiative, s.equipe)"
          >
            {{ t('capacite.transverse.surcharges.retirer', { equipe: libelleEquipe(s.equipe), initiative: s.initiative }) }}
          </button>
        </li>
      </ul>
      <form
        v-if="modifiable && vue.equipes.length > 0"
        class="formulaire"
        @submit.prevent="envoyer"
      >
        <label>{{ t('capacite.transverse.surcharges.initiative') }}
          <select v-model="saisie.initiative">
            <option value="">{{ t('capacite.transverse.surcharges.choisir') }}</option>
            <option
              v-for="i in initiatives"
              :key="i.id"
              :value="i.id"
            >{{ i.id }} · {{ i.titre }}</option>
          </select>
        </label>
        <label>{{ t('capacite.transverse.surcharges.equipe') }}
          <select v-model="saisie.equipe">
            <option value="">{{ t('capacite.transverse.surcharges.choisir') }}</option>
            <option
              v-for="e in vue.equipes"
              :key="e.code"
              :value="e.code"
            >{{ e.libelle ?? e.code }}</option>
          </select>
        </label>
        <label>{{ mode === 'forfait' ? t('capacite.transverse.surcharges.jours') : t('capacite.transverse.surcharges.pourcentage') }}<input
          v-model="saisie.valeur"
          type="number"
          min="0"
        ></label>
        <label>{{ t('capacite.transverse.surcharges.justification') }}<input
          v-model="saisie.justification"
          type="text"
          maxlength="300"
        ></label>
        <button
          type="submit"
          :disabled="!valide || occupe"
        >
          {{ t('capacite.transverse.surcharges.valider') }}
        </button>
      </form>
    </Carte>
  </div>
</template>

<style scoped>
.transverse { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
.aide, .legende { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.legende { font-size: 0.8125rem; }
.defilement { overflow-x: auto; }
.bande { width: 100%; border-collapse: collapse; }
.bande th, .bande td { text-align: left; padding: 0.5rem 0.6rem; border-bottom: 1px solid var(--bordure); vertical-align: top; }
.bande thead th { font-size: 0.8125rem; color: var(--texte-secondaire); white-space: nowrap; }
.bande td { min-width: 6.5rem; position: relative; }
.note { display: block; font-size: 0.75rem; color: var(--texte-secondaire); font-weight: 400; }
.jours { display: block; font-size: 0.75rem; color: var(--texte-secondaire); margin-top: 0.2rem; }
.insights li, .liste-surcharges li { overflow-wrap: anywhere; }
.insights, .alertes, .liste-surcharges { margin: 0; padding-left: 1.2rem; display: grid; gap: 0.5rem; }
.insight-rouge { color: var(--statut-ecart); }
.insight-orange { color: var(--statut-attente); }
.en-cause { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.4rem 1.2rem; color: var(--texte-secondaire); font-size: 0.8125rem; }
h3 { margin: 1rem 0 0.4rem; font-size: 0.9rem; }
.formulaire { display: grid; grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr)); gap: 0.75rem; margin-top: 1rem; align-items: end; }
.formulaire label { display: grid; gap: 0.25rem; font-size: 0.875rem; }
.formulaire input, .formulaire select { font: inherit; padding: 0.3rem 0.4rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); color: var(--texte); }
.lien { background: none; border: none; color: var(--couleur-accent); cursor: pointer; text-decoration: underline; font: inherit; margin-left: 0.5rem; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
</style>
