<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ConformiteApi, NiveauConformiteApi, PropositionsVerdictsLuesApi } from '~/api/adequation.types'
import IdLink from '~/components/socle/IdLink.vue'
import PropositionVerdict from '~/components/notation/PropositionVerdict.vue'
import { lienFiche } from '~/utils/ids'
import type { Geste } from '~/utils/notation'
import type { BrouillonAdequation } from '~/composables/useAdequationBrouillon'

/**
 * « Conformité à l'architecture » de l'onglet Adéquation technique : une seule liste en accordéon (famille dépliable, règles dessous). On note au niveau qu'on veut :
 * règle par règle (3 niveaux + N/A), famille directement, ou note globale seule ; chaque niveau est forçable par le stylo qui ouvre un panneau sur place.
 * Le front n'affiche que ce que rend le serveur (`conformite`, calculé sur le brouillon par l'aperçu) : la cascade n'est jamais recalculée ici.
 */
const props = defineProps<{ conformite: ConformiteApi; modifiable: boolean; application: string; propositions: PropositionsVerdictsLuesApi | null; gestePropositions: Geste }>()
const emit = defineEmits<{ change: [] }>()
const brouillon = defineModel<BrouillonAdequation>('brouillon', { required: true })
const { t } = useI18n()
const NIVEAUX: readonly NiveauConformiteApi[] = ['conforme', 'moyennement_conforme', 'non_conforme', 'non_applicable']
/** Note globale d'un niveau et niveau d'une note : barème et table rendus par le serveur (le front ne les connaît pas). */
const noteDuNiveau = (n: Exclude<NiveauConformiteApi, 'non_applicable'>): string => String(props.conformite.bareme[n])
const niveauDeNote = (n: string): NiveauConformiteApi | '' => (n === '' ? '' : props.conformite.niveauxDesNotes[Number(n) - 1] ?? '')
const libelle = (n: NiveauConformiteApi): string => t(`adequation.niveau.${n}`)
const libelleCourt = (n: NiveauConformiteApi): string => (n === 'moyennement_conforme' ? t('adequation.niveau.moyennement_conforme_court') : libelle(n))
const couleur = (n: NiveauConformiteApi | null): 'conforme' | 'attente' | 'ecart' | 'brouillon' => (n === 'conforme' ? 'conforme' : n === 'moyennement_conforme' ? 'attente' : n === 'non_conforme' ? 'ecart' : 'brouillon')

const globale = computed(() => props.conformite)
const proposeeDe = (regle: string) => props.propositions?.propositions.find((p) => p.regle === regle) ?? null
/** Une famille qui porte une proposition de l'assistant s'ouvre d'office : c'est ce qu'il y a à traiter. */
const ouvertes = reactive(new Set<string>(props.conformite.familles.filter((f) => f.regles.some((r) => proposeeDe(r.id) !== null)).map((f) => f.famille).concat('securite')))
const basculer = (f: string): void => { if (ouvertes.has(f)) ouvertes.delete(f); else ouvertes.add(f) }
const libelleFamille = (f: string): string => t(`adequation.famille.${f}`)

const poser = (regle: string, n: NiveauConformiteApi): void => {
  if (!props.modifiable) return
  brouillon.value.verdicts[regle] = brouillon.value.verdicts[regle] === n ? '' : n
}

/** Panneau de forçage ouvert : `famille:<clé>` ou `globale`. */
const panneau = ref<{ cible: string; niveau: NiveauConformiteApi | ''; motif: string } | null>(null)
const ouvrirPanneau = (cible: string): void => {
  if (cible === 'globale') {
    const g = brouillon.value.globale
    panneau.value = { cible, niveau: niveauDeNote(g.note), motif: g.motif }
    return
  }
  const f = brouillon.value.familles[cible.slice(8)]
  panneau.value = { cible, niveau: f?.niveau ?? '', motif: f?.motif ?? '' }
}
/** Le motif d'un forçage est facultatif (décision du porteur). */
const valider = (): void => {
  const p = panneau.value
  if (p === null) return
  if (p.cible === 'globale') brouillon.value.globale = { note: p.niveau === '' || p.niveau === 'non_applicable' ? '' : noteDuNiveau(p.niveau), motif: p.niveau === '' ? '' : p.motif }
  else brouillon.value.familles[p.cible.slice(8)] = { niveau: p.niveau, motif: p.niveau === '' ? '' : p.motif }
  panneau.value = null
}
const choixPanneau = computed<readonly NiveauConformiteApi[]>(() => (panneau.value?.cible === 'globale' ? NIVEAUX.filter((n) => n !== 'non_applicable') : NIVEAUX))
const comment = computed(() => {
  const familles = props.conformite.familles.flatMap((f) => (f.effectif === null || f.effectif === 'non_applicable' ? [] : [libelleCourt(f.effectif).toLowerCase()]))
  return familles.length === 0
    ? t('adequation.architecture.comment_vide')
    : t('adequation.architecture.comment', { familles: familles.join(', '), note: props.conformite.calculee ?? '' })
})
</script>

<template>
  <Carte :titre="t('adequation.architecture.titre')">
    <template #action>
      <span class="globale">
        {{ t('adequation.architecture.note_globale') }}
        <b
          v-if="globale.note !== null"
          class="note"
        >{{ globale.note }}</b>
        <b v-else>—</b>
        <Pill
          :libelle="t(globale.etat === 'forcee' ? 'adequation.architecture.forcee' : globale.etat === 'saisie' ? 'adequation.architecture.saisi' : 'adequation.architecture.calculee')"
          :couleur="globale.etat === 'forcee' ? 'attente' : 'brouillon'"
          :title="globale.globale?.motif ?? undefined"
        />
        <button
          v-if="modifiable"
          type="button"
          class="stylo"
          :aria-label="t('adequation.architecture.forcer', { cible: t('adequation.architecture.note_globale') })"
          @click="ouvrirPanneau('globale')"
        >{{ t('adequation.symbole.stylo') }}</button>
      </span>
    </template>
    <p class="aide">
      {{ t('adequation.architecture.aide') }}
    </p>
    <div
      v-if="panneau?.cible === 'globale'"
      class="panneau"
    >
      <b>{{ t('adequation.architecture.panneau_globale') }}</b>
      <div class="choix">
        <button
          type="button"
          :class="{ coche: panneau.niveau === '' }"
          :aria-pressed="panneau.niveau === ''"
          @click="panneau.niveau = ''"
        >
          {{ t('adequation.architecture.suivre') }}
        </button>
        <button
          v-for="n in choixPanneau"
          :key="n"
          type="button"
          :class="{ coche: panneau.niveau === n }"
          :aria-pressed="panneau.niveau === n"
          @click="panneau.niveau = n"
        >
          {{ libelleCourt(n) }}
        </button>
      </div>
      <label class="motif">{{ t('adequation.architecture.motif') }}
        <input
          v-model="panneau.motif"
          :maxlength="panneau.cible === 'globale' ? 1000 : 500"
          type="text"
        ></label>
      <span class="actions">
        <button
          type="button"
          class="bouton principal petit"
          @click="valider"
        >{{ t('adequation.architecture.valider') }}</button>
        <button
          type="button"
          class="bouton petit"
          @click="panneau = null"
        >{{ t('adequation.architecture.annuler') }}</button>
      </span>
    </div>
    <div
      class="liste"
      role="table"
    >
      <div
        class="entete"
        role="row"
      >
        <span role="columnheader">{{ t('adequation.architecture.famille') }}</span>
        <span role="columnheader">{{ t('adequation.architecture.regles_notees') }}</span>
        <span role="columnheader">{{ t('adequation.architecture.niveau') }}</span>
        <span role="columnheader"><span class="masque">{{ t('adequation.architecture.modifier') }}</span></span>
      </div>
      <template
        v-for="l in conformite.familles"
        :key="l.famille"
      >
        <div
          class="famille"
          :class="{ ouverte: ouvertes.has(l.famille) }"
          role="row"
        >
          <span role="cell"><button
            type="button"
            class="nom"
            :aria-expanded="ouvertes.has(l.famille)"
            :aria-label="t(ouvertes.has(l.famille) ? 'adequation.architecture.plier' : 'adequation.architecture.deplier', { famille: libelleFamille(l.famille) })"
            @click="basculer(l.famille)"
          >
            <span class="chevron">{{ ouvertes.has(l.famille) ? '▾' : '▸' }}</span>
            <b>{{ libelleFamille(l.famille) }}</b>
          </button></span>
          <span
            class="compte"
            role="cell"
          >{{ t('adequation.architecture.n_sur', { n: l.notees, total: l.actives }) }}</span>
          <span
            class="niveau"
            role="cell"
          >
            <template v-if="l.effectif === null">
              <span class="discret">{{ t('adequation.architecture.non_renseigne') }}</span>
            </template>
            <template v-else-if="l.effectif === 'non_applicable'">
              <span class="discret">{{ t('adequation.architecture.na_ne_compte_pas') }}</span>
            </template>
            <template v-else>
              <Pill
                :libelle="libelle(l.effectif)"
                :couleur="couleur(l.effectif)"
                :title="l.saisie?.motif ?? undefined"
              />
              <Pill
                :libelle="t(l.etat === 'force' ? 'adequation.architecture.force' : l.etat === 'saisi' ? 'adequation.architecture.saisi' : 'adequation.architecture.calcule')"
                :couleur="l.saisie ? 'attente' : 'brouillon'"
                :title="l.saisie?.motif ?? undefined"
              />
              <span
                v-if="l.etat === 'force' && l.calcule && l.calcule !== 'non_applicable'"
                class="discret"
              >{{ t('adequation.architecture.calcule_texte', { niveau: libelleCourt(l.calcule).toLowerCase() }) }}</span>
            </template>
          </span>
          <span role="cell"><button
            v-if="modifiable"
            type="button"
            class="stylo"
            :aria-label="t('adequation.architecture.forcer', { cible: libelleFamille(l.famille) })"
            :aria-expanded="panneau?.cible === `famille:${l.famille}`"
            @click="ouvrirPanneau(`famille:${l.famille}`)"
          >
            {{ t('adequation.symbole.stylo') }}
          </button></span>
        </div>
        <div
          v-if="panneau?.cible === `famille:${l.famille}`"
          class="panneau"
        >
          <b>{{ t('adequation.architecture.panneau_famille', { famille: libelleFamille(l.famille) }) }}</b>
          <div class="choix">
            <button
              type="button"
              :class="{ coche: panneau.niveau === '' }"
              :aria-pressed="panneau.niveau === ''"
              @click="panneau.niveau = ''"
            >
              {{ t('adequation.architecture.suivre') }}<span
                v-if="l.calcule && l.calcule !== 'non_applicable'"
                class="discret"
              > ({{ libelleCourt(l.calcule).toLowerCase() }})</span>
            </button>
            <button
              v-for="n in choixPanneau"
              :key="n"
              type="button"
              :class="{ coche: panneau.niveau === n }"
              :aria-pressed="panneau.niveau === n"
              @click="panneau.niveau = n"
            >
              {{ libelleCourt(n) }}
            </button>
          </div>
          <label class="motif">{{ t('adequation.architecture.motif') }}
            <input
              v-model="panneau.motif"
              :maxlength="panneau.cible === 'globale' ? 1000 : 500"
              type="text"
            ></label>
          <span class="actions">
            <button
              type="button"
              class="bouton principal petit"
              @click="valider"
            >{{ t('adequation.architecture.valider') }}</button>
            <button
              type="button"
              class="bouton petit"
              @click="panneau = null"
            >{{ t('adequation.architecture.annuler') }}</button>
          </span>
          <small class="discret">{{ t('adequation.architecture.apres_validation') }}</small>
        </div>
        <template v-if="ouvertes.has(l.famille)">
          <div
            v-for="r in l.regles"
            :key="r.id"
            class="regle"
            role="row"
          >
            <span
              class="libelle"
              role="cell"
            ><IdLink :id="r.id" />
              <NuxtLink
                :to="lienFiche(r.id)"
                class="titre-regle"
              >{{ r.titre }}</NuxtLink><small
                v-if="r.retiree"
                class="discret"
              > {{ t('adequation.architecture.retiree') }}</small></span>
            <span role="cell"><span
              class="segments"
              role="group"
              :aria-label="t('adequation.architecture.regle_niveau', { regle: r.id })"
            >
              <button
                v-for="n in NIVEAUX"
                :key="n"
                type="button"
                :aria-pressed="brouillon.verdicts[r.id] === n"
                :class="[{ coche: brouillon.verdicts[r.id] === n }, `n-${n}`]"
                :disabled="!modifiable"
                @click="poser(r.id, n)"
              >{{ n === 'non_applicable' ? t('adequation.niveau.non_applicable') : libelleCourt(n) }}</button>
            </span></span>
            <span
              v-if="brouillon.verdicts[r.id] === 'non_applicable'"
              class="raison"
              role="cell"
            ><label>{{ t('adequation.niveau.raison_na') }}
              <input
                v-model="brouillon.raisons[r.id]"
                type="text"
                maxlength="500"
                :readonly="!modifiable"
              ></label></span>
            <span
              v-else-if="brouillon.verdicts[r.id] === 'moyennement_conforme' || brouillon.verdicts[r.id] === 'non_conforme'"
              class="raison"
              role="cell"
            ><label>{{ t('adequation.niveau.explication') }}
              <input
                v-model="brouillon.explications[r.id]"
                type="text"
                maxlength="2000"
                :readonly="!modifiable"
              ></label></span>
            <PropositionVerdict
              v-if="proposeeDe(r.id) !== null && r.verdict === null"
              :application="application"
              :proposition="proposeeDe(r.id)!"
              :geste="gestePropositions"
              @change="emit('change')"
            />
          </div>
        </template>
      </template>
    </div>
    <p class="comment">
      {{ comment }}
    </p>
    <slot />
  </Carte>
</template>

<style scoped>
.titre-regle { color: inherit; text-decoration: underline dotted; }
.titre-regle:hover { color: var(--couleur-accent); }
.aide, .comment { margin: 0 0 0.6rem; color: var(--texte-secondaire); font-size: 0.82rem; }
.comment { margin: 0.7rem 0 0; }
.globale { display: inline-flex; align-items: center; gap: 0.45rem; font-size: 0.9rem; }
.note { display: inline-grid; place-items: center; min-width: 1.6rem; height: 1.6rem; border-radius: 0.4rem; background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.discret { color: var(--texte-secondaire); font-size: 0.8rem; }
.liste { display: grid; font-size: 0.88rem; }
@media (max-width: 56.25rem) { .liste { grid-template-columns: minmax(0, 1fr); } }
.entete, .famille { display: grid; grid-template-columns: 11rem 8rem minmax(0, 1fr) 2rem; align-items: center; gap: 0.5rem; padding: 0.4rem 0.5rem; }
.entete { font-size: 0.72rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--texte-secondaire); }
.famille { border-top: 1px solid var(--bordure); }
@media (max-width: 40rem) {
  .entete { display: none; }
  .famille { grid-template-columns: minmax(0, 1fr) auto; gap: 0.3rem 0.5rem; padding: 0.6rem 0.5rem; }
  .famille > :first-child { grid-column: 1 / -1; }
  .famille > .niveau { grid-column: 1 / -1; }
}
.famille.ouverte { background: color-mix(in srgb, var(--couleur-accent) 8%, var(--surface)); }
.nom { all: unset; cursor: pointer; display: inline-flex; gap: 0.4rem; align-items: center; }
.nom:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.chevron { color: var(--couleur-accent); width: 1rem; }
.niveau { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; }
.stylo { all: unset; cursor: pointer; display: inline-grid; place-items: center; width: 1.7rem; height: 1.7rem; border: 1px solid var(--bordure); border-radius: 0.4rem; color: var(--couleur-accent); }
.stylo:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.regle { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.6rem; align-items: center; padding: 0.3rem 0.5rem 0.3rem 1.8rem; }
.libelle code { font-size: 0.78rem; padding: 0.05rem 0.35rem; border-radius: 0.3rem; background: var(--surface-douce); margin-right: 0.3rem; }
.segments { display: inline-flex; border: 1px solid var(--bordure-forte); border-radius: 0.4rem; overflow: hidden; }
.segments button { all: unset; cursor: pointer; padding: 0.25rem 0.6rem; font-size: 0.8rem; border-right: 1px solid var(--bordure); background: var(--surface); }
.segments button:last-child { border-right: 0; }
.segments button.coche { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.segments button:disabled { cursor: default; }
.segments button:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: -2px; }
.panneau { display: grid; gap: 0.5rem; margin: 0.4rem 0; padding: 0.7rem 0.9rem; border: 1px solid var(--statut-attente); border-radius: var(--rayon); background: color-mix(in srgb, var(--statut-attente) 6%, var(--surface)); }
@media (max-width: 56.25rem) { .panneau { grid-template-columns: minmax(0, 1fr); } }
.choix { display: flex; flex-wrap: wrap; gap: 0; border: 1px solid var(--bordure-forte); border-radius: 0.4rem; overflow: hidden; width: fit-content; }
.choix button { all: unset; cursor: pointer; padding: 0.3rem 0.7rem; font-size: 0.84rem; border-right: 1px solid var(--bordure); background: var(--surface); }
.choix button:last-child { border-right: 0; }
.choix button.coche { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.choix button:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: -2px; }
.motif { display: flex; gap: 0.6rem; align-items: center; font-size: 0.84rem; }
.motif input { flex: 1; font: inherit; padding: 0.35rem 0.5rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.actions { display: flex; gap: 0.5rem; }
@media (max-width: 47.5rem) { .entete, .famille { grid-template-columns: 1fr 1fr; } .regle { grid-template-columns: 1fr; } }
.masque { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.raison { grid-column: 1 / -1; font-size: 0.82rem; }
.raison label { display: flex; gap: 0.6rem; align-items: center; }
.raison input { flex: 1; font: inherit; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
</style>
