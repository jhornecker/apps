<script setup lang="ts">
import { useApiNotation } from '~/api/notation'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import BandeauVerdictsAssistant from '~/components/evaluation/BandeauVerdictsAssistant.vue'
import DialogueVerdict from '~/components/evaluation/DialogueVerdict.vue'
import PreuveEvaluation from '~/components/evaluation/PreuveEvaluation.vue'
import VerdictProposeAssistant from '~/components/evaluation/VerdictProposeAssistant.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import type { Colonne } from '~/components/socle/Tableau.vue'
import { FILTRES_REGLES, type FiltreRegles, type LectureEvaluationApi, type RegleEvalueeApi, type VerdictRegle } from '~/utils/evaluation'
import type { CouleurStatut } from '~/utils/statuts'

/**
 * Règles applicables groupées par famille (maquette 04) : compteurs, filtres (statut, famille, vérification), verdict proposé avec
 * explication et preuve ; gestes Créer la NC, Rejeter / Contester / Modifier la question (dialogue du verdict) ; verdicts proposés par l'assistant
 * (UX-E10-F13) dans la colonne Statut, comptés et filtrés à leur statut proposé (`affiche`, `compteursAffiches`). Le serveur range et compte.
 */
const props = defineProps<{ lecture: LectureEvaluationApi }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const api = useApiNotation()
const { envoi, erreur, executer } = useEnvoi()
const filtre = ref<FiltreRegles>('tous')
const famille = ref('')
const verification = ref('')
const ouverte = ref<RegleEvalueeApi | null>(null)
const COULEUR: Record<VerdictRegle, CouleurStatut> = { conforme: 'conforme', ecart: 'ecart', a_confirmer: 'attente', non_applicable: 'brouillon' }
const libelle = (cle: string, c: string): string => (te(`code.${cle}.${c}`) ? t(`code.${cle}.${c}`) : c)
const verifications = computed(() => [...new Set(props.lecture.familles.flatMap((f) => f.regles.map((r) => r.verification)))])
const garde = (r: RegleEvalueeApi): boolean => r.affiche !== 'non_applicable' && (filtre.value === 'tous' || r.affiche === filtre.value) && (verification.value === '' || r.verification === verification.value)
const lignes = computed(() => props.lecture.familles.filter((f) => famille.value === '' || f.famille === famille.value).flatMap((f) => {
  const regles = f.regles.filter(garde)
  return regles.length === 0 ? [] : [{ cle: `famille:${f.famille}`, groupe: t('evaluation.ecran.regles.famille_n', { famille: libelle('famille', f.famille), n: regles.length }) }, ...regles.map((r) => ({ ...r, cle: r.id, groupe: null }))]
}))
const colonnes = computed<Colonne[]>(() => (['regle', 'verification', 'statut', 'preuve', 'gestes'] as const).map((cle) => ({ cle, libelle: t(`evaluation.ecran.regles.col.${cle}`), tri: false, entete: cle === 'regle' })))
const r = (l: Record<string, unknown>) => l as unknown as RegleEvalueeApi & { groupe: string | null }
const creerNc = async (regle: string): Promise<void> => {
  if (await executer(() => api.creerNcDepuisEvaluation({ id: props.lecture.evaluation.id, regles: [regle] }))) emit('change')
}
const COMPTEURS = ['applicables', 'conformes', 'ecarts', 'aConfirmer', 'nonApplicables'] as const
const statutVerdict = (r: RegleEvalueeApi): string => {
  if (r.effectif === null) return t('evaluation.ecran.regles.non_evaluee')
  const s = t(`evaluation.verdict.${r.effectif}`)
  return r.verdict?.gravite ? t('evaluation.ecran.regles.gravite', { statut: s, gravite: libelle('gravite', r.verdict.gravite) }) : s
}
/** Sans l'extension Architecture (geste `creerNc` absent), un écart ne se dit pas « NC proposée ». */
const nc = computed(() => props.lecture.gestes.creerNc !== null)
const libelleCompteur = (k: (typeof COMPTEURS)[number]): string => t(`evaluation.ecran.compteurs.${k === 'ecarts' && !nc.value ? 'ecarts_sans_nc' : k}`)
const libelleFiltre = (f: FiltreRegles): string => t(`evaluation.ecran.regles.filtre.${f === 'ecart' && !nc.value ? 'ecart_sans_nc' : f}`)
const TONS: Record<string, string> = { conformes: 'ok', ecarts: 'ko', aConfirmer: 'att' }
</script>

<template>
  <ul class="kpis">
    <li
      v-for="k in COMPTEURS"
      :key="k"
      :class="TONS[k]"
    >
      <b>{{ lecture.compteursAffiches[k] }}</b> {{ libelleCompteur(k) }}
    </li>
    <li
      v-if="lecture.compteursAffiches.proposes > 0"
      class="ia"
    >
      <b>{{ lecture.compteursAffiches.proposes }}</b> {{ t('evaluation.ecran.compteurs.proposes') }}
    </li>
  </ul>
  <Carte :titre="t('evaluation.ecran.regles.titre')">
    <template #action>
      <BandeauVerdictsAssistant
        :lecture="lecture"
        @change="emit('change')"
      />
    </template>
    <div
      class="filtres"
      role="group"
      :aria-label="t('evaluation.ecran.regles.filtres')"
    >
      <InterrupteurChoix
        v-model="filtre"
        :options="FILTRES_REGLES.map((f) => ({ cle: f, libelle: libelleFiltre(f) }))"
        :etiquette="t('evaluation.ecran.regles.statut')"
      />
      <label>{{ t('evaluation.ecran.regles.famille') }}
        <select v-model="famille">
          <option value="">{{ t('evaluation.ecran.regles.toutes') }}</option>
          <option
            v-for="f in lecture.familles"
            :key="f.famille"
            :value="f.famille"
          >{{ libelle('famille', f.famille) }}</option>
        </select>
      </label>
      <label>{{ t('evaluation.ecran.regles.verification') }}
        <select v-model="verification">
          <option value="">{{ t('evaluation.ecran.regles.toutes') }}</option>
          <option
            v-for="v in verifications"
            :key="v"
            :value="v"
          >{{ libelle('verification', v) }}</option>
        </select>
      </label>
    </div>
    <EtatVide
      v-if="lignes.length === 0"
      :titre="t('evaluation.ecran.regles.vide')"
    />
    <div
      v-else
      class="defile"
    >
      <Tableau
        :colonnes="colonnes"
        :lignes="lignes"
        cle-ligne="cle"
        dense
        :classe-ligne="(l) => (r(l).groupe ? 'groupe' : r(l).affiche ?? 'sans')"
        :etendue="(l) => (r(l).groupe ? 5 : 1)"
      >
        <template #cell-regle="{ ligne }">
          <b v-if="r(ligne).groupe">{{ r(ligne).groupe }}</b>
          <span
            v-else
            class="regle"
          >
            <IdLink
              :id="r(ligne).id"
              :titre="r(ligne).titre"
              en-ligne
            />
            <small>{{ r(ligne).critere }}</small>
          </span>
        </template>
        <template #cell-verification="{ ligne }">
          {{ libelle('verification', r(ligne).verification) }}
        </template>
        <template #cell-statut="{ ligne }">
          <VerdictProposeAssistant
            v-if="r(ligne).proposition"
            :evaluation="lecture.evaluation.id"
            :proposition="r(ligne).proposition!"
            :gestes="lecture.gestes"
            @change="emit('change')"
          />
          <span
            v-else
            class="statut"
          >
            <Pill
              :couleur="r(ligne).effectif ? COULEUR[r(ligne).effectif as VerdictRegle] : 'brouillon'"
              :libelle="statutVerdict(r(ligne))"
            />
            <small v-if="r(ligne).verdict?.question">{{ t('evaluation.ecran.regles.question', { question: r(ligne).verdict?.question }) }}</small>
            <small v-if="r(ligne).verdict?.explication">{{ r(ligne).verdict?.explication }}</small>
            <IdLink
              v-if="nc && r(ligne).verdict?.nc"
              :id="r(ligne).verdict?.nc ?? ''"
            />
          </span>
        </template>
        <template #cell-preuve="{ ligne }">
          <PreuveEvaluation
            :preuve="r(ligne).verdict?.preuve ?? r(ligne).proposition?.preuve ?? null"
            :source="r(ligne).preuveSource"
          />
        </template>
        <template #cell-gestes="{ ligne }">
          <span class="gestes">
            <BoutonGeste
              v-if="lecture.gestes.creerNc && r(ligne).ncACreer"
              :geste="lecture.gestes.creerNc"
              :libelle="t('evaluation.ecran.regles.creer_nc')"
              petit
              :occupe="envoi"
              @clic="creerNc(r(ligne).id)"
            />
            <BoutonGeste
              v-if="!r(ligne).proposition"
              :geste="lecture.gestes.verdicts"
              :libelle="t(`evaluation.ecran.regles.${r(ligne).effectif === 'ecart' ? 'rejeter' : r(ligne).effectif === 'conforme' ? 'contester' : r(ligne).effectif === 'a_confirmer' ? 'modifier_question' : 'evaluer'}`)"
              petit
              @clic="ouverte = r(ligne)"
            />
          </span>
        </template>
      </Tableau>
    </div>
    <MessageErreur :message="erreur" />
    <DialogueVerdict
      v-if="ouverte"
      :evaluation="lecture.evaluation.id"
      :regle="ouverte"
      @ferme="ouverte = null"
      @enregistre="ouverte = null; emit('change')"
    />
  </Carte>
</template>

<style scoped>
.kpis { display: flex; flex-wrap: wrap; gap: 0.6rem; margin: 0; padding: 0; list-style: none; }
.kpis li { padding: 0.5rem 0.9rem; font-size: 0.86rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); }
.kpis b { font-size: 1.15rem; margin-right: 0.25rem; }
.kpis .ok { color: color-mix(in srgb, var(--statut-conforme) 55%, var(--texte)); background: color-mix(in srgb, var(--statut-conforme) 10%, var(--surface)); }
.kpis .ko { color: color-mix(in srgb, var(--statut-ecart) 55%, var(--texte)); background: color-mix(in srgb, var(--statut-ecart) 8%, var(--surface)); }
.kpis .ia { color: var(--provenance-assistant-texte); background: var(--provenance-assistant-fond); }
.kpis .att { color: color-mix(in srgb, var(--statut-attente) 55%, var(--texte)); background: color-mix(in srgb, var(--statut-attente) 10%, var(--surface)); }
.filtres { display: flex; flex-wrap: wrap; gap: 0.6rem 1rem; align-items: center; margin-bottom: 0.75rem; }
.filtres label { display: inline-flex; gap: 0.35rem; align-items: center; font-size: 0.85rem; color: var(--texte-secondaire); }
select { font: inherit; font-size: 0.85rem; padding: 0.3rem 0.5rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.defile { max-width: 100%; overflow-x: auto; }
.regle, .statut { display: grid; gap: 0.2rem; justify-items: start; }
small { color: var(--texte-secondaire); font-size: 0.8rem; font-weight: 400; }
.gestes { display: flex; flex-wrap: wrap; gap: 0.3rem; }
:deep(tr.groupe td), :deep(tr.groupe th) { background: var(--surface-douce); font-size: 0.82rem; }
:deep(tr.ecart > :first-child) { box-shadow: inset 3px 0 0 var(--statut-ecart); }
:deep(tr.a_confirmer > :first-child) { box-shadow: inset 3px 0 0 var(--statut-attente); }
:deep(.interrupteur) { flex-wrap: wrap; max-width: 100%; }
</style>
