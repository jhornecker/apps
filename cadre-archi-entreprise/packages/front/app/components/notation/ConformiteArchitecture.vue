<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { cleNiveau, lignesFamilles, noteGlobale, REGLES, type EtatTechnique, type Niveau } from '~/utils/fiches/adequation-simulee'

/**
 * « Conformité à l'architecture » de l'onglet Adéquation technique : une seule liste en accordéon (famille dépliable, règles dessous). On note au niveau qu'on veut :
 * règle par règle (3 niveaux + N/A), famille directement, ou note globale seule ; chaque niveau est forçable par le stylo qui ouvre un panneau sur place.
 * SIMULÉ en maquette (utils/fiches/adequation-simulee.ts) : le serveur ne porte pas encore ces verdicts ni la cascade.
 */
const props = defineProps<{ modifiable: boolean }>()
const etat = defineModel<EtatTechnique>('etat', { required: true })
const { t } = useI18n()
const NIVEAUX: readonly Niveau[] = ['conforme', 'moyen', 'non_conforme', 'na']
const libelleCourt = (n: Niveau): string => t(n === 'moyen' ? 'adequation.niveau.moyen_court' : cleNiveau(n))
const couleur = (n: Niveau | null): 'conforme' | 'attente' | 'ecart' | 'brouillon' => (n === 'conforme' ? 'conforme' : n === 'moyen' ? 'attente' : n === 'non_conforme' ? 'ecart' : 'brouillon')

const lignes = computed(() => lignesFamilles(etat.value))
const globale = computed(() => noteGlobale(etat.value))
const ouvertes = reactive(new Set<string>(['securite']))
const basculer = (f: string): void => { if (ouvertes.has(f)) ouvertes.delete(f); else ouvertes.add(f) }
const libelleFamille = (f: string): string => t(`adequation.famille.${f}`)

const poser = (regle: string, n: Niveau): void => {
  if (!props.modifiable) return
  etat.value = { ...etat.value, verdicts: { ...etat.value.verdicts, [regle]: etat.value.verdicts[regle] === n ? null : n } }
}

/** Panneau de forçage ouvert : `famille:<clé>` ou `globale`. */
const panneau = ref<{ cible: string; niveau: Niveau | ''; motif: string } | null>(null)
const ouvrirPanneau = (cible: string): void => {
  const f = cible === 'globale' ? etat.value.globale : etat.value.familles[cible.slice(8)] ?? null
  panneau.value = { cible, niveau: f?.niveau ?? '', motif: f?.motif ?? '' }
}
const aCalcul = (cible: string): boolean => (cible === 'globale' ? globale.value.calculee !== null : (lignes.value.find((l) => l.famille === cible.slice(8))?.calcule ?? null) !== null && lignes.value.find((l) => l.famille === cible.slice(8))?.calcule !== 'na')
/** Un niveau qui remplace un calcul demande un motif ; saisi sans règle notée, non. */
const motifRequis = computed(() => panneau.value !== null && panneau.value.niveau !== '' && aCalcul(panneau.value.cible))
const valide = computed(() => panneau.value !== null && (panneau.value.niveau === '' || !motifRequis.value || panneau.value.motif.trim() !== ''))
const valider = (): void => {
  const p = panneau.value
  if (p === null || !valide.value) return
  const valeur = p.niveau === '' ? null : { niveau: p.niveau, motif: p.motif.trim() }
  etat.value = p.cible === 'globale' ? { ...etat.value, globale: valeur } : { ...etat.value, familles: { ...etat.value.familles, [p.cible.slice(8)]: valeur } }
  panneau.value = null
}
const choixPanneau = computed<readonly Niveau[]>(() => (panneau.value?.cible === 'globale' ? NIVEAUX.filter((n) => n !== 'na') : NIVEAUX))
const comment = computed(() => (globale.value.familles.length === 0
  ? t('adequation.architecture.comment_vide')
  : t('adequation.architecture.comment', { familles: globale.value.familles.join(', '), note: globale.value.calculee ?? '' })))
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
          :libelle="t(globale.force ? 'adequation.architecture.forcee' : 'adequation.architecture.calculee')"
          :couleur="globale.force ? 'attente' : 'brouillon'"
          :title="globale.force?.motif"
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
          @click="panneau.niveau = ''"
        >
          {{ t('adequation.architecture.suivre') }}
        </button>
        <button
          v-for="n in choixPanneau"
          :key="n"
          type="button"
          :class="{ coche: panneau.niveau === n }"
          @click="panneau.niveau = n"
        >
          {{ libelleCourt(n) }}
        </button>
      </div>
      <label class="motif">{{ t('adequation.architecture.motif') }}
        <input
          v-model="panneau.motif"
          type="text"
          :placeholder="motifRequis ? t('adequation.architecture.motif_aide') : ''"
        ></label>
      <span class="actions">
        <button
          type="button"
          class="bouton principal petit"
          :disabled="!valide"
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
        <span />
      </div>
      <template
        v-for="l in lignes"
        :key="l.famille"
      >
        <div
          class="famille"
          :class="{ ouverte: ouvertes.has(l.famille) }"
          role="row"
        >
          <button
            type="button"
            class="nom"
            :aria-expanded="ouvertes.has(l.famille)"
            :aria-label="t(ouvertes.has(l.famille) ? 'adequation.architecture.plier' : 'adequation.architecture.deplier', { famille: libelleFamille(l.famille) })"
            @click="basculer(l.famille)"
          >
            <span class="chevron">{{ ouvertes.has(l.famille) ? '▾' : '▸' }}</span>
            <b>{{ libelleFamille(l.famille) }}</b>
          </button>
          <span class="compte">{{ t('adequation.architecture.n_sur', { n: l.notees, total: l.total }) }}</span>
          <span class="niveau">
            <template v-if="l.niveau === null">
              <span class="discret">{{ t('adequation.architecture.non_renseigne') }}</span>
            </template>
            <template v-else-if="l.niveau === 'na'">
              <span class="discret">{{ t('adequation.architecture.na_ne_compte_pas') }}</span>
            </template>
            <template v-else>
              <Pill
                :libelle="t(cleNiveau(l.niveau))"
                :couleur="couleur(l.niveau)"
                :title="l.force?.motif"
              />
              <Pill
                :libelle="t(l.force ? (l.notees > 0 ? 'adequation.architecture.force' : 'adequation.architecture.saisi') : 'adequation.architecture.calcule')"
                :couleur="l.force ? 'attente' : 'brouillon'"
                :title="l.force?.motif"
              />
              <span
                v-if="l.force && l.notees > 0 && l.calcule && l.calcule !== 'na'"
                class="discret"
              >{{ t('adequation.architecture.calcule_texte', { niveau: libelleCourt(l.calcule).toLowerCase() }) }}</span>
            </template>
          </span>
          <button
            v-if="modifiable"
            type="button"
            class="stylo"
            :aria-label="t('adequation.architecture.forcer', { cible: libelleFamille(l.famille) })"
            @click="ouvrirPanneau(`famille:${l.famille}`)"
          >
            {{ t('adequation.symbole.stylo') }}
          </button>
          <span v-else />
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
              @click="panneau.niveau = ''"
            >
              {{ t('adequation.architecture.suivre') }}<span
                v-if="l.calcule && l.calcule !== 'na'"
                class="discret"
              > ({{ libelleCourt(l.calcule).toLowerCase() }})</span>
            </button>
            <button
              v-for="n in choixPanneau"
              :key="n"
              type="button"
              :class="{ coche: panneau.niveau === n }"
              @click="panneau.niveau = n"
            >
              {{ libelleCourt(n) }}
            </button>
          </div>
          <label class="motif">{{ t('adequation.architecture.motif') }}
            <input
              v-model="panneau.motif"
              type="text"
              :placeholder="motifRequis ? t('adequation.architecture.motif_aide') : ''"
            ></label>
          <span class="actions">
            <button
              type="button"
              class="bouton principal petit"
              :disabled="!valide"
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
            v-for="r in REGLES[l.famille] ?? []"
            :key="r.id"
            class="regle"
            role="row"
          >
            <span class="libelle"><code>{{ r.id }}</code> {{ r.libelle }}</span>
            <span
              class="segments"
              role="radiogroup"
              :aria-label="t('adequation.architecture.regle_niveau', { regle: r.id })"
            >
              <button
                v-for="n in NIVEAUX"
                :key="n"
                type="button"
                role="radio"
                :aria-checked="etat.verdicts[r.id] === n"
                :class="[{ coche: etat.verdicts[r.id] === n }, `n-${n}`]"
                :disabled="!modifiable"
                @click="poser(r.id, n)"
              >{{ n === 'na' ? 'N/A' : libelleCourt(n) }}</button>
            </span>
          </div>
        </template>
      </template>
    </div>
    <p class="comment">
      {{ comment }}
    </p>
  </Carte>
</template>

<style scoped>
.aide, .comment { margin: 0 0 0.6rem; color: var(--texte-secondaire); font-size: 0.82rem; }
.comment { margin: 0.7rem 0 0; }
.globale { display: inline-flex; align-items: center; gap: 0.45rem; font-size: 0.9rem; }
.note { display: inline-grid; place-items: center; min-width: 1.6rem; height: 1.6rem; border-radius: 0.4rem; background: var(--couleur-accent); color: #fff; }
.discret { color: var(--texte-secondaire); font-size: 0.8rem; }
.liste { display: grid; font-size: 0.88rem; }
.entete, .famille { display: grid; grid-template-columns: 11rem 8rem minmax(0, 1fr) 2rem; align-items: center; gap: 0.5rem; padding: 0.4rem 0.5rem; }
.entete { font-size: 0.72rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--texte-secondaire); }
.famille { border-top: 1px solid var(--bordure); }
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
.segments button.coche { background: var(--couleur-accent); color: #fff; }
.segments button:disabled { cursor: default; }
.segments button:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: -2px; }
.panneau { display: grid; gap: 0.5rem; margin: 0.4rem 0; padding: 0.7rem 0.9rem; border: 1px solid var(--statut-attente); border-radius: var(--rayon); background: color-mix(in srgb, var(--statut-attente) 6%, var(--surface)); }
.choix { display: flex; flex-wrap: wrap; gap: 0; border: 1px solid var(--bordure-forte); border-radius: 0.4rem; overflow: hidden; width: fit-content; }
.choix button { all: unset; cursor: pointer; padding: 0.3rem 0.7rem; font-size: 0.84rem; border-right: 1px solid var(--bordure); background: var(--surface); }
.choix button:last-child { border-right: 0; }
.choix button.coche { background: var(--couleur-accent); color: #fff; }
.choix button:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: -2px; }
.motif { display: flex; gap: 0.6rem; align-items: center; font-size: 0.84rem; }
.motif input { flex: 1; font: inherit; padding: 0.35rem 0.5rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.actions { display: flex; gap: 0.5rem; }
@media (max-width: 47.5rem) { .entete, .famille { grid-template-columns: 1fr 1fr; } .regle { grid-template-columns: 1fr; } }
</style>
