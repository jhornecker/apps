<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { couleurVerdict, type CapaciteScenarioApi } from '~/utils/capacite'

/**
 * Verdict « ça rentre ? » (L5-E01-F03) d'un scénario : état par trimestre, propositions nommées, confiance moyenne, besoin de recrutement,
 * projection de coût et squads du scénario. **Aucun calcul ici** : tout vient de `GET /capacite/:scenario` (calcul du domaine, testé).
 * Les squads se gèrent sur place (`ajouterSquadScenario`, `retirerSquadScenario`) quand le scénario est modifiable.
 */
const props = defineProps<{ capacite: CapaciteScenarioApi; modifiable: boolean; occupe: boolean; portefeuilles: readonly { code: string; libelle: string }[] }>()
const emit = defineEmits<{
  ajouterSquad: [squad: { code: string; debut: string; fin: string; pretePar: string | null; decision: string | null }]
  retirerSquad: [code: string]
}>()
const { t, n } = useI18n()
const { echeance } = useFormat()

const vue = computed(() => props.capacite.vue)
const ajout = ref(false)
const saisie = ref({ code: '', debut: '', fin: '', pretePar: '', decision: '' })
const valide = computed(() => /^[A-Za-z][A-Za-z0-9_-]{0,19}$/.test(saisie.value.code) && /^\d{4}-(0[1-9]|1[0-2])$/.test(saisie.value.debut) && /^\d{4}-(0[1-9]|1[0-2])$/.test(saisie.value.fin))
const envoyer = (): void => {
  if (!valide.value) return
  emit('ajouterSquad', {
    code: saisie.value.code, debut: saisie.value.debut, fin: saisie.value.fin,
    pretePar: saisie.value.pretePar === '' ? null : saisie.value.pretePar, decision: saisie.value.decision.trim() === '' ? null : saisie.value.decision.trim(),
  })
  ajout.value = false
  saisie.value = { code: '', debut: '', fin: '', pretePar: '', decision: '' }
}
const maxBesoin = computed(() => Math.max(1, ...vue.value.trimestres.map((x) => Math.max(x.besoin, x.capaciteEtendue))))
const alerteTexte = (code: string, objet: string | null, nombre?: number): string => t(`capacite.verdict.alerte.${code}`, { objet: objet ?? '', nombre: nombre ?? 0 })
const libelleTrimestres = (liste: readonly string[]): string => liste.map((x) => echeance(x)).join(', ')
</script>

<template>
  <div class="verdict">
    <Carte :titre="t('capacite.verdict.titre')">
      <p class="aide">
        {{ t('capacite.verdict.aide') }}
      </p>
      <p class="global">
        <span>{{ t('capacite.verdict.global') }}</span>
        <Pill
          :libelle="t(`capacite.verdict.etat.${vue.verdict}`)"
          :couleur="couleurVerdict(vue.verdict)"
        />
        <span
          v-if="capacite.hypothetique"
          class="hypothese"
          role="status"
        >{{ t('capacite.sable.actif') }}</span>
      </p>
      <p class="confiance">
        <template v-if="vue.confiance.moyenne !== null">
          {{ t('capacite.verdict.confiance', { niveau: t(`code.confiance.${vue.confiance.niveau ?? 'moyenne'}`), moyenne: n(vue.confiance.moyenne, 'decimal') }) }}
        </template>
        <template v-else>
          {{ t('capacite.verdict.confiance_inconnue') }}
        </template>
        <span v-if="vue.confiance.sansConfiance > 0"> · {{ t('capacite.verdict.sans_confiance', { nombre: vue.confiance.sansConfiance }) }}</span>
      </p>
      <ul
        v-if="vue.alertes.length > 0"
        class="alertes"
      >
        <li
          v-for="a in vue.alertes"
          :key="`${a.code}-${a.objet ?? ''}`"
        >
          {{ alerteTexte(a.code, a.objet, a.nombre) }}
        </li>
      </ul>
      <div class="defilement">
        <table class="tableau">
          <thead>
            <tr>
              <th scope="col">
                {{ t('capacite.verdict.trimestre') }}
              </th>
              <th scope="col">
                {{ t('capacite.verdict.besoin') }}
              </th>
              <th scope="col">
                {{ t('capacite.verdict.occupation') }}
              </th>
              <th scope="col">
                {{ t('capacite.verdict.nominal') }}
              </th>
              <th scope="col">
                {{ t('capacite.verdict.etendue') }}
              </th>
              <th scope="col">
                {{ t('capacite.verdict.col_squads') }}
              </th>
              <th scope="col">
                {{ t('capacite.verdict.renfort') }}
              </th>
              <th scope="col">
                {{ t('capacite.verdict.excedent') }}
              </th>
              <th scope="col">
                {{ t('capacite.verdict.global') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="x in vue.trimestres"
              :key="x.trimestre"
              :class="`etat-${x.etat}`"
            >
              <th scope="row">
                {{ echeance(x.trimestre) }}
              </th>
              <td>
                {{ n(x.besoin, 'decimal') }}
                <meter
                  min="0"
                  :max="maxBesoin"
                  :value="x.besoin"
                  :aria-label="`${t('capacite.verdict.besoin')} ${echeance(x.trimestre)}`"
                />
              </td>
              <td>{{ x.occupation === null ? t('capacite.tailles.aucune') : n(x.occupation, 'pourcentage') }}</td>
              <td>{{ n(x.capaciteNominale, 'decimal') }}</td>
              <td>{{ n(x.capaciteEtendue, 'decimal') }}</td>
              <td>{{ n(x.squads, 'decimal') }}</td>
              <td>{{ x.renfort > 0 ? n(x.renfort, 'decimal') : t('capacite.tailles.aucune') }}</td>
              <td>{{ x.excedent > 0 ? n(x.excedent, 'decimal') : t('capacite.tailles.aucune') }}</td>
              <td>
                <Pill
                  :libelle="t(`capacite.verdict.etat_court.${x.etat}`)"
                  :couleur="couleurVerdict(x.etat)"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p
        v-if="vue.nonChiffres.length > 0"
        class="note"
      >
        {{ t('capacite.verdict.non_chiffres', { nombre: vue.nonChiffres.length }) }}
      </p>
      <p
        v-if="vue.aPlacer.length > 0"
        class="note"
      >
        {{ t('capacite.verdict.a_placer', { nombre: vue.aPlacer.length }) }}
      </p>
    </Carte>

    <Carte :titre="t('capacite.verdict.propositions.titre')">
      <EtatVide
        v-if="vue.propositions.length === 0"
        :texte="t('capacite.verdict.propositions.aucune')"
      />
      <ol
        v-else
        class="propositions"
      >
        <li
          v-for="p in vue.propositions"
          :key="p.type"
        >
          <strong v-if="p.type === 'ajouter_squad'">{{ t('capacite.verdict.propositions.ajouter_squad', { nombre: p.squads?.nombre ?? 1, debut: echeance(p.squads?.debut ?? '') }) }}</strong>
          <strong v-else>{{ t(`capacite.verdict.propositions.${p.type}`) }}</strong>
          <span class="trimestres">{{ t('capacite.verdict.propositions.trimestres', { liste: libelleTrimestres(p.trimestres) }) }}</span>
          <ul v-if="p.cibles.length > 0">
            <li
              v-for="c in p.cibles"
              :key="c.initiative"
            >
              <IdLink
                :id="c.initiative"
                :titre="c.titre"
              />
            </li>
          </ul>
        </li>
      </ol>
    </Carte>

    <Carte :titre="t('capacite.verdict.recrutement.titre')">
      <p class="aide">
        {{ t('capacite.verdict.recrutement.aide') }}
      </p>
      <EtatVide
        v-if="vue.recrutement.totalSquads === 0 && vue.recrutement.renforts.length === 0"
        :texte="t('capacite.verdict.recrutement.aucun')"
      />
      <template v-else>
        <h3 v-if="vue.recrutement.squads.length > 0">
          {{ t('capacite.verdict.recrutement.squads') }}
        </h3>
        <ul>
          <li
            v-for="s in vue.recrutement.squads"
            :key="s.debut"
          >
            {{ t('capacite.verdict.recrutement.squad_ligne', { nombre: s.nombre, debut: echeance(s.debut), annee: s.annee }) }}
          </li>
        </ul>
        <h3 v-if="vue.recrutement.renforts.length > 0">
          {{ t('capacite.verdict.recrutement.renforts') }}
        </h3>
        <ul>
          <li
            v-for="r in vue.recrutement.renforts"
            :key="r.trimestre"
          >
            {{ echeance(r.trimestre) }} : {{ t('capacite.verdict.recrutement.renfort_ligne', { personnes: r.personnes, profil: r.profil }) }}
          </li>
        </ul>
        <p v-if="vue.recrutement.picRenforts > 0">
          {{ t('capacite.verdict.recrutement.pic', { personnes: vue.recrutement.picRenforts }) }}
        </p>
      </template>
    </Carte>

    <Carte :titre="t('capacite.verdict.cout.titre')">
      <p class="aide">
        {{ t('capacite.verdict.cout.aide') }}
      </p>
      <dl class="totaux">
        <div><dt>{{ t('capacite.verdict.cout.existantes') }}</dt><dd>{{ n(vue.cout.total.existantes, 'montant') }}</dd></div>
        <div><dt>{{ t('capacite.verdict.cout.extensions') }}</dt><dd>{{ n(vue.cout.total.extensions, 'montant') }}</dd></div>
        <div><dt>{{ t('capacite.verdict.cout.nouvelles') }}</dt><dd>{{ n(vue.cout.total.nouvelles, 'montant') }}</dd></div>
        <div class="total">
          <dt>{{ t('capacite.verdict.cout.total') }}</dt><dd>{{ n(vue.cout.total.total, 'montant') }}</dd>
        </div>
      </dl>
      <p
        v-if="vue.cout.engagementNouvelles > 0"
        class="note"
      >
        {{ t('capacite.verdict.cout.engagement', { montant: n(vue.cout.engagementNouvelles, 'montant') }) }}
      </p>
    </Carte>

    <Carte :titre="t('capacite.verdict.squads.titre')">
      <template #action>
        <BoutonPlus
          v-if="modifiable"
          :libelle="t('capacite.verdict.squads.ajouter')"
          @click="ajout = true"
        />
      </template>
      <p class="aide">
        {{ t('capacite.verdict.squads.aide') }}
      </p>
      <p
        v-if="!modifiable"
        class="note"
      >
        {{ t('capacite.verdict.squads.non_modifiable') }}
      </p>
      <form
        v-if="ajout"
        class="formulaire"
        @submit.prevent="envoyer"
      >
        <label>{{ t('capacite.verdict.squads.form_code') }}<input
          v-model="saisie.code"
          type="text"
          maxlength="20"
          required
        ></label>
        <label>{{ t('capacite.verdict.squads.form_debut') }}<input
          v-model="saisie.debut"
          type="month"
          required
        ></label>
        <label>{{ t('capacite.verdict.squads.form_fin') }}<input
          v-model="saisie.fin"
          type="month"
          required
        ></label>
        <label>{{ t('capacite.verdict.squads.form_prete') }}
          <select v-model="saisie.pretePar">
            <option value="">{{ t('capacite.verdict.squads.aucune_pret') }}</option>
            <option
              v-for="p in portefeuilles"
              :key="p.code"
              :value="p.code"
            >{{ p.libelle }}</option>
          </select>
        </label>
        <label>{{ t('capacite.verdict.squads.form_decision') }}<input
          v-model="saisie.decision"
          type="text"
          maxlength="12"
        ></label>
        <div class="gestes">
          <button
            type="submit"
            :disabled="!valide || occupe"
          >
            {{ t('capacite.verdict.squads.valider') }}
          </button>
          <button
            type="button"
            @click="ajout = false"
          >
            {{ t('capacite.verdict.squads.annuler') }}
          </button>
        </div>
      </form>
      <EtatVide
        v-if="vue.squads.length === 0"
        :texte="t('capacite.verdict.squads.vide')"
      />
      <div
        v-else
        class="defilement"
      >
        <table class="tableau">
          <thead>
            <tr>
              <th scope="col">
                {{ t('capacite.verdict.squads.code') }}
              </th>
              <th scope="col">
                {{ t('capacite.verdict.squads.debut') }}
              </th>
              <th scope="col">
                {{ t('capacite.verdict.squads.fin') }}
              </th>
              <th scope="col">
                {{ t('capacite.verdict.squads.fin_effective') }}
              </th>
              <th scope="col">
                {{ t('capacite.verdict.squads.etat') }}
              </th>
              <th scope="col">
                {{ t('capacite.verdict.squads.emprunt') }}
              </th>
              <th scope="col">
                {{ t('capacite.verdict.squads.decision') }}
              </th>
              <th scope="col" />
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="s in vue.squads"
              :key="s.code"
            >
              <th scope="row">
                {{ s.code }}
              </th>
              <td>{{ s.debut }}</td>
              <td>{{ s.fin }}</td>
              <td>{{ s.finEffective }}</td>
              <td>
                <Pill
                  :libelle="t(`capacite.verdict.squads.${s.etat}`)"
                  :couleur="s.etat === 'engagee' ? 'conforme' : 'attente'"
                />
                <span
                  v-if="s.liberable !== null"
                  class="note"
                > {{ t('capacite.verdict.squads.liberable', { trimestre: echeance(s.liberable) }) }}</span>
              </td>
              <td>{{ s.pretePar ?? t('capacite.tailles.aucune') }}</td>
              <td>
                <IdLink
                  v-if="s.decision !== null"
                  :id="s.decision"
                />
                <span v-else>{{ t('capacite.tailles.aucune') }}</span>
              </td>
              <td>
                <button
                  v-if="modifiable"
                  type="button"
                  class="lien"
                  :disabled="occupe"
                  @click="emit('retirerSquad', s.code)"
                >
                  {{ t('capacite.verdict.squads.retirer', { code: s.code }) }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </Carte>
  </div>
</template>

<style scoped>
.verdict { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.global { display: flex; align-items: center; gap: 0.75rem; margin: 0 0 0.5rem; font-weight: 600; flex-wrap: wrap; }
.hypothese { color: var(--statut-attente); font-weight: 600; }
.confiance, .note { margin: 0.25rem 0; color: var(--texte-secondaire); font-size: 0.875rem; }
.alertes { margin: 0.5rem 0; padding-left: 1.2rem; color: var(--statut-attente); }
.defilement { overflow-x: auto; }
.tableau { width: 100%; border-collapse: collapse; }
.tableau th, .tableau td { text-align: left; padding: 0.4rem 0.6rem; border-bottom: 1px solid var(--bordure); vertical-align: middle; white-space: nowrap; }
.tableau thead th { font-size: 0.8125rem; color: var(--texte-secondaire); }
meter { width: 5rem; height: 0.6rem; margin-left: 0.4rem; vertical-align: middle; }
.propositions { margin: 0; padding-left: 1.2rem; display: grid; gap: 0.6rem; }
.trimestres { display: block; color: var(--texte-secondaire); font-size: 0.8125rem; }
h3 { margin: 0.75rem 0 0.3rem; font-size: 0.9rem; }
.totaux { display: grid; grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr)); gap: 0.6rem 1.5rem; margin: 0; }
.totaux div { display: flex; justify-content: space-between; border-bottom: 1px solid var(--bordure); padding-bottom: 0.3rem; gap: 1rem; }
.totaux dt { color: var(--texte-secondaire); }
.totaux dd { margin: 0; font-weight: 600; }
.totaux .total dd { color: var(--couleur-accent); }
.formulaire { display: grid; grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr)); gap: 0.75rem; margin-bottom: 1rem; padding: 0.75rem; background: var(--surface-douce); border-radius: var(--rayon); }
.formulaire label { display: grid; gap: 0.25rem; font-size: 0.875rem; }
.formulaire input, .formulaire select { font: inherit; padding: 0.3rem 0.4rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); color: var(--texte); }
.gestes { display: flex; gap: 0.5rem; align-items: end; }
.lien { background: none; border: none; color: var(--couleur-accent); cursor: pointer; text-decoration: underline; font: inherit; }
</style>
