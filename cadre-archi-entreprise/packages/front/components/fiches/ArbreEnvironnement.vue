<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import IdLink from '~/components/socle/IdLink.vue'
import type { TypeObjet } from '~/composables/useI18nStatut'
import { lireErreurApi } from '~/utils/actions'
import { BRANCHES, attributDe, brouillonRapide, niveauBranche, niveauLigne, sectionDe, type BrancheConfig, type NiveauEtat } from '~/utils/environnement'
import type { FicheVue, LigneLienVue } from '~/utils/fiches/types'
import type { DependancesInitiativeApi } from '~/utils/dependances'
import type { Reference } from '~/utils/references'
import PastilleEtat from './PastilleEtat.vue'
import SectionLiens from './SectionLiens.vue'

/**
 * « Environnement de l'initiative » : l'initiative se démultiplie en branches (gaps, non-conformités, applications, règles,
 * décisions, dépendances). Une branche ouverte déroule ses éléments vers la droite ; une seule à la fois. Le « + » des branches
 * gérables passe en mode ajout : un clic sur un choix crée le lien ; le serveur reste l'autorité (rôle, cohérence).
 */
const props = defineProps<{ fiche: FicheVue }>()
const emit = defineEmits<{ change: []; ouvrir: [onglet: string] }>()
const { t } = useI18n()
const api = useApi()

type Feuille = { id: string; titre: string; statut: string | null; niveau: NiveauEtat; attribut: string | null; type: TypeObjet | undefined }

const CROIX = '×'
const PLUS = '+'
const vue = ref<'arbre' | 'tableau'>('arbre')
const ouverte = ref<string | undefined>(undefined)
const ajout = ref(false)
const erreur = ref('')
const filtre = ref('')
const candidats = ref<readonly Reference[]>([])
const recherche = ref(false)
const creation = ref('')
const occupe = ref(false)
const dependances = ref<DependancesInitiativeApi | undefined>(undefined)

const chargerDependances = async (): Promise<void> => {
  try {
    dependances.value = await api.lire<DependancesInitiativeApi>(`objets/${encodeURIComponent(props.fiche.id)}/dependances`)
  } catch {
    dependances.value = undefined
  }
}
onMounted(() => void chargerDependances())

const feuillesDe = (b: BrancheConfig): readonly Feuille[] => {
  if (b.cle === 'dependances') {
    return (dependances.value?.noeuds ?? []).flatMap((n) => n.dependDe).map((d) => ({
      id: d.cible, titre: d.cibleTitre ?? '', statut: d.etat, type: undefined, attribut: null,
      niveau: d.alerte === null ? 'ok' : d.alerte.niveau === 'rouge' ? 'risk' : 'warn',
    }))
  }
  const s = sectionDe(props.fiche.sections, b)
  return (s?.lignes ?? []).map((l: LigneLienVue) => ({ id: l.id, titre: l.titre ?? '', statut: l.statut, type: l.type, niveau: niveauLigne(l), attribut: attributDe(l, b.attribut) }))
}
const branches = computed(() => BRANCHES.map((b) => {
  const feuilles = feuillesDe(b)
  const section = sectionDe(props.fiche.sections, b)
  return { b, feuilles, niveau: niveauBranche(feuilles.map((f) => f.niveau)), gerable: b.lien !== undefined && section?.gerable !== undefined, cibles: section?.gerable?.cibles ?? [] }
}))
const courante = computed(() => branches.value.find((x) => x.b.cle === ouverte.value))
const sections = computed(() => BRANCHES.flatMap((b) => { const s = sectionDe(props.fiche.sections, b); return s === undefined ? [] : [s] }))
const total = computed(() => branches.value.reduce((n, x) => n + x.feuilles.length, 0))
const niveauGlobal = computed(() => niveauBranche(branches.value.map((x) => x.niveau)))

const fermerAjout = (): void => { ajout.value = false; filtre.value = ''; creation.value = ''; erreur.value = ''; candidats.value = [] }
const basculer = (cle: string): void => {
  fermerAjout()
  ouverte.value = ouverte.value === cle ? undefined : cle
}
const echec = (e: unknown): void => {
  const err = lireErreurApi(e)
  erreur.value = err.code === '' ? t('environnement.erreur') : t('environnement.erreur')
}

const chercher = async (): Promise<void> => {
  const c = courante.value
  if (c === undefined || c.cibles.length === 0) return
  recherche.value = true
  try {
    const p = new URLSearchParams({ texte: filtre.value.trim(), types: c.cibles.join(','), limite: '8' })
    const r = await api.lire<Reference[]>(`references?${p.toString()}`)
    const pris = new Set(c.feuilles.map((f) => f.id))
    candidats.value = r.filter((x) => !pris.has(x.id))
  } catch {
    candidats.value = []
  } finally {
    recherche.value = false
  }
}
const ouvrirAjout = (cle: string): void => {
  if (ouverte.value !== cle) ouverte.value = cle
  ajout.value = true
  erreur.value = ''
  void chercher()
}
let minuteur: ReturnType<typeof setTimeout> | undefined
watch(filtre, () => {
  if (minuteur !== undefined) clearTimeout(minuteur)
  minuteur = setTimeout(() => void chercher(), 200)
})

const lier = async (b: BrancheConfig, cible: string, choix: string): Promise<void> => {
  if (occupe.value || b.lien === undefined || b.attribut === undefined) return
  occupe.value = true
  erreur.value = ''
  try {
    await api.ecrire('commandes/gererLien', 'POST', { id: props.fiche.id, action: 'ajouter', lien: { type: b.lien, cible, [b.attribut]: choix } })
    emit('change')
    await chercher()
  } catch (e) {
    echec(e)
  } finally {
    occupe.value = false
  }
}
const retirer = async (b: BrancheConfig, cible: string): Promise<void> => {
  if (occupe.value || b.lien === undefined) return
  occupe.value = true
  erreur.value = ''
  try {
    await api.ecrire('commandes/gererLien', 'POST', { id: props.fiche.id, action: 'retirer', lien: { type: b.lien, cible } })
    emit('change')
  } catch (e) {
    echec(e)
  } finally {
    occupe.value = false
  }
}
/** Création rapide : le libellé seul, le reste prend des valeurs neutres à compléter plus tard, puis le lien est posé avec le premier choix. */
const creer = async (b: BrancheConfig): Promise<void> => {
  const titre = creation.value.trim()
  if (occupe.value || titre === '' || b.creation === undefined) return
  occupe.value = true
  erreur.value = ''
  try {
    const corps = brouillonRapide(b.creation, titre, t('environnement.creer.texte_a_completer'))
    const cree = await api.ecrire<{ id: string }>(`commandes/${b.creation === 'gap' ? 'creerGap' : 'creerApplication'}`, 'POST', corps)
    const premier = b.choix?.[0]
    if (b.lien !== undefined && b.attribut !== undefined && premier !== undefined) {
      await api.ecrire('commandes/gererLien', 'POST', { id: props.fiche.id, action: 'ajouter', lien: { type: b.lien, cible: cree.id, [b.attribut]: premier } })
    }
    creation.value = ''
    emit('change')
  } catch (e) {
    echec(e)
  } finally {
    occupe.value = false
  }
}
const actionDediee = (d: 'nc' | 'adr' | 'lots'): void => emit('ouvrir', d === 'lots' ? 'lots' : d === 'adr' ? 'decisions' : 'nc')
</script>

<template>
  <section
    class="environnement"
    :aria-label="t('environnement.titre')"
  >
    <header class="entete">
      <h2>{{ t('environnement.titre') }}</h2>
      <span class="espace" />
      <button
        v-if="ajout"
        type="button"
        class="bouton"
        @click="fermerAjout"
      >
        {{ CROIX }} {{ t('environnement.fermer_ajout') }}
      </button>
      <div
        class="bascule"
        role="group"
        :aria-label="t('environnement.vue.etiquette')"
      >
        <button
          type="button"
          :aria-pressed="vue === 'arbre'"
          @click="vue = 'arbre'"
        >
          {{ t('environnement.vue.arbre') }}
        </button>
        <button
          type="button"
          :aria-pressed="vue === 'tableau'"
          @click="vue = 'tableau'"
        >
          {{ t('environnement.vue.tableau') }}
        </button>
      </div>
    </header>
    <p
      v-if="erreur"
      class="erreur"
      role="alert"
    >
      {{ erreur }}
    </p>

    <div
      v-if="vue === 'arbre'"
      class="arbre"
    >
      <div class="racine">
        <PastilleEtat :niveau="niveauGlobal" />
        <div>
          <IdLink :id="fiche.id" />
          <p class="titre">
            {{ fiche.titre }}
          </p>
          <p class="compte">
            {{ total }}
          </p>
        </div>
      </div>
      <ul class="branches">
        <li
          v-for="x in branches"
          :key="x.b.cle"
          class="groupe"
          :class="{ ouvert: ouverte === x.b.cle }"
        >
          <div
            class="branche"
            :class="{ vide: x.feuilles.length === 0 }"
          >
            <button
              type="button"
              class="tete"
              :aria-expanded="ouverte === x.b.cle"
              :aria-label="t(ouverte === x.b.cle ? 'environnement.replier' : 'environnement.deplier', { branche: t(`environnement.branche.${x.b.cle}`) })"
              @click="basculer(x.b.cle)"
            >
              <PastilleEtat :niveau="x.niveau" />
              <span class="libelle">{{ t(`environnement.branche.${x.b.cle}`) }}</span>
              <span class="nombre">{{ x.feuilles.length }}</span>
              <span
                class="chevron"
                aria-hidden="true"
              >{{ ouverte === x.b.cle ? '‹' : '›' }}</span>
            </button>
            <button
              v-if="x.gerable"
              type="button"
              class="plus"
              :aria-label="t('environnement.ajouter', { branche: t(`environnement.branche.${x.b.cle}`) })"
              @click="ouvrirAjout(x.b.cle)"
            >
              {{ PLUS }}
            </button>
            <button
              v-else-if="x.b.dedie !== undefined"
              type="button"
              class="pilule"
              @click="actionDediee(x.b.dedie)"
            >
              {{ t(`environnement.dedie.${x.b.dedie}`) }}
            </button>
          </div>

          <div
            v-if="ouverte === x.b.cle && !ajout"
            class="feuilles"
          >
            <p
              v-if="x.feuilles.length === 0"
              class="aucun"
            >
              {{ t('environnement.vide') }}
            </p>
            <div
              v-for="f in x.feuilles"
              :key="f.id"
              class="feuille"
            >
              <PastilleEtat
                :niveau="f.niveau"
                petite
              />
              <IdLink :id="f.id" />
              <span class="nom">{{ f.titre }}</span>
              <span
                v-if="f.attribut"
                class="etat"
              >{{ t(`environnement.choix.${f.attribut}`) }}</span>
              <button
                v-if="x.gerable"
                type="button"
                class="retirer"
                :aria-label="t('environnement.retirer', { id: f.id })"
                :disabled="occupe"
                @click="retirer(x.b, f.id)"
              >
                {{ CROIX }}
              </button>
            </div>
          </div>

          <div
            v-else-if="ouverte === x.b.cle && ajout"
            class="feuilles ajout"
          >
            <input
              v-model="filtre"
              type="search"
              class="filtre"
              :aria-label="t('environnement.filtre', { branche: t(`environnement.branche.${x.b.cle}`) })"
              :placeholder="t('environnement.filtre', { branche: t(`environnement.branche.${x.b.cle}`) })"
            >
            <p
              v-if="recherche"
              class="aucun"
            >
              {{ t('environnement.chargement') }}
            </p>
            <p
              v-else-if="candidats.length === 0"
              class="aucun"
            >
              {{ t('environnement.aucun_candidat') }}
            </p>
            <div
              v-for="c in candidats"
              :key="c.id"
              class="feuille"
            >
              <IdLink :id="c.id" />
              <span class="nom">{{ c.titre }}</span>
              <span class="choix">
                <button
                  v-for="o in x.b.choix"
                  :key="o"
                  type="button"
                  class="bouton"
                  :disabled="occupe"
                  :aria-label="t('environnement.ajouter_choix', { id: c.id, choix: t(`environnement.choix.${o}`) })"
                  @click="lier(x.b, c.id, o)"
                >
                  {{ t(`environnement.choix.${o}`) }}
                </button>
              </span>
            </div>
            <form
              v-if="x.b.creation"
              class="creation"
              @submit.prevent="creer(x.b)"
            >
              <span aria-hidden="true">{{ PLUS }}</span>
              <input
                v-model="creation"
                type="text"
                maxlength="200"
                :aria-label="t(`environnement.creer.libelle_${x.b.creation}`)"
                :placeholder="`${t(`environnement.creer.${x.b.creation}`)}… (${t('environnement.creer.a_completer')})`"
              >
              <button
                type="submit"
                class="bouton"
                :disabled="occupe || creation.trim() === ''"
              >
                {{ t(`environnement.creer.${x.b.creation}`) }}
              </button>
            </form>
          </div>
        </li>
      </ul>
    </div>

    <div
      v-else
      class="tableaux"
    >
      <SectionLiens
        v-for="s in sections"
        :key="s.cle"
        :section="s"
        :id-objet="fiche.id"
        @change="emit('change')"
      />
    </div>
  </section>
</template>

<style scoped>
.environnement { display: grid; gap: 0.75rem; padding: 1rem 1.25rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.entete { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
h2 { margin: 0; font-size: 1.05rem; }
.espace { flex: 1; }
.bascule { display: inline-flex; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); overflow: hidden; }
.bascule button { font: inherit; padding: 0.3rem 0.8rem; border: 0; background: var(--surface); color: var(--texte); cursor: pointer; }
.bascule button[aria-pressed='true'] { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.erreur { margin: 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.arbre { display: grid; grid-template-columns: minmax(12rem, 16rem) 1fr; gap: 1.5rem; align-items: start; }
.racine { display: flex; gap: 0.75rem; align-items: flex-start; padding: 0.75rem; border: 2px solid var(--couleur-accent); border-radius: var(--rayon); }
.racine .titre { margin: 0.25rem 0 0; font-weight: 600; }
.racine .compte { margin: 0.25rem 0 0; color: var(--texte-secondaire); }
.branches { list-style: none; margin: 0; padding: 0 0 0 1rem; border-left: 2px solid var(--bordure); display: grid; gap: 0.5rem; min-width: 0; }
.groupe { display: grid; gap: 0.4rem; min-width: 0; }
.branche { display: flex; align-items: center; gap: 0.5rem; }
.branche.vide .tete { opacity: 0.6; }
.tete { display: flex; align-items: center; gap: 0.6rem; width: 18rem; max-width: 100%; padding: 0.4rem 0.6rem; font: inherit; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); cursor: pointer; white-space: nowrap; text-align: left; }
.ouvert > .branche .tete { border-color: var(--couleur-accent); }
.libelle { flex: 1; font-weight: 600; }
.nombre { color: var(--texte-secondaire); }
.chevron { color: var(--texte-secondaire); }
.plus { width: 2rem; height: 2rem; border-radius: 50%; border: 1px dashed var(--couleur-accent); background: var(--surface); color: var(--couleur-accent); font: inherit; font-size: 1.2rem; cursor: pointer; }
.pilule { font: inherit; padding: 0.25rem 0.8rem; border: 1px solid var(--couleur-accent); border-radius: 999px; background: var(--surface); color: var(--couleur-accent); cursor: pointer; white-space: nowrap; }
.feuilles { display: grid; gap: 0.35rem; margin-left: 2rem; padding-left: 1rem; border-left: 2px solid var(--bordure); min-width: 0; }
.feuille { display: flex; align-items: center; gap: 0.6rem; padding: 0.3rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); min-width: 0; }
.nom { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.etat { color: var(--texte-secondaire); font-size: 0.85rem; }
.choix { display: inline-flex; gap: 0.35rem; flex-wrap: wrap; }
.retirer { border: 0; background: none; color: var(--texte-secondaire); cursor: pointer; font-size: 1.1rem; }
.aucun { margin: 0; color: var(--texte-secondaire); }
.filtre, .creation input { font: inherit; padding: 0.35rem 0.65rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); min-width: 0; }
.creation { display: flex; align-items: center; gap: 0.6rem; padding: 0.3rem 0.6rem; border: 1px dashed var(--couleur-accent); border-radius: var(--rayon-petit); }
.creation input { flex: 1; }
.tableaux { display: grid; gap: 1rem; }
@media (max-width: 52rem) { .arbre { grid-template-columns: 1fr; } .tete { width: 100%; } }
</style>
