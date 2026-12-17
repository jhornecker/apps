<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import InterrupteurChoix from '~/components/socle/InterrupteurChoix.vue'
import type { SeanceCalendrier } from '~/utils/agenda'
import { decalerPeriode, grilleMois, parJour, semaineTravail, type VueCalendrier } from '~/utils/calendrier'

/**
 * Calendrier des instances, façon agenda de bureau : la semaine de travail (lundi à vendredi, une colonne par jour) ou le mois (grille du lundi au dimanche).
 * Les séances de l'agenda sont rangées par jour ; une séance n'a pas d'heure (seulement une durée), elle occupe donc son jour. Le jour du jour vient du serveur.
 * Lisible par un lecteur d'écran : chaque jour est un élément de liste daté, qui contient la liste de ses séances ; la grille n'est que de la mise en page.
 * Étroit (téléphone), les jours passent l'un sous l'autre et ceux sans séance disparaissent du mois.
 */
const props = defineProps<{ seances: readonly SeanceCalendrier[]; aujourdhui: string; vue: VueCalendrier; date: string }>()
const emit = defineEmits<{ 'update:vue': [vue: VueCalendrier]; 'update:date': [iso: string] }>()
const { t, te } = useI18n()
const { date: formaterDate, nombre } = useFormat()
const { libelle: libellePortefeuille } = useParametrage()
const { libelleStatut } = useI18nStatut()

const options = computed(() => [{ cle: 'semaine', libelle: t('instances.calendrier.semaine') }, { cle: 'mois', libelle: t('instances.calendrier.mois') }])
const parDate = computed(() => parJour(props.seances))
const semaine = computed(() => semaineTravail(props.date))
const mois = computed(() => grilleMois(props.date))
const titre = computed(() =>
  props.vue === 'mois'
    ? formaterDate(props.date, 'mois')
    : t('instances.calendrier.periode_semaine', { debut: formaterDate(semaine.value[0], 'jourMoisLong'), fin: formaterDate(semaine.value[4], 'long') }),
)
const aller = (sens: -1 | 1): void => emit('update:date', decalerPeriode(props.vue, props.date, sens))
const libelleType = (code: string): string => (te(`code.type_instance.${code}`) ? t(`code.type_instance.${code}`) : code)
const enTete = (s: SeanceCalendrier): string => (s.portefeuille === null ? libelleType(s.typeInstance) : `${libelleType(s.typeInstance)} · ${libellePortefeuille(s.portefeuille)}`)
/** Infobulle d'une séance : tout le détail (titre, type et portefeuille, statut, durée, décisions) ; la case ne montre que le type et la durée (E12). */
const detail = (s: SeanceCalendrier): string => `${s.id} · ${s.titre} · ${enTete(s)} · ${libelleStatut('instance', s.statut)} · ${t('instances.calendrier.duree', { n: nombre(s.dureeMin) })} · ${t('instances.decisions_inscrites', s.decisions)}`
const nombreSeances = (iso: string): number => parDate.value.get(iso)?.length ?? 0
/** Mois affiché sans aucune séance : le message se dit une fois pour la période (étroit, les jours vides sont masqués). */
const moisSansSeance = computed(() => props.vue === 'mois' && !mois.value.some((sem) => sem.some((c) => c.dansMois && nombreSeances(c.iso) > 0)))
const seancesDe = (iso: string): readonly SeanceCalendrier[] => parDate.value.get(iso) ?? []
const etiquetteJour = (iso: string): string => (iso === props.aujourdhui ? t('instances.calendrier.jour_aujourdhui', { jour: formaterDate(iso, 'jourSemaine') }) : formaterDate(iso, 'jourSemaine'))
const entetesSemaine = computed(() => (mois.value[0] ?? []).map((c) => formaterDate(c.iso, 'jourSemaineCourt')))
</script>

<template>
  <Carte :titre="t('instances.calendrier.titre')">
    <div class="barre">
      <div
        class="navigation"
        role="group"
        :aria-label="t('instances.calendrier.navigation_etiquette')"
      >
        <button
          type="button"
          class="bouton petit fleche precedent"
          :aria-label="t(`instances.calendrier.precedent_${vue}`)"
          @click="aller(-1)"
        />
        <button
          type="button"
          class="bouton petit"
          @click="emit('update:date', aujourdhui)"
        >
          {{ t('instances.calendrier.aujourdhui') }}
        </button>
        <button
          type="button"
          class="bouton petit fleche suivant"
          :aria-label="t(`instances.calendrier.suivant_${vue}`)"
          @click="aller(1)"
        />
      </div>
      <h3
        class="periode"
        aria-live="polite"
      >
        {{ titre }}
      </h3>
      <InterrupteurChoix
        :model-value="vue"
        :options="options"
        :etiquette="t('instances.calendrier.vue_etiquette')"
        @update:model-value="(v) => emit('update:vue', v as VueCalendrier)"
      />
      <div
        v-if="$slots['action']"
        class="action"
      >
        <slot name="action" />
      </div>
    </div>

    <div
      v-if="vue === 'semaine'"
      class="grille semaine"
    >
      <ol class="jours">
        <li
          v-for="iso in semaine"
          :key="iso"
          class="jour"
          :class="{ aujourdhui: iso === aujourdhui }"
          :aria-current="iso === aujourdhui ? 'date' : undefined"
        >
          <time
            class="jour-date"
            :datetime="iso"
          >{{ etiquetteJour(iso) }}</time>
          <ul
            v-if="seancesDe(iso).length > 0"
            class="seances"
          >
            <li
              v-for="s in seancesDe(iso)"
              :key="s.id"
              class="seance"
              :class="`type-${s.typeInstance}`"
              :title="detail(s)"
            >
              <IdLink
                :id="s.id"
                :titre="s.titre"
              />
              <span class="meta">{{ libelleType(s.typeInstance) }} · {{ t('instances.calendrier.duree', { n: nombre(s.dureeMin) }) }}</span>
              <span class="meta remplissage"><span>{{ t('instances.sujets', s.decisions) }}</span> · <span :class="{ pleine: s.pleine }">{{ t(s.pleine ? 'instances.pleine' : 'instances.non_pleine') }}</span></span>
              <span class="meta detail">{{ enTete(s) }} · {{ libelleStatut('instance', s.statut) }} · {{ t('instances.calendrier.duree', { n: nombre(s.dureeMin) }) }} · {{ t('instances.decisions_inscrites', s.decisions) }}</span>
            </li>
          </ul>
          <p
            v-else
            class="vide"
          >
            {{ t('instances.calendrier.aucune_seance') }}
          </p>
        </li>
      </ol>
    </div>

    <div
      v-else
      class="grille mois"
    >
      <div
        class="entetes"
        aria-hidden="true"
      >
        <span
          v-for="(n, i) in entetesSemaine"
          :key="i"
        >{{ n }}</span>
      </div>
      <p
        v-if="moisSansSeance"
        class="vide vide-periode"
      >
        {{ t('instances.calendrier.aucune_seance') }}
      </p>
      <ol class="jours">
        <template
          v-for="(sem, r) in mois"
          :key="r"
        >
          <li
            v-for="c in sem"
            :key="c.iso"
            class="jour"
            :class="{ aujourdhui: c.iso === aujourdhui, 'hors-mois': !c.dansMois, 'sans-seance': nombreSeances(c.iso) === 0 }"
            :aria-current="c.iso === aujourdhui ? 'date' : undefined"
          >
            <time
              class="jour-date"
              :datetime="c.iso"
            >
              <span class="jour-long">{{ etiquetteJour(c.iso) }}</span>
              <span
                class="jour-numero"
                aria-hidden="true"
              >{{ formaterDate(c.iso, 'jourNumero') }}</span>
            </time>
            <ul
              v-if="seancesDe(c.iso).length > 0"
              class="seances"
            >
              <li
                v-for="s in seancesDe(c.iso)"
                :key="s.id"
                class="seance"
                :class="`type-${s.typeInstance}`"
                :title="detail(s)"
              >
                <IdLink
                  :id="s.id"
                  :titre="s.titre"
                />
                <span class="meta">{{ libelleType(s.typeInstance) }} · {{ t('instances.calendrier.duree', { n: nombre(s.dureeMin) }) }}</span>
                <span class="meta remplissage"><span>{{ t('instances.sujets', s.decisions) }}</span> · <span :class="{ pleine: s.pleine }">{{ t(s.pleine ? 'instances.pleine' : 'instances.non_pleine') }}</span></span>
                <span class="meta detail">{{ enTete(s) }} · {{ libelleStatut('instance', s.statut) }} · {{ t('instances.calendrier.duree', { n: nombre(s.dureeMin) }) }} · {{ t('instances.decisions_inscrites', s.decisions) }}</span>
              </li>
            </ul>
            <p
              v-else
              class="vide"
            >
              {{ t('instances.calendrier.aucune_seance') }}
            </p>
          </li>
        </template>
      </ol>
    </div>
  </Carte>
</template>

<style scoped>
.remplissage .pleine { font-weight: 700; color: var(--texte-ecart, var(--texte)); }
.seance .detail { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
/* Pas de survol au doigt : sous 40 rem les jours sont empilés, il y a la place, le détail reste visible. */
@media (max-width: 40rem) { .seance .detail { position: static; width: auto; height: auto; overflow: visible; clip-path: none; white-space: normal; } }
.barre { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem 0.9rem; margin-bottom: 0.9rem; }
.navigation { display: inline-flex; gap: 0.3rem; }
.fleche.precedent::before { content: '\2039'; }
.fleche.suivant::before { content: '\203A'; }
.periode { margin: 0; font-size: 1.05rem; font-weight: 600; flex: 1 1 12rem; min-width: 0; }
.periode::first-letter, .jour-date::first-letter { text-transform: uppercase; }
.action { margin-left: auto; }
.jours { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
@media (max-width: 56.25rem) { .jours { grid-template-columns: minmax(0, 1fr); } }
.jour { min-width: 0; padding: 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); }
.jour.aujourdhui { background: var(--calendrier-aujourdhui); border-color: var(--couleur-accent); }
.jour.hors-mois { background: var(--calendrier-hors-mois); color: var(--texte-secondaire); }
.jour-date { display: block; margin-bottom: 0.35rem; font-size: 0.8125rem; font-weight: 600; color: var(--texte-secondaire); }
.aujourdhui .jour-date { color: var(--texte); }
.jour-numero { display: none; }
.seances { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.4rem; }
@media (max-width: 56.25rem) { .seances { grid-template-columns: minmax(0, 1fr); } }
.seance { position: relative; display: grid; gap: 0.15rem; justify-items: start; min-width: 0; padding: 0.35rem 0.5rem; border-radius: var(--rayon-petit); border-left: 4px solid var(--trait-type, var(--bordure-forte)); background: var(--calendrier-seance-fond); overflow-wrap: anywhere; }
/* Toute la carte ouvre la séance : le lien s'étend sur la carte (D4). */
.seance :deep(a)::after { content: ''; position: absolute; inset: 0; }
.seance.type-comite_portefeuille { --trait-type: var(--calendrier-comite-portefeuille); }
.seance.type-comite_dsi { --trait-type: var(--calendrier-comite-dsi); }
.seance.type-comite_investissement { --trait-type: var(--calendrier-comite-investissement); }
.seance.type-comite_mep { --trait-type: var(--calendrier-comite-mep); }
.seance.type-revue_architecture { --trait-type: var(--calendrier-revue-architecture); }
.meta { font-size: 0.75rem; color: var(--texte-secondaire); }
.vide { margin: 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
.entetes { display: none; }
.vide-periode { margin-bottom: 0.5rem; }

/* Étroit : un jour par ligne ; le mois ne garde que les jours du mois qui ont des séances. */
.mois .jour.sans-seance, .mois .jour.hors-mois { display: none; }
.mois .jour.aujourdhui { display: block; }
.mois .jour-long { position: static; width: auto; height: auto; overflow: visible; clip-path: none; }

@media (min-width: 56rem) {
  .vide-periode { display: none; }
  .semaine .jours { grid-template-columns: repeat(5, minmax(0, 1fr)); align-items: start; }
  .mois .entetes { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 0.5rem; margin-bottom: 0.35rem; font-size: 0.75rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--texte-secondaire); text-align: center; }
  .mois .jours { grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 0.35rem; }
  .mois .jour { min-height: 5.5rem; padding: 0.3rem; }
  .mois .jour.sans-seance, .mois .jour.hors-mois { display: block; }
  .mois .jour-long { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .mois .jour-numero { display: inline; font-size: 0.8125rem; }
  .mois .vide { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .mois .meta { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .mois .jours { gap: 0.25rem; }
  .mois .jour { padding: 0.2rem; }
  .mois .seance { padding: 0.15rem 0.2rem; }
  .mois .seance :deep(.id-link) { font-size: 0.7rem; padding: 0 0.2rem; white-space: normal; overflow-wrap: anywhere; }
  .mois .seance :deep(.id-libelle) { font-size: 0.7rem; }
}
</style>
