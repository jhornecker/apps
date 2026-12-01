<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import GrilleTemps from '~/components/planification/GrilleTemps.vue'
import FormulaireDependance from '~/components/dependances/FormulaireDependance.vue'
import Pill from '~/components/socle/Pill.vue'
import FormulaireLot from './FormulaireLot.vue'
import { lireErreurApi } from '~/utils/actions'
import { couleurNiveauDependance, type DependanceApi, type DependancesInitiativeApi } from '~/utils/dependances'
import type { LotsInitiativeApi } from '~/utils/lots'
import { cheminCoude, indexTrimestre, placeDansFenetre } from '~/utils/planification'
import { departPlanning, enveloppe, externesDe, fenetreDepuisAnnee, fenetrePlanning, anneesDisponibles, lignesExternes, sequenceLots, trimestreDepuisIndex, type Externe } from '~/utils/planning-initiative'

/**
 * Onglet « Planning » d'une initiative : les lots se succèdent dans l'ordre (durée en trimestres, à partir de la date souhaitée), les autres
 * projets liés sont des lignes en pointillé, les dépendances des connecteurs (vert : tenue, rouge : non tenue). Un clic sur un lot règle sa
 * durée ou lui lie un projet ; « Nouveau lot » en pose un à la volée. C'est une lecture d'ordre et de durée : les dates de scénario restent
 * celles de la planification. Tout est calculé par le serveur ou par `utils/planning-initiative.ts` ; ce composant dessine.
 */
const props = defineProps<{ id: string; depart: string | null; dureeInitiative: number | null }>()
const { t, te } = useI18n()
const api = useApi()

const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const lots = ref<LotsInitiativeApi | undefined>(undefined)
const deps = ref<DependancesInitiativeApi | undefined>(undefined)
const choisi = ref<string | undefined>(undefined)
const nouveau = ref(false)
const lienDepuis = ref<string | undefined>(undefined)
const modifierLot = ref<string | undefined>(undefined)
const titre = ref('')
const duree = ref('1')
const dureeChoisi = ref('')
const erreur = ref('')
const occupe = ref(false)

const charger = async (): Promise<void> => {
  try {
    const [l, d] = await Promise.all([
      api.lire<LotsInitiativeApi>(`objets/${encodeURIComponent(props.id)}/lots`),
      api.lire<DependancesInitiativeApi>(`objets/${encodeURIComponent(props.id)}/dependances`),
    ])
    lots.value = l
    deps.value = d
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
watch(() => props.id, () => { etat.value = 'chargement'; choisi.value = undefined; anneeChoisie.value = null; void charger() })

const aujourdhui = new Date().toISOString().slice(0, 10)
const depart = computed(() => departPlanning(props.depart, aujourdhui))
const externes = computed(() => externesDe(deps.value?.noeuds ?? []))
/** Année de départ proposée : celle de la date souhaitée, ou du plus ancien projet lié ; l'utilisateur peut en choisir une autre. */
const anneeAuto = computed(() => Number((fenetrePlanning(depart.value, externes.value.flatMap((e) => (e.periode === null ? [] : [e.periode.debut])))[0] ?? depart.value).slice(0, 4)))
const anneeChoisie = ref<number | null>(null)
const annee = computed(() => anneeChoisie.value ?? anneeAuto.value)
const fenetre = computed(() => fenetreDepuisAnnee(annee.value))
const placement = computed(() => sequenceLots((lots.value?.lots ?? []).map((l) => ({ id: l.id, titre: l.titre, statut: l.statut, dureeTrimestres: l.dureeTrimestres })), depart.value, props.dureeInitiative))
const englobe = computed(() => enveloppe(placement.value))
const annees = computed(() => anneesDisponibles(depart.value, placement.value, externes.value))
const lignes = computed(() => lignesExternes(externes.value))
const modifiable = computed(() => lots.value?.modifiable === true)

// Rangées : 0 initiative, 1..n lots, puis « nouveau lot », puis les autres projets.
const rangeeLot = (i: number): number => 1 + i
const rangeeNouveau = computed(() => 1 + placement.value.length)
const rangeeExterne = (cle: string): number => rangeeNouveau.value + 1 + lignes.value.findIndex((x) => x.cle === cle)
const nbRangees = computed(() => Math.max(3, rangeeNouveau.value + 1 + lignes.value.length))
const n = computed(() => fenetre.value.length)

const place = (debut: string, d: number) => placeDansFenetre(fenetre.value, debut, d)
const gauche = (p: { colonne: number }): number => (p.colonne - 1) / n.value
const droite = (p: { colonne: number; etendue: number }): number => (p.colonne - 1 + p.etendue) / n.value
const colonnes = (p: { colonne: number; etendue: number }): string => `${String(p.colonne)} / span ${String(p.etendue)}`

type Lien = { cle: string; d: string; classe: string }
const liens = computed<readonly Lien[]>(() => {
  const resultat: Lien[] = []
  const posees = placement.value.map((l) => place(l.debut, l.duree))
  posees.forEach((p, i) => {
    const suivant = posees[i + 1]
    if (p !== null && suivant !== null && suivant !== undefined) resultat.push({ cle: `seq-${String(i)}`, d: cheminCoude({ x1: droite(p), x2: gauche(suivant), ligne1: rangeeLot(i), ligne2: rangeeLot(i + 1) }), classe: 'sequence' })
  })
  for (const e of externes.value) {
    const i = placement.value.findIndex((l) => l.id === e.lot)
    const pl = i < 0 ? null : posees[i]
    const pe = e.periode === null ? null : place(e.periode.debut, indexDuree(e))
    if (pl === null || pl === undefined || pe === null) continue
    const re = rangeeExterne(e.cle)
    const rl = rangeeLot(i)
    const t12 = e.sens === 'depend'
      ? { x1: droite(pe), x2: gauche(pl), ligne1: re, ligne2: rl }
      : { x1: droite(pl), x2: gauche(pe), ligne1: rl, ligne2: re }
    const classe = e.niveau === 'rouge' ? 'rouge' : e.niveau === 'orange' ? 'orange' : e.etat === 'tenue' ? 'tenue' : 'neutre'
    resultat.push({ cle: `ext-${e.cle}-${e.sens}-${e.lot}`, d: cheminCoude(t12), classe })
  }
  return resultat
})
const indexDuree = (e: Externe): number => {
  if (e.periode === null) return 1
  const a = Number(e.periode.debut.slice(0, 4)) * 4 + Number(e.periode.debut.slice(6))
  const b = Number(e.periode.fin.slice(0, 4)) * 4 + Number(e.periode.fin.slice(6))
  return Math.max(1, b - a + 1)
}
const blocExterne = (cle: string) => {
  const e = lignes.value.find((x) => x.cle === cle)
  return e?.periode == null ? null : place(e.periode.debut, indexDuree({ periode: e.periode } as Externe))
}

/** Emplacement du lot à poser : le trimestre qui suit la fin du dernier lot (ou le début du planning), un trimestre de large. */
const fantome = computed(() => {
  const fin = englobe.value?.fin
  const debut = fin === undefined ? depart.value : trimestreDepuisIndex(indexTrimestre(fin) + 1)
  return place(debut, 1)
})
/** Lots et projets liés qui ne tombent pas dans la période affichée : on le dit plutôt que de les laisser disparaître. */
const horsFenetre = computed(() => placement.value.filter((l) => place(l.debut, l.duree) === null).length + lignes.value.filter((x) => x.periode !== null && blocExterne(x.cle) === null).length)
const libelleDuree = (d: number): string => t('planning.trimestres', { n: d }, d)
const dureeLot = (id: string): number => placement.value.find((l) => l.id === id)?.duree ?? 1
const lotChoisi = computed(() => lots.value?.lots.find((l) => l.id === choisi.value))
const choisir = (id: string): void => {
  choisi.value = choisi.value === id ? undefined : id
  dureeChoisi.value = String(dureeLot(id))
  erreur.value = ''
}

const dire = (e: unknown): void => {
  const err = lireErreurApi(e)
  const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
  erreur.value = te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
}
const dureeValide = (v: string): number | null => (/^\d{1,2}$/.test(v.trim()) && Number(v) >= 1 && Number(v) <= 40 ? Number(v) : null)
const executer = async (action: () => Promise<unknown>): Promise<boolean> => {
  if (occupe.value) return false
  occupe.value = true
  erreur.value = ''
  try {
    await action()
    await charger()
    return true
  } catch (e) {
    dire(e)
    return false
  } finally {
    occupe.value = false
  }
}
const ajouterLot = async (): Promise<void> => {
  const d = dureeValide(duree.value)
  if (titre.value.trim() === '' || d === null) {
    erreur.value = t('planning.erreur_lot')
    return
  }
  const ok = await executer(() => api.ecrire('commandes/ajouterLot', 'POST', { initiative: props.id, titre: titre.value.trim(), dureeTrimestres: d }))
  if (ok) {
    titre.value = ''
    duree.value = '1'
    nouveau.value = false
  }
}
const enregistrerDuree = async (): Promise<void> => {
  const d = dureeValide(dureeChoisi.value)
  if (choisi.value === undefined || d === null) {
    erreur.value = t('planning.erreur_duree')
    return
  }
  const lot = choisi.value
  await executer(() => api.ecrire('commandes/modifierLot', 'POST', { lot, dureeTrimestres: d }))
}
const retirer = async (lot: string, d: DependanceApi): Promise<void> => {
  await executer(() => api.ecrire('commandes/retirerDependance', 'POST', { source: d.source, cible: d.cible }))
  void lot
}
const apresFormulaire = async (): Promise<void> => {
  lienDepuis.value = undefined
  modifierLot.value = undefined
  await charger()
}

type LigneTableau = { cle: string; sens: 'depend' | 'requis'; lot: string; d: DependanceApi }
const tableau = computed<readonly LigneTableau[]>(() =>
  (deps.value?.noeuds ?? []).flatMap((x) => [
    ...x.dependDe.map((d) => ({ cle: `${d.id}-d`, sens: 'depend' as const, lot: x.noeud, d })),
    ...x.requisPar.map((d) => ({ cle: `${d.id}-r`, sens: 'requis' as const, lot: x.noeud, d })),
  ]),
)
const autreProjet = (l: LigneTableau): { id: string; titre: string | null } =>
  l.sens === 'depend' ? { id: l.d.cibleResolue ?? l.d.cible, titre: l.d.cibleTitre } : { id: l.d.source, titre: l.d.sourceTitre }
const etatLibelle = (d: DependanceApi): string => (te(`dependances.etat.${d.etat}`) ? t(`dependances.etat.${d.etat}`) : d.etat)
const couleurEtat = (d: DependanceApi) => (d.alerte === null ? (d.etat === 'tenue' ? 'conforme' : 'brouillon') : couleurNiveauDependance(d.alerte.niveau))
const nbNonTenues = computed(() => tableau.value.filter((l) => l.d.alerte?.niveau === 'rouge').length)
const libelleLot = (id: string): string => lots.value?.lots.find((l) => l.id === id)?.titre ?? id
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !lots || !deps"
    @reessayer="charger"
  />
  <div
    v-else
    class="planning"
  >
    <Carte :titre="t('planning.titre')">
      <template #action>
        <div class="actions">
          <label>
            <span class="sr-only">{{ t('planning.annee') }}</span>
            <select
              v-model="anneeChoisie"
              class="selecteur"
            >
              <option
                v-for="a in annees"
                :key="a"
                :value="a"
              >{{ t('planning.annee_valeur', { debut: a, fin: a + 1 }) }}</option>
            </select>
          </label>
          <template v-if="modifiable">
            <button
              type="button"
              class="bouton"
              @click="nouveau = !nouveau"
            >
              {{ t('planning.lot_plus') }}
            </button>
            <button
              type="button"
              class="bouton principal"
              @click="lienDepuis = choisi ?? deps.noeuds[0]?.noeud ?? id"
            >
              {{ t('planning.dependance_plus') }}
            </button>
          </template>
        </div>
      </template>
      <p class="aide">
        {{ props.depart === null ? t('planning.aide_sans_date', { depart: depart }) : t('planning.aide', { depart: depart }) }}
      </p>
      <ul class="legende">
        <li><span class="echantillon lot" />{{ t('planning.legende.lot') }}</li>
        <li><span class="echantillon externe" />{{ t('planning.legende.externe') }}</li>
        <li><span class="trait sequence" />{{ t('planning.legende.sequence') }}</li>
        <li><span class="trait tenue" />{{ t('planning.legende.tenue') }}</li>
        <li><span class="trait rouge" />{{ t('planning.legende.non_tenue') }}</li>
      </ul>
      <div
        v-if="nouveau"
        class="nouveau-lot"
      >
        <label>
          <span class="legende-champ">{{ t('planning.nouveau.titre') }}</span>
          <input
            v-model="titre"
            type="text"
            maxlength="200"
            @keydown.enter.prevent="ajouterLot"
          >
        </label>
        <label>
          <span class="legende-champ">{{ t('planning.nouveau.duree') }}</span>
          <input
            v-model="duree"
            type="text"
            inputmode="numeric"
            maxlength="2"
            class="court"
            @keydown.enter.prevent="ajouterLot"
          >
        </label>
        <button
          type="button"
          class="bouton principal"
          :disabled="occupe"
          @click="ajouterLot"
        >
          {{ t('planning.nouveau.ajouter') }}
        </button>
      </div>
      <div class="defile">
        <GrilleTemps
          :annee="annee"
          :trimestres="fenetre"
          :lignes="nbRangees"
          etiquettes
        >
          <template #etiquettes>
            <div
              class="etiquette-ligne"
              :style="{ gridRow: '1' }"
            >
              <strong><IdLink :id="id" /></strong>
              <span>{{ englobe ? t('planning.initiative', { debut: englobe.debut, fin: englobe.fin }) : t('planning.sans_lot') }}</span>
            </div>
            <div
              v-for="(l, i) in placement"
              :key="l.id"
              class="etiquette-ligne"
              :style="{ gridRow: String(rangeeLot(i) + 1) }"
              :title="`${l.id} · ${l.titre}`"
            >
              <strong><IdLink :id="l.id" /> {{ l.titre }}</strong>
              <span>{{ libelleDuree(l.duree) }}{{ i > 0 ? ' · ' + t('planning.apres', { lot: placement[i - 1]?.id.slice(placement[i - 1]?.id.lastIndexOf('-') + 1) ?? '' }) : '' }}</span>
            </div>
            <div
              v-if="modifiable"
              class="etiquette-ligne"
              :style="{ gridRow: String(rangeeNouveau + 1) }"
            >
              <button
                type="button"
                class="lien-lot"
                @click="nouveau = true"
              >
                {{ t('planning.lot_plus') }}
              </button>
              <span>{{ t('planning.nouveau.aide') }}</span>
            </div>
            <div
              v-for="(x, i) in lignes"
              :key="x.cle"
              class="etiquette-ligne externe-ligne"
              :class="{ premiere: i === 0 }"
              :style="{ gridRow: String(rangeeExterne(x.cle) + 1) }"
              :title="`${x.cle} · ${x.titre}`"
            >
              <span
                v-if="i === 0"
                class="section"
              >{{ t('planning.autres_projets') }}</span>
              <strong><IdLink :id="x.cle" /> {{ x.titre }}</strong>
              <span v-if="x.periode === null">{{ t('planning.non_place') }}</span>
            </div>
          </template>
          <svg
            v-if="liens.length > 0"
            class="liens"
            :viewBox="`0 0 800 ${String(nbRangees * 100)}`"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              v-for="x in liens"
              :key="x.cle"
              :d="x.d"
              :class="x.classe"
            />
          </svg>
          <div
            v-if="englobe && place(englobe.debut, englobe.duree)"
            class="bloc enveloppe"
            :style="{ gridColumn: colonnes(place(englobe.debut, englobe.duree) as { colonne: number; etendue: number }), gridRow: '1' }"
          >
            <span class="titre-bloc">{{ t('planning.enveloppe', { duree: libelleDuree(englobe.duree) }) }}</span>
          </div>
          <template
            v-for="(l, i) in placement"
            :key="l.id"
          >
            <button
              v-if="place(l.debut, l.duree)"
              type="button"
              class="bloc lot"
              :class="{ choisi: choisi === l.id }"
              :aria-pressed="choisi === l.id"
              :aria-label="t('planning.lot_aria', { id: l.id, titre: l.titre, debut: l.debut, fin: l.fin })"
              :style="{ gridColumn: colonnes(place(l.debut, l.duree) as { colonne: number; etendue: number }), gridRow: String(rangeeLot(i) + 1) }"
              @click="choisir(l.id)"
            >
              <span class="titre-bloc">{{ l.id.slice(l.id.lastIndexOf('-') + 1) }} · {{ l.titre }}</span>
            </button>
          </template>
          <button
            v-if="modifiable && fantome"
            type="button"
            class="bloc fantome"
            :style="{ gridColumn: colonnes(fantome), gridRow: String(rangeeNouveau + 1) }"
            @click="nouveau = true"
          >
            <span class="titre-bloc">{{ t('planning.lot_plus') }}</span>
          </button>
          <template
            v-for="x in lignes"
            :key="x.cle"
          >
            <div
              v-if="blocExterne(x.cle)"
              class="bloc externe"
              :title="`${x.cle} · ${x.titre}`"
              :style="{ gridColumn: colonnes(blocExterne(x.cle) as { colonne: number; etendue: number }), gridRow: String(rangeeExterne(x.cle) + 1) }"
            >
              <span class="titre-bloc">{{ x.cle }}</span>
            </div>
          </template>
        </GrilleTemps>
      </div>
      <p
        v-if="horsFenetre > 0"
        class="note"
        role="status"
      >
        {{ t('planning.hors_fenetre', { n: horsFenetre }, horsFenetre) }}
      </p>
      <Pill
        v-if="nbNonTenues > 0"
        couleur="ecart"
        :libelle="t('planning.non_tenues', { n: nbNonTenues }, nbNonTenues)"
      />
    </Carte>

    <Carte
      v-if="lotChoisi"
      :titre="t('planning.lot_choisi', { id: lotChoisi.id })"
    >
      <p class="aide">
        {{ lotChoisi.titre }}
      </p>
      <div
        v-if="modifiable"
        class="actions"
      >
        <label class="ligne-duree">
          <span class="legende-champ">{{ t('planning.nouveau.duree') }}</span>
          <input
            v-model="dureeChoisi"
            type="text"
            inputmode="numeric"
            maxlength="2"
            class="court"
            @keydown.enter.prevent="enregistrerDuree"
          >
        </label>
        <button
          type="button"
          class="bouton"
          :disabled="occupe"
          @click="enregistrerDuree"
        >
          {{ t('planning.enregistrer_duree') }}
        </button>
        <button
          type="button"
          class="bouton"
          @click="lienDepuis = lotChoisi.id"
        >
          {{ t('planning.lier_projet') }}
        </button>
        <button
          type="button"
          class="bouton"
          @click="modifierLot = lotChoisi.id"
        >
          {{ t('planning.detail_lot') }}
        </button>
      </div>
    </Carte>

    <Carte v-if="lienDepuis || modifierLot">
      <FormulaireDependance
        v-if="lienDepuis"
        :initiative="id"
        :noeuds="deps.noeuds"
        :source-initiale="lienDepuis"
        @fait="apresFormulaire"
        @annule="lienDepuis = undefined"
      />
      <FormulaireLot
        v-else-if="modifierLot && lots.lots.find((x) => x.id === modifierLot)"
        :initiative="id"
        :lot="lots.lots.find((x) => x.id === modifierLot)"
        @fait="apresFormulaire"
        @annule="modifierLot = undefined"
      />
    </Carte>

    <p
      v-if="erreur"
      class="alerte"
      role="alert"
    >
      {{ erreur }}
    </p>

    <Carte :titre="t('planning.lecture')">
      <EtatVide
        v-if="tableau.length === 0"
        :texte="t('planning.aucune_dependance')"
      />
      <table
        v-else
        class="tableau-lisible"
      >
        <thead>
          <tr>
            <th scope="col">
              {{ t('planning.col.sens') }}
            </th>
            <th scope="col">
              {{ t('planning.col.lot') }}
            </th>
            <th scope="col">
              {{ t('planning.col.projet') }}
            </th>
            <th scope="col">
              {{ t('planning.col.nature') }}
            </th>
            <th scope="col">
              {{ t('planning.col.criticite') }}
            </th>
            <th scope="col">
              {{ t('planning.col.etat') }}
            </th>
            <th scope="col" />
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="x in tableau"
            :key="x.cle"
          >
            <td><strong>{{ t(`planning.sens.${x.sens}`) }}</strong></td>
            <td><IdLink :id="x.lot" /> {{ libelleLot(x.lot) }}</td>
            <td><IdLink :id="autreProjet(x).id" /> {{ autreProjet(x).titre ?? '' }}</td>
            <td>{{ t(`lots.nature.${x.d.nature}`) }}</td>
            <td>{{ t(`lots.criticite.${x.d.criticite}`) }}</td>
            <td>
              <Pill
                :couleur="couleurEtat(x.d)"
                :libelle="etatLibelle(x.d)"
              />
            </td>
            <td>
              <button
                v-if="modifiable"
                type="button"
                class="lien"
                :disabled="occupe"
                @click="retirer(x.lot, x.d)"
              >
                {{ t('dependances.retirer') }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </Carte>
  </div>
</template>

<style scoped>
.planning { display: grid; gap: 1.1rem; }
.actions { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0.6rem; }
.aide { margin: 0 0 0.9rem; padding: 0.6rem 0.9rem; border-radius: var(--rayon); background: var(--surface-douce); color: var(--texte); font-size: 0.9rem; }
.legende { display: flex; flex-wrap: wrap; gap: 0.4rem 1.3rem; list-style: none; margin: 0 0 1rem; padding: 0 0 0.9rem; border-bottom: 1px solid var(--bordure); font-size: 0.85rem; color: var(--texte-secondaire); }
.legende li { display: inline-flex; align-items: center; gap: 0.4rem; }
.echantillon { display: inline-block; width: 0.9rem; height: 0.7rem; border-radius: 3px; border: 1.5px solid var(--couleur-accent); background: color-mix(in srgb, var(--couleur-accent) 16%, var(--surface)); }
.echantillon.externe { border-style: dashed; border-color: var(--bordure-controle); background: var(--surface-douce); }
.trait { display: inline-block; width: 1.3rem; border-top: 2px solid var(--texte-secondaire); }
.trait.tenue { border-top: 2px dashed var(--statut-conforme); }
.trait.rouge { border-top-color: var(--statut-ecart); }
.legende-champ { display: block; margin-bottom: 0.3rem; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.nouveau-lot { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0.8rem; margin-bottom: 1rem; padding: 0.9rem 1rem; border: 1px dashed var(--couleur-accent); border-radius: var(--rayon); background: color-mix(in srgb, var(--couleur-accent) 6%, var(--surface)); }
.nouveau-lot input, .ligne-duree input { font: inherit; padding: 0.4rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); min-width: 16rem; }
.nouveau-lot input.court, .ligne-duree input.court { min-width: 0; width: 4rem; }
.defile { overflow-x: auto; }
/* Colonne d'étiquettes plus large que celle des timelines : un titre de lot y reste lisible. */
.defile :deep(.grille) { --etiquettes: 17rem; }
.tableau-lisible td:nth-child(1), .tableau-lisible td:nth-child(4) { white-space: nowrap; }
.etiquette-ligne { display: grid; align-content: center; gap: 0.1rem; min-width: 0; padding-right: 0.75rem; font-size: 0.875rem; line-height: 1.25; border-bottom: 1px solid var(--bordure); }
.etiquette-ligne strong, .etiquette-ligne > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.etiquette-ligne > span:not(.section) { color: var(--texte-secondaire); font-size: 0.8125rem; }
.externe-ligne.premiere { border-top: 2px solid var(--bordure-forte); }
.section { font-size: 0.68rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.lien-lot { justify-self: start; padding: 0; font: inherit; font-weight: 600; color: var(--couleur-accent); background: none; border: 0; cursor: pointer; }
.bloc { position: relative; z-index: 1; display: flex; align-items: center; min-width: 0; margin: 0.35rem 0.1rem; padding: 0 0.7rem; overflow: hidden; font: inherit; font-size: 0.8125rem; font-weight: 600; white-space: nowrap; border-radius: var(--rayon-petit); }
.bloc .titre-bloc { overflow: hidden; text-overflow: ellipsis; }
.bloc.enveloppe { color: var(--couleur-sur-accent); background: var(--couleur-accent); border: 1.5px solid var(--couleur-accent); }
.bloc.lot { color: var(--texte); background: color-mix(in srgb, var(--couleur-accent) 16%, var(--surface)); border: 1.5px solid var(--couleur-accent); cursor: pointer; transition: box-shadow var(--duree-effet) ease; }
.bloc.lot:hover { box-shadow: 0 0 0 3px color-mix(in srgb, var(--couleur-accent) 28%, transparent); }
.bloc.lot.choisi { outline: 3px solid var(--couleur-accent); outline-offset: 2px; }
.bloc.fantome { color: var(--couleur-accent); background: transparent; border: 1.5px dashed var(--couleur-accent); cursor: pointer; justify-content: center; }
.bloc.fantome:hover { background: color-mix(in srgb, var(--couleur-accent) 8%, transparent); }
.bloc.externe { color: var(--texte-secondaire); background: var(--surface-douce); border: 1.5px dashed var(--bordure-controle); }
.liens { position: absolute; inset: 0.25rem 0; width: 100%; height: calc(100% - 0.5rem); z-index: 0; pointer-events: none; }
.liens path { fill: none; stroke: var(--texte-secondaire); stroke-width: 2; vector-effect: non-scaling-stroke; }
.liens path.tenue { stroke: var(--statut-conforme); stroke-dasharray: 6 4; }
.liens path.rouge { stroke: var(--statut-ecart); }
.liens path.orange { stroke: var(--statut-attente); }
.note { margin: 0.6rem 0 0; color: var(--texte-secondaire); font-size: 0.875rem; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.alerte { margin: 0; padding: 0.5rem 0.8rem; border-radius: var(--rayon); background: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); }
</style>
