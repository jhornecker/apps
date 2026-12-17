<script setup lang="ts">
import { useApiBudget } from '~/api/budget'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Pill from '~/components/socle/Pill.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import type { LectureExerciceApi } from '~/utils/budget'
import { choixDePeriode, lignesCampagnes, moisExercice, placeDansFrise, type LigneCampagne, type PeriodeCampagneApi, type SynthesesCampagnesApi, type TypeOuverture } from '~/utils/exercice-campagnes'
import type { CouleurStatut } from '~/utils/statuts'
import DialogueCampagne from './DialogueCampagne.vue'

/**
 * Premier écran de l'exercice budgétaire (PNG 02) : les campagnes de l'exercice (en cours, clôturée, prévue), « + Créer une campagne » (fenêtre nature, période et
 * portefeuilles concernés), le stylo (les paramètres et enveloppes de la campagne) et Ouvrir ou Consulter. Tout vient de `GET .../syntheses-campagnes` ; les boutons
 * sont visibles dès que le serveur autorise la saisie, sans passer par le mode Édition. Le stylo ouvre la même fenêtre et modifie la nature, la période ou les
 * portefeuilles d'une campagne en cours (commande `modifierCampagne`).
 */
const props = defineProps<{ lecture: LectureExerciceApi; annee: number; modifiable: boolean; libelle: (code: string) => string }>()
const emit = defineEmits<{ change: [information: string]; arbitrer: [campagne: string]; consulter: [campagne: string] }>()
const { t, locale } = useI18n()
const api = useApiBudget()
const syntheses = ref<SynthesesCampagnesApi | undefined>(undefined)
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const dialogue = ref<{ type: TypeOuverture; debut: number } | null>(null)
/** Stylo : la campagne dont la fenêtre modifie la nature, la période et les portefeuilles. */
const modification = ref<{ campagne: string; type: TypeOuverture; debut: number; portefeuilles: readonly string[] } | null>(null)
const ex = computed(() => props.lecture.exercice)
const charger = async (): Promise<void> => {
  try {
    syntheses.value = await api.lireSynthesesCampagnes({ exercice: ex.value.id })
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
watch(() => [ex.value.id, props.lecture.empreinte], () => void charger(), { immediate: true })
const lignes = computed(() => (syntheses.value === undefined ? [] : lignesCampagnes(syntheses.value)))
const codes = computed(() => (syntheses.value?.portefeuilles ?? []).map((p) => p.portefeuille))
const nom = (l: LigneCampagne): string =>
  l.annuelle ? t('budget.exercice_campagnes.campagnes.nom_annuelle', { annee: props.annee }) : t('budget.exercice_campagnes.campagnes.nom', { periode: t(`budget.periode_campagne.${l.periode}`), annee: props.annee })
const mois = computed(() => {
  const f = new Intl.DateTimeFormat(locale.value, { month: 'short', timeZone: 'UTC' })
  return moisExercice(props.annee, ex.value.debutMois).map((m) => f.format(m))
})
const periode = (l: LigneCampagne): string => {
  const p = placeDansFrise(l.trimestres, props.lecture.synthese.trimestres)
  return t('budget.exercice_campagnes.campagnes.mois', { debut: mois.value[p.debut] ?? '', fin: mois.value[p.debut + p.duree - 1] ?? '' })
}
const portee = (l: LigneCampagne): string => (l.annuelle ? t('budget.exercice_campagnes.campagnes.tous') : l.portefeuilles.map(props.libelle).join(', '))
const colonnes = computed<Colonne[]>(() => [
  { cle: 'campagne', libelle: t('budget.exercice_campagnes.campagnes.colonne.campagne'), tri: false, filtre: false, entete: true },
  { cle: 'portee', libelle: t('budget.choix.portefeuilles'), tri: false, filtre: false },
  { cle: 'periode', libelle: t('budget.exercice_campagnes.campagnes.colonne.periode'), tri: false, filtre: false },
  { cle: 'etat', libelle: t('budget.exercice_campagnes.campagnes.colonne.etat'), tri: false, filtre: false },
  { cle: 'gestes', libelle: t('budget.choix.actions'), tri: false, filtre: false, aligne: 'droite' },
])
const donnees = computed(() => lignes.value.map((l) => ({ campagne: l.campagne })))
const ligneDe = (l: Readonly<Record<string, unknown>>): LigneCampagne | undefined => lignes.value.find((x) => x.campagne === String(l['campagne']))
const COULEUR: Readonly<Record<LigneCampagne['etat'], CouleurStatut>> = { en_cours: 'accent', cloturee: 'conforme', prevue: 'brouillon' }
const creer = (periodeOuverte?: PeriodeCampagneApi): void => {
  // Sans période donnée : la première période encore à ouvrir. L'annuelle n'est proposée que si elle n'est pas déjà ouverte (M10) : sinon le
  // formulaire s'ouvrait sur « Annuelle » pour répondre aussitôt « déjà ouverte ».
  const annuelleOuverte = syntheses.value?.campagnes.some((c) => c.nature === 'annuelle') ?? true
  dialogue.value = choixDePeriode(periodeOuverte ?? syntheses.value?.aOuvrir.find((a) => a.periode !== 'annuelle')?.periode ?? (annuelleOuverte ? 't1' : 'annuelle'))
}
const modifier = (l: LigneCampagne): void => {
  modification.value = { campagne: l.campagne, ...choixDePeriode(l.periode), portefeuilles: l.annuelle ? codes.value : l.portefeuilles }
}
const modifiee = (campagne: string): void => {
  modification.value = null
  emit('change', t('budget.choix.modifiee', { campagne }))
}
const ouverte = (campagne: string): void => {
  dialogue.value = null
  emit('change', t('budget.exercice_campagnes.dialogue.ouverte', { campagne }))
}
</script>

<template>
  <div
    class="choix"
    data-testid="choix-campagne"
  >
    <Chargement v-if="etat === 'chargement'" />
    <p
      v-else-if="etat === 'erreur' || syntheses === undefined"
      class="erreur"
      role="alert"
    >
      {{ t('budget.exercice_campagnes.erreur_chargement') }}
    </p>
    <Carte
      v-else
      :titre="t('budget.choix.titre')"
    >
      <template
        v-if="modifiable"
        #action
      >
        <button
          type="button"
          class="bouton principal"
          data-testid="creer-campagne"
          @click="creer()"
        >
          {{ t('budget.choix.creer') }}
        </button>
      </template>
      <Tableau
        :colonnes="colonnes"
        :lignes="donnees"
        cle-ligne="campagne"
        :classe-ligne="(l) => (ligneDe(l)?.etat === 'en_cours' ? 'courante' : ligneDe(l)?.etat === 'prevue' ? 'prevue' : undefined)"
        data-testid="liste-campagnes"
      >
        <template #cell-campagne="{ ligne }">
          <b v-if="ligneDe(ligne)">{{ nom(ligneDe(ligne)!) }}</b>
        </template>
        <template #cell-portee="{ ligne }">
          {{ ligneDe(ligne) ? portee(ligneDe(ligne)!) : '' }}
        </template>
        <template #cell-periode="{ ligne }">
          {{ ligneDe(ligne) ? periode(ligneDe(ligne)!) : '' }}
        </template>
        <template #cell-etat="{ ligne }">
          <Pill
            v-if="ligneDe(ligne)"
            :libelle="t(`budget.exercice_campagnes.frise.etat.${ligneDe(ligne)!.etat}`)"
            :couleur="COULEUR[ligneDe(ligne)!.etat]"
          />
        </template>
        <template #cell-gestes="{ ligne }">
          <span
            v-if="ligneDe(ligne)"
            class="gestes"
          >
            <button
              v-if="modifiable"
              type="button"
              class="crayon"
              :aria-label="t('budget.choix.modifier', { campagne: nom(ligneDe(ligne)!) })"
              :title="t('budget.choix.modifier_info')"
              @click="modifier(ligneDe(ligne)!)"
            >
              <span aria-hidden="true">{{ t('budget.choix.glyphe_modifier') }}</span>
            </button>
            <button
              v-if="ligneDe(ligne)!.etat === 'en_cours'"
              type="button"
              class="bouton principal"
              :data-ouvrir-campagne="ligneDe(ligne)!.campagne"
              @click="emit('arbitrer', ligneDe(ligne)!.campagne)"
            >
              {{ t('budget.choix.ouvrir_suite') }}
            </button>
            <button
              v-else-if="ligneDe(ligne)!.etat === 'cloturee'"
              type="button"
              class="bouton"
              :data-consulter-campagne="ligneDe(ligne)!.campagne"
              @click="emit('consulter', ligneDe(ligne)!.campagne)"
            >
              {{ t('budget.choix.consulter') }}
            </button>
            <button
              v-else-if="modifiable"
              type="button"
              class="bouton"
              :data-ouvrir-periode="ligneDe(ligne)!.periode"
              @click="creer(ligneDe(ligne)!.periode)"
            >
              {{ t('budget.choix.ouvrir') }}
            </button>
          </span>
        </template>
      </Tableau>
      <p class="aide">
        {{ t('budget.choix.aide') }}
      </p>
    </Carte>
    <DialogueCampagne
      v-if="dialogue || modification"
      :exercice="ex.id"
      :annee="annee"
      :empreinte="lecture.empreinte"
      :portefeuilles="codes"
      :libelle="libelle"
      :initial="dialogue ?? { type: 'annuelle', debut: 1 }"
      :modification="modification ?? undefined"
      @ferme="dialogue = null; modification = null"
      @ouverte="ouverte"
      @modifiee="modifiee"
    />
  </div>
</template>

<style scoped>
.erreur { color: var(--texte-ecart); }
:deep(tr.courante) { background: color-mix(in srgb, var(--couleur-accent) 6%, var(--surface)); }
:deep(tr.prevue) { color: var(--texte-secondaire); }
.gestes { display: flex; gap: 0.6rem; justify-content: flex-end; align-items: center; }
.crayon { font: inherit; border: 0; background: none; color: var(--couleur-accent); cursor: pointer; font-size: 1.1rem; }
.bouton { font: inherit; padding: 0.4rem 1rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); cursor: pointer; }
.principal { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.aide { margin: 0.75rem 0 0; color: var(--texte-secondaire); font-size: 0.85rem; }
</style>
