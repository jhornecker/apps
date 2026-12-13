<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import PastillesDepliables, { type PastilleDepliable } from './PastillesDepliables.vue'
import VoletBudgetRevue from '~/components/validation/VoletBudgetRevue.vue'
import IdLink from '~/components/socle/IdLink.vue'
import { codeLot, dejaValidePorteA, demandePorteB, kEuros, perimetres } from '~/utils/revue-engagement-simulee'
import { nomAffiche } from '~/utils/personnes'
import type { FicheVue } from '~/utils/fiches/types'
import type { ValidationApi } from '~/utils/validation'

/**
 * Fiche d'une décision de porte dans le nouveau modèle (UX-E21, R1) : un titre qui dit sur quoi elle porte, quatre cases (porte sur, séance, décideur,
 * dossier), ce qui est demandé, les options présentées et le document de la décision, le volet « Validation budgétaire », le panneau « Rendre la
 * décision » sur place, puis « Ce que touche la décision ». SIMULÉ : les options, le document unique, le panneau et les montants ne sont pas dans le
 * serveur (la LLD n'a ni options ni document lié) ; rien n'est écrit, la décision rendue ne vit que dans l'écran.
 */
const props = defineProps<{ fiche: FicheVue }>()
const { t, te } = useI18n()
const api = useApiObjets()
const { date: formaterDate } = useFormat()

const lienPorte = computed(() => (Array.isArray(props.fiche.brut['liens']) ? (props.fiche.brut['liens'] as { type: string; cible: string; porte?: string }[]).find((l) => l.type === 'franchit') : undefined))
const idInitiative = computed(() => lienPorte.value?.cible ?? '')
const porteCode = computed(() => lienPorte.value?.porte ?? 'b')
const initiative = ref<Record<string, unknown> | null>(null)
const validation = ref<ValidationApi | null>(null)
const charger = async (): Promise<void> => {
  if (idInitiative.value === '') return
  try { initiative.value = (await api.lireFiche({ id: idInitiative.value })).objet } catch { initiative.value = null }
  try { validation.value = await api.lireValidation({ id: idInitiative.value }) } catch { validation.value = null }
}
onMounted(charger)
watch(() => props.fiche.id, charger)

const tranchee = computed(() => props.fiche.statut !== 'brouillon' && props.fiche.statut !== 'soumise')
const build = computed(() => {
  const v = initiative.value?.['valeur'] as { cout?: { build?: number } } | undefined
  return typeof v?.cout?.build === 'number' ? v.cout.build : 0
})
const lots = computed(() => (Array.isArray(initiative.value?.['lots']) ? (initiative.value?.['lots'] as { id: string }[]).map((l) => l.id) : []))
const debut = computed(() => (typeof initiative.value?.['dateSouhaitee'] === 'string' ? initiative.value['dateSouhaitee'] : ''))
const porte = computed(() => validation.value?.portes.find((p) => p.code === porteCode.value))
const decideur = computed(() => {
  const d = typeof props.fiche.brut['decideur'] === 'string' ? props.fiche.brut['decideur'] : null
  // Le décideur d'une porte proposée est l'instance (code), pas encore une personne : on affiche le nom de l'instance.
  return d !== null && props.fiche.noms?.[d] === undefined && te(`validation.porte.instance.${d}`) ? t(`validation.porte.instance.${d}`) : nomAffiche(props.fiche.noms, d)
})
const seance = computed(() => porte.value?.prevue ?? (typeof props.fiche.brut['dateDecision'] === 'string' ? props.fiche.brut['dateDecision'] : null))
const joursRestants = computed(() => (seance.value === null ? null : Math.max(0, Math.round((new Date(seance.value).getTime() - new Date().getTime()) / 86_400_000))))
const libellesLots = computed(() => perimetres(lots.value))
const perimetreCourt = computed(() => {
  const p = libellesLots.value.at(libellesLots.value.length <= 2 ? -1 : -2)
  return p === undefined || p.libelle === 'toute' ? '' : p.libelle
})
const periodeLots = computed(() => (perimetreCourt.value === '' ? t('revue.budget.toute') : perimetreCourt.value))
const montantDemande = computed(() => (porteCode.value === 'a' ? dejaValidePorteA(build.value) : demandePorteB(build.value)))

/** Options présentées (SIMULÉ : le serveur n'a pas d'options) : deux options par défaut, la première recommandée. */
const options = ref<{ titre: string; detail: string }[]>([])
const initOptions = (): void => {
  if (options.value.length > 0 || build.value === 0) return
  options.value = [
    { titre: t('revue.decision.option1_titre', { lots: perimetreCourt.value === '' ? lots.value.map(codeLot).join(' et ') : perimetreCourt.value }), detail: t('revue.decision.option1_detail', { montant: kEuros(montantDemande.value), duree: t('revue.budget.trimestres', { n: 3 }, 3) }) },
    { titre: t('revue.decision.option2_titre'), detail: t('revue.decision.option2_detail', { montant: kEuros(build.value), duree: t('revue.budget.trimestres', { n: 5 }, 5) }) },
  ]
}
watch([build, perimetreCourt], initOptions, { immediate: true })
const ajout = ref(false)
const nouvelle = ref('')
const ajouterOption = (): void => {
  if (nouvelle.value.trim() === '') return
  options.value.push({ titre: nouvelle.value.trim(), detail: '' })
  nouvelle.value = ''
  ajout.value = false
}
const document = computed(() => props.fiche.piecesJointes.at(0) ?? null)

/** Panneau « Rendre la décision » (SIMULÉ). */
const panneau = ref(false)
const retenue = ref<number | null>(0)
const issue = ref<'valide' | 'partie' | 'refuse'>('valide')
const montant = ref('')
const duree = ref('3')
const motif = ref('')
const rendue = ref<{ issue: string; option: number | null } | null>(null)
const ouvrirPanneau = (): void => { montant.value = String(Math.round(montantDemande.value / 1000) * 1000); panneau.value = true }
const enregistrer = (): void => { rendue.value = { issue: issue.value, option: retenue.value }; panneau.value = false }
const accordeSimule = computed<'total' | 'partie' | 'refuse' | undefined>(() => (rendue.value === null ? undefined : rendue.value.issue === 'partie' ? 'partie' : rendue.value.issue === 'refuse' ? 'refuse' : 'total'))
const estTranchee = computed(() => tranchee.value || rendue.value !== null)
const issueFigee = computed<'total' | 'partie' | 'refuse'>(() => accordeSimule.value ?? (props.fiche.statut === 'rejetee' ? 'refuse' : 'total'))

const attendus = computed(() => porte.value?.score)
const avis = computed(() => porte.value?.avis ?? null)
const pastilles = computed<readonly PastilleDepliable[]>(() => [
  { cle: 'initiative', libelle: t('revue.decision.initiative_un') },
  { cle: 'lots', libelle: t('revue.decision.lots_n', { n: lots.value.length }, lots.value.length) },
  { cle: 'seance', libelle: t('revue.decision.seance_un') },
  { cle: 'avis', libelle: t('revue.decision.avis_un') },
])
const titreInitiative = computed(() => (typeof initiative.value?.['titre'] === 'string' ? initiative.value['titre'] : idInitiative.value))
const texteDemande = computed(() => {
  const n = perimetreCourt.value
  const montantTxt = kEuros(montantDemande.value)
  const dureeTxt = t('revue.budget.trimestres', { n: 3 }, 3)
  return n === '' ? t('revue.decision.demande_texte_toute', { initiative: titreInitiative.value, montant: montantTxt, duree: dureeTxt }) : t('revue.decision.demande_texte', { lots: t('revue.budget.lots', { liste: n }), initiative: titreInitiative.value, montant: montantTxt, duree: dureeTxt })
})
</script>

<template>
  <div
    class="decision"
    data-testid="fiche-decision-porte"
  >
    <p class="simule-note">
      {{ t('revue.budget.simule') }} · {{ t('revue.decision.panneau_aide') }}
    </p>

    <div
      v-if="!estTranchee"
      class="actions-haut"
    >
      <button
        type="button"
        class="principal"
        data-testid="rendre-decision"
        @click="ouvrirPanneau"
      >
        {{ t('revue.decision.rendre') }}
      </button>
    </div>

    <div class="quatre">
      <div class="carte-info">
        <p class="etiquette">
          {{ t('revue.decision.porte_sur') }}
        </p>
        <p class="gras">
          <IdLink :id="idInitiative" /> {{ titreInitiative }}
        </p>
        <p class="detail">
          {{ t('revue.decision.perimetre', { lots: periodeLots }) }}
        </p>
      </div>
      <div class="carte-info">
        <p class="etiquette">
          {{ t('revue.decision.seance') }}
        </p>
        <p class="gras">
          {{ seance ? formaterDate(seance) : t('revue.decision.pas_de_seance') }}
        </p>
        <p
          v-if="joursRestants !== null && !estTranchee"
          class="detail"
        >
          {{ t('revue.decision.dans_jours', { n: joursRestants }) }}
        </p>
      </div>
      <div class="carte-info">
        <p class="etiquette">
          {{ t('revue.decision.decideur') }}
        </p>
        <p class="gras">
          {{ decideur }}
        </p>
      </div>
      <div class="carte-info">
        <p class="etiquette">
          {{ t('revue.decision.dossier') }}
        </p>
        <p
          v-if="attendus"
          class="gras"
        >
          {{ t('revue.decision.attendus', { fournis: attendus.fournis, total: attendus.total }) }}
        </p>
        <p class="detail">
          {{ avis?.decision ? t('revue.decision.avis_rendu') : avis?.demande ? t('revue.decision.avis_demande') : t('revue.decision.avis_non_demande') }}
        </p>
      </div>
    </div>

    <section class="bloc">
      <h2>{{ t('revue.decision.demande_titre') }}</h2>
      <p>{{ texteDemande }}</p>
    </section>

    <section class="bloc">
      <h2>
        {{ t('revue.decision.options_titre') }}
        <span class="aide">· {{ t('revue.decision.options_aide') }}</span>
      </h2>
      <ul class="options">
        <li
          v-for="(o, i) in options"
          :key="o.titre"
          class="option"
          :class="{ 'option--reco': i === 0 && !estTranchee, 'option--retenue': estTranchee && rendue?.option === i, 'option--ecartee': estTranchee && rendue !== null && rendue.option !== i }"
        >
          <strong>{{ t('revue.decision.option', { n: i + 1, titre: o.titre }) }}</strong>
          <span
            v-if="i === 0 && !estTranchee"
            class="pastille-bleue"
          >{{ t('revue.decision.recommandee') }}</span>
          <span
            v-if="estTranchee && rendue?.option === i"
            class="pastille-verte"
          >{{ t('revue.decision.retenue') }}</span>
          <span
            v-if="estTranchee && rendue !== null && rendue.option !== i"
            class="pastille-grise"
          >{{ t('revue.decision.ecartee') }}</span>
          <br>
          <span class="detail">{{ o.detail }}</span>
        </li>
      </ul>
      <p
        v-if="!estTranchee"
        class="ajout"
      >
        <button
          v-if="!ajout"
          type="button"
          @click="ajout = true"
        >
          {{ t('revue.decision.ajouter_option') }}
        </button>
        <template v-else>
          <input
            v-model="nouvelle"
            type="text"
            :placeholder="t('revue.decision.nom_option')"
            :aria-label="t('revue.decision.nom_option')"
            @keydown.enter.prevent="ajouterOption"
          >
          <button
            type="button"
            @click="ajouterOption"
          >
            {{ t('revue.decision.valider_option') }}
          </button>
        </template>
        <span class="detail">{{ t('revue.decision.ajouter_aide') }}</span>
      </p>
      <p class="document">
        <span class="detail">{{ t('revue.decision.document') }}</span>
        <template v-if="document">
          <a
            :href="document.chemin"
            class="doc-lien"
          ><span class="pastille-bleue">{{ (document.nom.split('.').at(-1) ?? '').toUpperCase() }}</span> {{ document.nom }}</a>
          <span class="detail">{{ t('revue.decision.document_aide') }} · {{ t('revue.decision.remplacer') }}</span>
        </template>
        <span
          v-else
          class="detail"
        >{{ t('revue.decision.aucun_document') }} · {{ t('revue.decision.document_aide') }}</span>
      </p>
    </section>

    <VoletBudgetRevue
      v-if="build > 0"
      :key="`${estTranchee}`"
      variante="porte"
      :porte-a="porteCode === 'a'"
      :figee="estTranchee"
      :accorde="issueFigee"
      :decideur="decideur"
      :build="build"
      :lots="lots"
      :debut="debut"
    />

    <section
      v-if="panneau && !estTranchee"
      class="panneau"
      data-testid="panneau-decision"
    >
      <h2>
        {{ t('revue.decision.rendre') }}
        <span class="aide">· {{ t('revue.decision.panneau_aide') }}</span>
      </h2>
      <p class="rang">
        <span class="detail">{{ t('revue.decision.option_retenue') }}</span>
        <button
          v-for="(o, i) in options"
          :key="o.titre"
          type="button"
          :class="{ actif: retenue === i }"
          :aria-pressed="retenue === i"
          @click="retenue = i"
        >
          {{ t('revue.decision.option', { n: i + 1, titre: o.titre }) }}
        </button>
        <button
          type="button"
          :class="{ actif: retenue === null }"
          :aria-pressed="retenue === null"
          @click="retenue = null"
        >
          {{ t('revue.decision.aucune') }}
        </button>
      </p>
      <p class="rang">
        <span class="detail">{{ t('revue.decision.decision') }}</span>
        <button
          v-for="c in ['valide', 'partie', 'refuse']"
          :key="c"
          type="button"
          :class="{ actif: issue === c }"
          :aria-pressed="issue === c"
          @click="issue = c as typeof issue"
        >
          {{ t(c === 'valide' ? 'revue.decision.valide' : c === 'partie' ? 'revue.decision.valide_partie' : 'revue.decision.refuse') }}
        </button>
      </p>
      <p class="rang">
        <label>{{ t('revue.decision.montant_accorde') }} <input
          v-model="montant"
          type="text"
          class="court"
        > {{ t('revue.decision.euro') }}</label>
        <label>{{ t('revue.decision.duree_engagee') }} <input
          v-model="duree"
          type="text"
          class="court"
        > {{ t('revue.budget.trimestres', { n: Number(duree) || 0 }, Number(duree) || 0).replace(/^\d+\s*/, '') }}</label>
        <label class="motif">{{ t('revue.decision.motif') }} <input
          v-model="motif"
          type="text"
          :placeholder="t('revue.decision.motif_ph')"
        ></label>
        <button
          type="button"
          class="principal"
          data-testid="enregistrer-decision"
          @click="enregistrer"
        >
          {{ t('revue.decision.enregistrer') }}
        </button>
      </p>
    </section>

    <p
      v-if="rendue"
      class="rendue"
      role="status"
    >
      {{ t('revue.decision.rendue', { issue: t(rendue.issue === 'valide' ? 'revue.decision.valide' : rendue.issue === 'partie' ? 'revue.decision.valide_partie' : 'revue.decision.refuse'), option: rendue.option === null ? t('revue.decision.aucune') : t('revue.decision.option', { n: rendue.option + 1, titre: options[rendue.option]?.titre ?? '' }) }) }}
    </p>

    <div class="deux">
      <PastillesDepliables
        :titre="t('revue.decision.touche')"
        :pastilles="pastilles"
      >
        <template #liste="{ cle }">
          <p v-if="cle === 'initiative'">
            <IdLink :id="idInitiative" /> {{ titreInitiative }}
          </p>
          <ul v-else-if="cle === 'lots'">
            <li
              v-for="l in lots"
              :key="l"
            >
              <IdLink :id="l" /> {{ codeLot(l) }}
            </li>
          </ul>
          <p v-else-if="cle === 'seance'">
            {{ seance ? formaterDate(seance) : t('revue.decision.pas_de_seance') }}
          </p>
          <p v-else>
            {{ avis?.decision ? t('revue.decision.avis_rendu') : avis?.demande ? t('revue.decision.avis_demande') : t('revue.decision.avis_non_demande') }}
          </p>
        </template>
      </PastillesDepliables>
      <section class="bloc">
        <h2>{{ t('revue.decision.savoir') }}</h2>
        <p
          v-if="avis && avis.requis && !avis.decision"
          class="alerte"
        >
          {{ t('revue.decision.avis_pas_rendu') }}
        </p>
        <p
          v-else
          class="detail"
        >
          {{ t('revue.decision.aucune_alerte') }}
        </p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.decision { display: grid; gap: 1rem; }
.simule-note { margin: 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
.actions-haut { display: flex; justify-content: flex-end; }
.quatre { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.75rem; }
.carte-info, .bloc, .panneau { padding: 0.8rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.panneau { border-color: var(--couleur-accent); display: grid; gap: 0.6rem; }
.carte-info p, .bloc p { margin: 0; }
.etiquette { font-size: 0.75rem; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: var(--texte-secondaire); }
.gras { font-weight: 700; }
.detail, .aide { color: var(--texte-secondaire); font-size: 0.875rem; font-weight: 400; }
h2 { margin: 0 0 0.5rem; font-size: 1rem; }
.options { list-style: none; margin: 0 0 0.6rem; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); gap: 0.6rem; }
.option { padding: 0.6rem 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon); }
.option--reco, .option--retenue { border-color: var(--couleur-accent); }
.option--ecartee { opacity: 0.65; }
.pastille-bleue, .pastille-verte, .pastille-grise { font-size: 0.75rem; font-weight: 600; padding: 0.05rem 0.5rem; border-radius: 999px; margin-left: 0.4rem; }
.pastille-bleue { background: color-mix(in srgb, var(--couleur-accent) 12%, var(--surface)); color: var(--couleur-accent); }
.pastille-verte { background: color-mix(in srgb, var(--statut-conforme) 14%, var(--surface)); color: var(--statut-conforme); }
.pastille-grise { background: color-mix(in srgb, var(--texte-secondaire) 12%, var(--surface)); color: var(--texte-secondaire); }
.ajout, .document, .rang { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; }
.document { margin-top: 0.5rem !important; }
.doc-lien { text-decoration: none; }
button { font: inherit; padding: 0.3rem 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
button.actif { background: color-mix(in srgb, var(--statut-conforme) 14%, var(--surface)); border-color: var(--statut-conforme); color: var(--statut-conforme); font-weight: 600; }
button.principal { background: var(--couleur-accent); border-color: var(--couleur-accent); color: var(--couleur-sur-accent); }
input[type='text'] { font: inherit; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
input.court { width: 7rem; }
.motif { flex: 1; min-width: 14rem; display: flex; gap: 0.5rem; align-items: center; }
.motif input { flex: 1; }
.alerte { padding: 0.5rem 0.7rem; border-left: 4px solid var(--statut-ecart); background: color-mix(in srgb, var(--statut-ecart) 8%, var(--surface)); }
.rendue { margin: 0; padding: 0.5rem 0.8rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-conforme) 10%, var(--surface)); }
.deux { display: grid; grid-template-columns: 1.3fr 1fr; gap: 0.75rem; align-items: start; }
@media (max-width: 900px) { .quatre, .deux { grid-template-columns: 1fr; } }
</style>
