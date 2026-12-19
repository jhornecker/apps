<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ConformiteApi, NiveauConformiteApi, PropositionsVerdictsLuesApi } from '~/api/adequation.types'
import DialogueRaison from '~/components/notation/DialogueRaison.vue'
import IdLink from '~/components/socle/IdLink.vue'
import PropositionVerdict from '~/components/notation/PropositionVerdict.vue'
import { lienFiche } from '~/utils/ids'
import type { Geste } from '~/utils/notation'
import type { BrouillonAdequation, useAdequationBrouillon } from '~/composables/useAdequationBrouillon'

/**
 * « Conformité à l'architecture » de l'onglet Adéquation technique : une seule liste en accordéon (famille dépliable, règles dessous). On note au niveau qu'on veut :
 * règle par règle (3 niveaux + N/A), famille directement, ou note globale seule ; chaque niveau est forçable par le stylo qui ouvre un panneau sur place.
 * Chaque verdict s'écrit au clic (`ecriture`, une commande par geste) ; un motif obligatoire (N/A, niveau forcé) se saisit dans une fenêtre « Raison » (rien n'est écrit avant Valider),
 * le motif facultatif d'une règle est un champ en place, écrit à la sortie du champ. Le front n'affiche que ce que rend le serveur : la cascade n'est jamais recalculée ici.
 */
const props = defineProps<{
  conformite: ConformiteApi; modifiable: boolean; application: string; propositions: PropositionsVerdictsLuesApi | null; gestePropositions: Geste
  ecriture: ReturnType<typeof useAdequationBrouillon>['conformite']
}>()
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

/** Fenêtre « Raison » ouverte : le geste n'est écrit qu'à Valider. */
const raison = ref<{ cible: string; niveau: NiveauConformiteApi; depart: string; titre: string } | null>(null)
const poser = (regle: string, n: NiveauConformiteApi): void => {
  if (!props.modifiable) return
  const actuel = brouillon.value.verdicts[regle]
  if (n === 'non_applicable' && actuel !== n) {
    raison.value = { cible: `regle:${regle}`, niveau: n, depart: brouillon.value.raisons[regle] ?? '', titre: t('adequation.raison.titre_na', { regle }) }
    return
  }
  void props.ecriture.ecrireVerdict(regle, actuel === n ? '' : n)
}
/** « Effacer le verdict » : la règle revient à « non notée » sur le serveur (niveau nul), puis la cascade est relue (rejeu 19/12, B1). */
const effacer = (regle: string): void => { if (props.modifiable) void props.ecriture.ecrireVerdict(regle, '') }
const modifierRaison = (regle: string): void => {
  raison.value = { cible: `regle:${regle}`, niveau: 'non_applicable', depart: brouillon.value.raisons[regle] ?? '', titre: t('adequation.raison.titre_na', { regle }) }
}

/** Panneau de choix de niveau ouvert : `famille:<clé>` ou `globale`. Choisir un niveau demande la raison (fenêtre) ; « Suivre le calcul » s'écrit tout de suite. */
const panneau = ref<{ cible: string; niveau: NiveauConformiteApi | '' } | null>(null)
const ouvrirPanneau = (cible: string): void => {
  if (cible === 'globale') panneau.value = { cible, niveau: niveauDeNote(brouillon.value.globale.note) }
  else panneau.value = { cible, niveau: brouillon.value.familles[cible.slice(8)]?.niveau ?? '' }
}
const choisir = (n: NiveauConformiteApi | ''): void => {
  const p = panneau.value
  if (p === null) return
  panneau.value = null
  if (n === '') {
    void (p.cible === 'globale' ? props.ecriture.ecrireGlobale('') : props.ecriture.ecrireFamille(p.cible.slice(8), ''))
    return
  }
  const globaleCible = p.cible === 'globale'
  raison.value = {
    cible: p.cible, niveau: n,
    depart: globaleCible ? brouillon.value.globale.motif : (brouillon.value.familles[p.cible.slice(8)]?.motif ?? ''),
    titre: globaleCible ? t('adequation.raison.titre_globale') : t('adequation.raison.titre_famille', { famille: libelleFamille(p.cible.slice(8)) }),
  }
}
const valideRaison = (texte: string): void => {
  const r = raison.value
  if (r === null) return
  raison.value = null
  if (r.cible.startsWith('regle:')) void props.ecriture.ecrireVerdict(r.cible.slice(6), 'non_applicable', texte)
  else if (r.cible === 'globale') void props.ecriture.ecrireGlobale(r.niveau === 'non_applicable' ? '' : noteDuNiveau(r.niveau), texte)
  else void props.ecriture.ecrireFamille(r.cible.slice(8), r.niveau, texte)
}
const ligne = (cle: string) => props.ecriture.lignes[cle] ?? null
/** Motif facultatif d'une règle : écrit à la sortie du champ (jamais seulement à Entrée). */
const sortieExplication = (regle: string): void => { void props.ecriture.ecrireExplication(regle) }
const avecExplication = (regle: string): boolean => {
  const n = brouillon.value.verdicts[regle]
  return n === 'moyennement_conforme' || n === 'non_conforme'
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
        <span
          v-if="ligne('globale')"
          class="retour"
          :class="ligne('globale')!.etat"
          :role="ligne('globale')!.etat === 'erreur' ? 'alert' : 'status'"
        >{{ ligne('globale')!.etat === 'erreur' ? ligne('globale')!.message : t('adequation.architecture.enregistre') }}</span>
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
          @click="choisir('')"
        >
          {{ t('adequation.architecture.suivre') }}
        </button>
        <button
          v-for="n in choixPanneau"
          :key="n"
          type="button"
          :class="{ coche: panneau.niveau === n }"
          :aria-pressed="panneau.niveau === n"
          @click="choisir(n)"
        >
          {{ libelleCourt(n) }}
        </button>
      </div>
      <span class="actions"><button
        type="button"
        class="bouton petit"
        @click="panneau = null"
      >{{ t('adequation.architecture.fermer_panneau') }}</button></span>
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
            <span
              v-if="ligne(`famille:${l.famille}`)"
              class="retour"
              :class="ligne(`famille:${l.famille}`)!.etat"
              :role="ligne(`famille:${l.famille}`)!.etat === 'erreur' ? 'alert' : 'status'"
            >{{ ligne(`famille:${l.famille}`)!.etat === 'erreur' ? ligne(`famille:${l.famille}`)!.message : t('adequation.architecture.enregistre') }}</span>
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
              @click="choisir('')"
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
              @click="choisir(n)"
            >
              {{ libelleCourt(n) }}
            </button>
          </div>
          <span class="actions"><button
            type="button"
            class="bouton petit"
            @click="panneau = null"
          >{{ t('adequation.architecture.fermer_panneau') }}</button></span>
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
            </span><button
              v-if="modifiable && brouillon.verdicts[r.id]"
              type="button"
              class="lien"
              :aria-label="t('adequation.architecture.effacer_verdict', { regle: r.id })"
              @click="effacer(r.id)"
            >{{ t('adequation.architecture.effacer') }}</button></span>
            <span
              v-if="ligne(`regle:${r.id}`)"
              class="retour"
              :class="ligne(`regle:${r.id}`)!.etat"
              :role="ligne(`regle:${r.id}`)!.etat === 'erreur' ? 'alert' : 'status'"
            >{{ ligne(`regle:${r.id}`)!.etat === 'erreur' ? ligne(`regle:${r.id}`)!.message : t('adequation.architecture.enregistre') }}</span>
            <span
              v-if="brouillon.verdicts[r.id] === 'non_applicable'"
              class="raison"
              role="cell"
            >{{ t('adequation.niveau.raison_na_court') }} {{ brouillon.raisons[r.id] }}<button
              v-if="modifiable"
              type="button"
              class="lien"
              @click="modifierRaison(r.id)"
            >{{ t('adequation.raison.modifier') }}</button></span>
            <span
              v-else-if="avecExplication(r.id)"
              class="raison"
              role="cell"
            ><label>{{ t('adequation.architecture.explication') }}
              <input
                v-model="brouillon.explications[r.id]"
                type="text"
                maxlength="2000"
                :readonly="!modifiable"
                @blur="sortieExplication(r.id)"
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
    <DialogueRaison
      v-if="raison !== null"
      :titre="raison.titre"
      :depart="raison.depart"
      :maximum="raison.cible === 'globale' ? 1000 : 500"
      @ferme="raison = null"
      @valide="valideRaison"
    />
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
.actions { display: flex; gap: 0.5rem; }
@media (max-width: 47.5rem) { .entete, .famille { grid-template-columns: 1fr 1fr; } .regle { grid-template-columns: 1fr; } }
.masque { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.raison { grid-column: 1 / -1; font-size: 0.82rem; }
.raison label { display: flex; gap: 0.6rem; align-items: center; }
.retour { font-size: 0.78rem; font-weight: 600; color: color-mix(in srgb, var(--statut-conforme) 60%, var(--texte)); }
.retour.erreur { color: var(--statut-ecart, #b3261e); }
.lien { all: unset; cursor: pointer; margin-left: 0.6rem; color: var(--couleur-accent); text-decoration: underline; }
.lien:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.raison input { flex: 1; font: inherit; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
</style>
