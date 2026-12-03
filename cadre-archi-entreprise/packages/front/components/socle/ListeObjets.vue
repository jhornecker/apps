<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Colonne } from '~/components/socle/Tableau.vue'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import ColonnesCartes, { type ColonneListe } from '~/components/socle/ColonnesCartes.vue'
import CelluleChamp from '~/components/socle/CelluleChamp.vue'
import FiltresAccordeon from '~/components/socle/FiltresAccordeon.vue'
import MenuStatut from '~/components/socle/MenuStatut.vue'
import BarreDemarrage from '~/components/initiatives/BarreDemarrage.vue'
import PastilleOrigine from '~/components/socle/PastilleOrigine.vue'
import { messages } from '~/i18n/messages'
import { creationVisible } from '~/utils/actions'
import { formaterChamp } from '~/utils/fiches/format'
import type { ChampVue, ResumeApi } from '~/utils/fiches/types'
import { lienFiche } from '~/utils/ids'
import { LISTES, type ColonneConfig, type FiltreListe } from '~/utils/listes'
import { formaterMontant } from '~/utils/budget'
import { cleTriDemarrage, cleTriPriorite } from '~/utils/demarrage'

/** Liste d'une rubrique, pilotée par `utils/listes.ts` : filtres, tableau triable, création, ouverture de la fiche. */
type Ligne = ResumeApi & { extrait: Record<string, string | number | null> }
const props = defineProps<{
  rubrique: string
  /** Colonnes calculées par la page (ex. attente d'un ADR), par ID d'objet. */
  supplements?: { colonnes: readonly { cle: string; libelle: string }[]; valeurs: Readonly<Record<string, Readonly<Record<string, string>>>> }
}>()
const { t, te } = useI18n()
const { date, echeance, nombre } = useFormat()
const { libelleStatut } = useI18nStatut()
const { etat: session } = useSession()
const api = useApi()
const { parametrage, charger: chargerParametrage, libelle: libellePortefeuille } = useParametrage()
const { actives: extensions } = useExtensions()

const config = computed(() => LISTES[props.rubrique])
/** Colonnes affichées : celles d'une extension inactive n'ont aucune trace (UX-E03-F08). */
const colonnesConfig = computed<readonly ColonneConfig[]>(() => (config.value?.colonnes ?? []).filter((c) => c.extension === undefined || extensions.value.includes(c.extension)))
const selection = ref<string[]>([])
/** Cases à cocher et barre « Démarrer à… » : seulement si le serveur annonce le démarrage modifiable pour au moins une ligne. */
const peutDemarrer = computed(() => config.value?.selection === true && lignes.value.some((l) => ((l as { modifiable?: readonly string[] }).modifiable ?? []).includes('demarrage')))
const lignes = ref<readonly Ligne[]>([])
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
/** Chaque filtre démarre à « tous » (valeur vide) : l'option « Toutes les … » est sélectionnée d'emblée. */
const filtresVides = (): Record<string, string> => Object.fromEntries((LISTES[props.rubrique]?.filtres ?? []).map((f) => [f.cle, '']))
const filtres = ref<Record<string, string>>(filtresVides())
const statut = ref('')
const creer = ref(false)
const creation = computed(() => (config.value ? creationVisible(config.value.type, session.value.roles, extensions.value) : undefined))
const codesStatut = computed<string[]>(() => {
  const statuts = (messages['fr']?.['statut'] ?? {}) as Record<string, Record<string, string>>
  return Object.keys(statuts[config.value?.type ?? ''] ?? {})
})
let courante = 0

/** `silencieux` : après une modification sur place, la liste se relit sans repasser par « chargement » (le tri, le filtre et le focus du tableau sont gardés). */
const charger = async (silencieux = false): Promise<void> => {
  const c = config.value
  if (!c) return
  const numero = ++courante
  if (silencieux !== true || etat.value !== 'pret') etat.value = 'chargement'
  const q = new URLSearchParams({ type: c.type })
  if (statut.value) q.set('statut', statut.value)
  for (const [cle, valeur] of Object.entries(filtres.value)) if (valeur.trim() !== '') q.set(cle, valeur.trim())
  try {
    const r = await api.lire<Ligne[]>(`objets?${q.toString()}`)
    if (numero !== courante) return
    lignes.value = r
    etat.value = 'pret'
  } catch {
    if (numero === courante) etat.value = 'erreur'
  }
}
onMounted(() => {
  void chargerParametrage()
  void charger()
})
watch(() => props.rubrique, () => {
  statut.value = ''
  filtres.value = filtresVides()
})
watch([statut, filtres, () => props.rubrique], () => charger(), { deep: true })

const formater = (c: ChampVue): string => formaterChamp(c, { t, te, date, echeance, nombre, portefeuille: libellePortefeuille })
/** Options d'un filtre : figées, ou tirées du paramétrage (portefeuilles ou origines). */
const optionsFiltre = (f: FiltreListe): readonly { valeur: string; libelle: string }[] => {
  if (f.kind === 'code') return f.options.filter((o) => extensions.value.includes('architecture') || !(f.reservees ?? []).includes(o)).map((o) => ({ valeur: o, libelle: te(`choix.${f.espace}.${o}`) ? t(`choix.${f.espace}.${o}`) : o }))
  if (f.kind !== 'parametre') return []
  return f.source === 'portefeuilles'
    ? parametrage.value.portefeuilles.map((p) => ({ valeur: p.code, libelle: p.libelle }))
    : parametrage.value.origines.map((o) => ({ valeur: o, libelle: te(`code.origine.${o}`) ? t(`code.origine.${o}`) : o }))
}
/** Filtres actifs : le statut et chaque filtre renseigné (ce que montre le compteur de l'accordéon). */
const nbFiltres = computed(() => (statut.value === '' ? 0 : 1) + Object.values(filtres.value).filter((v) => String(v ?? '').trim() !== '').length)
const parametree = (cle: string): boolean => cle === 'portefeuille' || cle === 'origine'
const anneeCourante = new Date().getFullYear()
/** Tri sur chaque colonne, selon la donnée (rang de priorité, chronologie, montant) et non le texte affiché ; « non chiffré » toujours en bas. */
const valeurTri = (c: ColonneConfig): Colonne['valeurTri'] => {
  // `objet` porte l'extrait de la ligne (voir `donnees`).
  const extrait = (l: Readonly<Record<string, unknown>>): Record<string, string | number | null | undefined> => l['objet'] as Record<string, string | number | null | undefined>
  switch (c.cellule) {
    case 'priorite':
      return (l) => cleTriPriorite(extrait(l)['priorite'], extrait(l)['rang'])
    case 'demarrage':
      return (l) => cleTriDemarrage(extrait(l)['demarrage'], anneeCourante)
    case 'charge':
      return (l) => extrait(l)['chargeJh'] ?? null
    case 'budget':
      return (l) => extrait(l)['budgetBuild'] ?? null
    default:
      return undefined
  }
}
const colonnes = computed<Colonne[]>(() => [
  { cle: 'id', libelle: t('fiche.champ.id') },
  { cle: 'titre', libelle: t('fiche.champ.titre') },
  ...colonnesConfig.value.map((c) => ({ cle: c.cle, libelle: t(c.libelle ?? `fiche.champ.${c.cle}`), valeurTri: valeurTri(c) })),
  ...(props.supplements?.colonnes ?? []),
  { cle: 'statutTexte', libelle: t('fiche.champ.statut') },
])
/** « non chiffré » (jamais 0) pour la charge et le budget ; le reste suit le format de la colonne. */
const texteCellule = (c: ColonneConfig, extrait: Ligne['extrait']): string => {
  if (c.cellule === 'charge') return extrait['chargeJh'] == null ? t('liste.initiatives.non_chiffre') : t('liste.initiatives.charge_jh', { n: nombre(Number(extrait['chargeJh'])) })
  if (c.cellule === 'budget') {
    const devise = String(extrait['budgetDevise'] ?? 'EUR')
    return extrait['budgetBuild'] == null || extrait['budgetRun'] == null ? t('liste.initiatives.non_chiffre') : t('liste.initiatives.budget', { build: formaterMontant(Number(extrait['budgetBuild']), devise), run: formaterMontant(Number(extrait['budgetRun']), devise) })
  }
  return formater({ ...c, valeur: extrait[c.cle] ?? undefined })
}
const donnees = computed(() =>
  lignes.value.map((l) => ({
    id: l.id,
    titre: l.titre,
    type: l.type,
    statut: l.statut,
    statutTexte: libelleStatut(l.type, l.statut),
    atteignables: l.statutsAtteignables ?? [],
    modifiable: l.modifiable ?? [],
    objet: { id: l.id, type: l.type, titre: l.titre, statut: l.statut, ...l.extrait },
    ...Object.fromEntries(colonnesConfig.value.map((c) => [`brut_${c.cle}`, l.extrait[c.cle] ?? null])),
    ...Object.fromEntries((props.supplements?.colonnes ?? []).map((c) => [c.cle, props.supplements?.valeurs[l.id]?.[c.cle] ?? ''])),
    ...Object.fromEntries(colonnesConfig.value.map((c) => [c.cle, texteCellule(c, l.extrait)])),
  })),
)
const vue = ref<'colonnes' | 'tableau'>('colonnes')
const groupeActif = computed(() => (config.value?.groupePar !== undefined && vue.value === 'colonnes' ? config.value.groupePar : undefined))
/** Colonnes de cartes : une par valeur du filtre du champ de regroupement (même vides), plus « Autres » pour une valeur hors liste. */
const colonnesCartes = computed<readonly ColonneListe[]>(() => {
  const g = config.value?.groupePar
  const f = (config.value?.filtres ?? []).find((x) => x.cle === g)
  if (g === undefined || f === undefined) return []
  const options = optionsFiltre(f)
  const reperesDe = (l: (typeof donnees.value)[number]): { libelle: string; valeur: string }[] =>
    [...colonnesConfig.value, ...(props.supplements?.colonnes ?? [])]
      .filter((c) => c.cle !== g)
      .flatMap((c) => {
        const valeur = String((l as Record<string, unknown>)[c.cle] ?? '')
        return valeur === '' ? [] : [{ libelle: t(`fiche.champ.${c.cle}`, c.cle), valeur }]
      })
  const carte = (l: (typeof donnees.value)[number]) => ({ id: l.id, titre: l.titre, type: l.type, statut: l.statut, atteignables: l.atteignables, reperes: reperesDe(l) })
  const brut = (l: (typeof donnees.value)[number]): unknown => (l as Record<string, unknown>)[`brut_${g}`]
  const connues = new Set(options.map((o) => o.valeur))
  const colonnes = options.map((o) => ({ cle: o.valeur, libelle: o.libelle, cartes: donnees.value.filter((l) => brut(l) === o.valeur).map(carte) }))
  const autres = donnees.value.filter((l) => !connues.has(String(brut(l) ?? '')))
  return autres.length === 0 ? colonnes : [...colonnes, { cle: '_autres', libelle: t('liste.colonne_autre'), cartes: autres.map(carte) }]
})
const ouvrir = async (l: Readonly<Record<string, unknown>>): Promise<void> => {
  await navigateTo(lienFiche(String(l['id'])))
}
const cree = async (resultat: unknown): Promise<void> => {
  creer.value = false
  const id = (resultat as { id?: unknown } | null)?.id
  if (typeof id === 'string') await navigateTo(lienFiche(id))
  else await charger()
}
</script>

<template>
  <Carte v-if="config">
    <p
      v-if="config.type === 'initiative' && parametrage.erreur"
      class="alerte"
      role="alert"
    >
      {{ t('portefeuilles.parametrage_invalide', { erreur: parametrage.erreur }) }}
    </p>
    <div class="barre">
      <FiltresAccordeon :nombre="nbFiltres">
        <label>
          <span class="legende">{{ t('fiche.champ.statut') }}</span>
          <select v-model="statut">
            <option value="">
              {{ t('liste.tous_statuts') }}
            </option>
            <option
              v-for="s in codesStatut"
              :key="s"
              :value="s"
            >
              {{ libelleStatut(config.type, s) }}
            </option>
          </select>
        </label>
        <label
          v-for="f in config.filtres"
          :key="f.cle"
        >
          <span class="legende">{{ t(`fiche.champ.${f.cle}`) }}</span>
          <select
            v-if="f.kind === 'code' || f.kind === 'parametre'"
            v-model="filtres[f.cle]"
          >
            <option value="">
              {{ te(`liste.tous.${f.cle}`) ? t(`liste.tous.${f.cle}`) : t(`fiche.champ.${f.cle}`) }}
            </option>
            <option
              v-for="o in optionsFiltre(f)"
              :key="o.valeur"
              :value="o.valeur"
            >
              {{ o.libelle }}
            </option>
          </select>
          <input
            v-else
            v-model="filtres[f.cle]"
            type="search"
            :placeholder="t(`fiche.champ.${f.cle}`)"
          >
        </label>
      </FiltresAccordeon>
      <div
        v-if="config.groupePar"
        class="bascule"
        role="group"
        :aria-label="t('liste.vue.etiquette')"
      >
        <button
          type="button"
          :aria-pressed="vue === 'colonnes'"
          @click="vue = 'colonnes'"
        >
          {{ t('liste.vue.colonnes') }}
        </button>
        <button
          type="button"
          :aria-pressed="vue === 'tableau'"
          @click="vue = 'tableau'"
        >
          {{ t('liste.vue.tableau') }}
        </button>
      </div>
      <BoutonPlus
        v-if="creation"
        :libelle="t(`action.titre.${creation.cle}`)"
        @click="creer = true"
      />
    </div>
    <Chargement v-if="etat === 'chargement'" />
    <Erreur
      v-else-if="etat === 'erreur'"
      @reessayer="charger"
    />
    <ColonnesCartes
      v-else-if="groupeActif"
      :colonnes="colonnesCartes"
      @change="charger(true)"
    />
    <template v-else>
      <Tableau
        v-model:selection="selection"
        :colonnes="colonnes"
        :lignes="donnees"
        cle-ligne="id"
        filtrable
        ouvrable
        :selectionnable="peutDemarrer"
        :etiquette-tout="t('liste.initiatives.selection.tout')"
        :etiquette-ligne="(l) => t('liste.initiatives.selection.ligne', { id: String(l['id']) })"
        @ouvrir="ouvrir"
      >
        <template #cell-id="{ valeur }">
          <IdLink :id="String(valeur)" />
        </template>
        <template #cell-titre="{ ligne, valeur }">
          <CelluleChamp
            :type="ligne['type'] as never"
            :objet="ligne['objet'] as never"
            :modifiable="ligne['modifiable'] as readonly string[]"
            cle="titre"
            :libelle="String(valeur ?? '')"
            :valeur="String(valeur ?? '')"
            @change="charger(true)"
          />
        </template>
        <template
          v-for="c in colonnesConfig"
          :key="c.cle"
          #[`cell-${c.cle}`]="{ ligne, valeur }"
        >
          <PastilleOrigine
            v-if="c.cle === 'origine' && ligne['brut_origine']"
            :code="String(ligne['brut_origine'])"
            :origines="parametrage.origines"
          />
          <span v-else-if="parametree(c.cle) || c.cellule === 'lecture'">{{ valeur }}</span>
          <!-- Charge et budget : affichés, jamais modifiés ici ; on les retouche dans la fiche de l'initiative. -->
          <NuxtLink
            v-else-if="c.cellule === 'charge' || c.cellule === 'budget'"
            :to="`${lienFiche(String(ligne['id']))}?onglet=${c.cellule === 'budget' ? 'budget' : 'synthese'}`"
            :aria-label="`${t(c.cellule === 'budget' ? 'liste.initiatives.ouvrir_budget' : 'liste.initiatives.ouvrir_charge', { id: String(ligne['id']) })} : ${valeur}`"
          >
            {{ valeur }}
          </NuxtLink>
          <CelluleChamp
            v-else
            :type="ligne['type'] as never"
            :objet="ligne['objet'] as never"
            :modifiable="ligne['modifiable'] as readonly string[]"
            :cle="c.cle"
            :code="c.code"
            :libelle="String(valeur ?? '') || (c.cellule === 'demarrage' ? t('socle.cellule.vide') : '')"
            :valeur="ligne[`brut_${c.cle}`] as never"
            @change="charger(true)"
          />
        </template>
        <template #cell-statutTexte="{ ligne }">
          <MenuStatut
            :id="String(ligne['id'])"
            :type="ligne['type'] as never"
            :statut="String(ligne['statut'])"
            :atteignables="ligne['atteignables'] as readonly string[]"
            @change="charger(true)"
          />
        </template>
      </Tableau>
      <BarreDemarrage
        v-if="peutDemarrer"
        :ids="selection"
        @fait="charger(true)"
        @vider="selection = []"
      />
    </template>
    <FormulaireCommande
      v-if="creer && creation"
      :action="creation"
      @fait="cree"
      @ferme="creer = false"
    />
  </Carte>
</template>

<style scoped>
.bascule { display: inline-flex; margin-left: auto; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); overflow: hidden; }
.bascule button { font: inherit; padding: 0.3rem 0.8rem; border: 0; background: var(--surface); color: var(--texte); cursor: pointer; }
.bascule button[aria-pressed='true'] { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.barre { display: flex; align-items: flex-start; gap: 0.75rem; margin-bottom: 1rem; }
.legende { display: block; margin-bottom: 0.35rem; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
select, input[type='search'] { width: 100%; font: inherit; padding: 0.4rem 0.65rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.alerte { margin: 0 0 0.75rem; padding: 0.5rem 0.75rem; border-radius: var(--rayon-petit); color: color-mix(in srgb, var(--statut-attente) 60%, var(--texte)); background: color-mix(in srgb, var(--statut-attente) 14%, var(--surface)); }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
