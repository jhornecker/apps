<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
import Bandeau from '~/components/socle/Bandeau.vue'
import { lienFiche } from '~/utils/ids'
import type { FicheVue } from '~/utils/fiches/types'
import { nomDecideur } from '~/utils/geste-decision'

/**
 * Bandeau ambre d'une décision à rendre (UX-E29-F02, PNG `fiche-decision`) : la question, qui tranche, quand, ce que ça touche. Tout vient de la fiche ;
 * la teinte ambre est celle de « une décision à rendre ». Une fois rendue, le bandeau se fige et dit ce qui a été décidé (`retenue`).
 */
const props = defineProps<{
  fiche: FicheVue
  /** Phrase de l'option retenue, quand la décision est rendue. */ retenue?: string | undefined
  /** Titre court d'un objet cité (initiative, séance) ; l'identifiant tant qu'il n'est pas lu. */ titre?: ((id: string) => string) | undefined
  /** Date de la séance liée (ISO), quand elle est lue. */ dateSeance?: string | undefined
  /** Rôle de l'instance et animateur de la séance, dits sous le décideur (« Design Authority · animateur : … »). */ instance?: string | undefined; animateur?: string | undefined
}>()
const { t } = useI18n()
const { date: formaterDate } = useFormat()
const liens = computed(() => (Array.isArray(props.fiche.brut['liens']) ? (props.fiche.brut['liens'] as { type?: string; cible?: string }[]) : []))
const cibles = (type: string): string[] => liens.value.filter((l) => l.type === type && typeof l.cible === 'string').map((l) => l.cible as string)
const initiatives = computed(() => cibles('decide_pour'))
const seance = computed(() => cibles('inscrit_a')[0])
const decideur = computed(() => nomDecideur(props.fiche.brut['decideur'], props.fiche.noms) || t('geste_decision.bandeau.decideur_inconnu'))
/** Les titres de séance portent une date ISO : elle est dite au format de l'application. */
const nom = (id: string): string => (props.titre?.(id) ?? id).replace(/\d{4}-\d{2}-\d{2}/g, (d) => formaterDate(d)).replace(/design authority/i, 'Design Authority')
/** Jours entre aujourd'hui et la séance (négatif : passée). SIMULÉ côté maquette : la date du jour est celle du navigateur. */
const jours = computed(() => (props.dateSeance === undefined ? undefined : Math.round((Date.parse(props.dateSeance) - Date.now()) / 86_400_000)))
const rendue = computed(() => props.fiche.statut === 'acceptee' || props.fiche.statut === 'rejetee')
const derniere = computed(() => {
  const trace = Array.isArray(props.fiche.brut['trace']) ? (props.fiche.brut['trace'] as { date?: string; nature?: string }[]) : []
  return [...trace].reverse().find((e) => e.nature === 'issue')
})
</script>

<template>
  <Bandeau
    ton="attente"
    :fige="rendue"
    class="bandeau"
    :class="{ 'bandeau--rendue': rendue }"
    data-testid="bandeau-decision"
  >
    <p
      v-if="rendue"
      class="rendue"
    >
      {{ t('geste_decision.bandeau.rendue', { date: derniere?.date ? formaterDate(derniere.date) : '', qui: decideur, option: retenue ?? '' }) }}
    </p>
    <div class="entete">
      <p class="question">
        {{ fiche.titre }}
        <Pill
          v-if="!rendue && jours !== undefined"
          :couleur="jours >= 0 ? 'attente' : 'ecart'"
          :libelle="jours >= 0 ? t('geste_decision.bandeau.a_rendre_dans', { n: jours }, jours) : t('geste_decision.bandeau.en_retard', { n: -jours }, -jours)"
        />
      </p>
      <slot name="action" />
    </div>
    <div class="trois">
      <div class="case">
        <span class="t">{{ t('geste_decision.bandeau.qui') }}</span>
        <span class="v">{{ decideur }}</span>
        <span
          v-if="instance"
          class="d"
        >{{ animateur ? t('geste_decision.bandeau.instance_animateur', { instance, animateur }) : instance }}</span>
      </div>
      <div class="case">
        <span class="t">{{ t('geste_decision.bandeau.quand') }}</span>
        <span class="v"><NuxtLink
          v-if="seance"
          :to="lienFiche(seance)"
          :title="seance"
        >{{ nom(seance) }}</NuxtLink><template v-else>{{ t('geste_decision.bandeau.pas_de_seance') }}</template></span>
        <span
          v-if="seance && dateSeance"
          class="d"
        >{{ formaterDate(dateSeance) }}{{ jours === undefined ? '' : ` ${t(jours >= 0 ? 'geste_decision.bandeau.dans_jours' : 'geste_decision.bandeau.il_y_a_jours', { n: Math.abs(jours) }, Math.abs(jours))}` }}</span>
      </div>
      <div class="case">
        <span class="t">{{ t('geste_decision.bandeau.touche') }}</span>
        <span class="v">{{ t('geste_decision.bandeau.touche_valeur', { n: initiatives.length }, initiatives.length) }}</span>
        <ul class="liste">
          <li
            v-for="i in initiatives"
            :key="i"
          >
            <NuxtLink
              :to="lienFiche(i)"
              :title="i"
            >
              {{ nom(i) }}
            </NuxtLink>
          </li>
        </ul>
      </div>
    </div>
  </Bandeau>
</template>

<style scoped>
.entete { display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap; margin: 0 0 0.7rem; }
.liste { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.1rem; font-size: 0.875rem; }
@media (max-width: 56.25rem) { .liste { grid-template-columns: minmax(0, 1fr); } }
.question { margin: 0; display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; font-size: 1.05rem; font-weight: 700; }
.rendue { margin: 0 0 0.5rem; font-weight: 600; color: var(--statut-conforme); }
.trois { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(14rem, 100%), 1fr)); gap: 0.7rem; }
.case { display: grid; gap: 0.15rem; padding: 0.55rem 0.8rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
@media (max-width: 56.25rem) { .case { grid-template-columns: minmax(0, 1fr); } }
.t { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; font-weight: 700; color: var(--statut-attente); }
.bandeau--rendue .t { color: var(--texte-secondaire); }
.v { font-weight: 600; }
.d { color: var(--texte-secondaire); font-size: 0.875rem; }
</style>
