<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import type { CapacitaireApi, CelluleChargeApi } from '~/utils/roadmap'

/**
 * Charge par équipe et par trimestre (Roadmap, vue Capacitaire) : « charge / capacité » en ETP et taux, coloré par le niveau que le serveur rend (orange sous 50 %, équipe
 * sous-occupée ; rouge au-delà de 100 %, surcharge) ; le niveau est aussi dit en texte, jamais par la seule couleur. Une rangée d'en-tête par portefeuille (sa capacité est la
 * somme de ses équipes) puis ses équipes, les transverses, « sans équipe » et les anciens textes non reconnus. Rien n'est calculé ici.
 */
const props = defineProps<{ capacitaire: Pick<CapacitaireApi, 'groupes' | 'sansEquipe' | 'nonReconnues'>; trimestres: readonly string[]; libelleTrimestre: (t: string) => string }>()
const { t, n } = useI18n()

type LigneCharge = { cle: string; libelle: string; genre: 'groupe' | 'equipe' | 'sans' | 'non_reconnue'; desactivee: boolean; cellules: readonly CelluleChargeApi[]; resume: string }
const lignes = computed<readonly LigneCharge[]>(() => [
  ...props.capacitaire.groupes.flatMap((g): LigneCharge[] => [
    { cle: `g-${g.portefeuille ?? '_'}`, libelle: g.portefeuille === null ? t('roadmap.capacitaire.transverses') : t('roadmap.capacitaire.portefeuille_capacite', { libelle: g.libelle ?? g.portefeuille, capacite: n(g.capacite, 'decimal') }), genre: 'groupe', desactivee: false, cellules: g.trimestres, resume: '' },
    ...g.equipes.map((e): LigneCharge => ({ cle: `e-${e.equipe}`, libelle: e.active ? e.libelle : t('roadmap.capacitaire.equipes_desactivee', { libelle: e.libelle }), genre: 'equipe', desactivee: !e.active, cellules: e.trimestres, resume: '' })),
  ]),
  ...(props.capacitaire.sansEquipe === null ? [] : [{ cle: 'sans', libelle: t('roadmap.capacitaire.sans_equipe'), genre: 'sans' as const, desactivee: false, cellules: props.capacitaire.sansEquipe, resume: '' }]),
  ...props.capacitaire.nonReconnues.map((x): LigneCharge => ({ cle: `n-${x.texte}`, libelle: t('roadmap.capacitaire.non_reconnue', { texte: x.texte }), genre: 'non_reconnue', desactivee: false, cellules: x.trimestres, resume: '' })),
])
const colonnes = computed<Colonne[]>(() => [
  { cle: 'libelle', libelle: t('roadmap.capacitaire.equipe'), entete: true, tri: false, filtre: false },
  ...props.trimestres.map((q) => ({ cle: q, libelle: props.libelleTrimestre(q), aligne: 'droite' as const, tri: false, filtre: false })),
])
const cellule = (ligne: Record<string, unknown>, q: string): CelluleChargeApi | undefined => (ligne['cellules'] as readonly CelluleChargeApi[]).at(props.trimestres.indexOf(q))
const classeLigne = (l: Record<string, unknown>): string | undefined => (l['genre'] === 'groupe' ? 'groupe' : l['desactivee'] === true || l['genre'] === 'sans' || l['genre'] === 'non_reconnue' ? 'discrete' : undefined)
/** « charge / capacité » en ETP (la charge seule quand il n'y a pas de capacité) ; « · » pour zéro. Le taux est servi à part (`taux`). */
const texte = (c: CelluleChargeApi | undefined): string => {
  if (c === undefined || c.charge === 0) return t('roadmap.capacitaire.zero')
  if (c.capacite === null) return t('roadmap.capacitaire.cellule_sans_capacite', { charge: n(c.charge, 'decimal') })
  return t('roadmap.capacitaire.cellule', { charge: n(c.charge, 'decimal'), capacite: n(c.capacite, 'decimal') })
}
const taux = (c: CelluleChargeApi | undefined): string => (c === undefined || c.charge === 0 || c.pourcentage === null ? '' : t('roadmap.capacitaire.taux', { pct: n(c.pourcentage, 'entier') }))
const niveau = (c: CelluleChargeApi | undefined): string => (c?.niveau === 'orange' || c?.niveau === 'rouge' ? c.niveau : 'normal')
</script>

<template>
  <p
    v-if="capacitaire.groupes.every((g) => g.equipes.length === 0) && capacitaire.sansEquipe === null && capacitaire.nonReconnues.length === 0"
    class="vide"
  >
    {{ t('roadmap.capacitaire.vide') }}
  </p>
  <div
    v-else
    class="defile"
    tabindex="0"
    role="region"
    :aria-label="t('roadmap.capacitaire.equipes_titre')"
  >
    <Tableau
      :colonnes="colonnes"
      :lignes="lignes"
      cle-ligne="cle"
      lisible
      :classe-ligne="classeLigne"
      data-testid="charge-equipes"
    >
      <template
        v-for="q in trimestres"
        :key="q"
        #[`cell-${q}`]="{ ligne }"
      >
        <span
          class="cellule"
          :class="`niveau-${niveau(cellule(ligne, q))}`"
          :data-niveau="niveau(cellule(ligne, q))"
        >
          <span class="valeur">{{ texte(cellule(ligne, q)) }}</span>
          <span
            v-if="taux(cellule(ligne, q)) !== ''"
            class="taux"
          >{{ taux(cellule(ligne, q)) }}</span>
          <span
            v-if="niveau(cellule(ligne, q)) !== 'normal'"
            class="visuellement-cache"
          >{{ t(`roadmap.capacitaire.niveau.${niveau(cellule(ligne, q))}`) }}</span>
        </span>
      </template>
    </Tableau>
  </div>
</template>

<style scoped>
.vide { margin: 0; color: var(--texte-secondaire); }
.defile { position: relative; overflow-x: auto; max-width: 100%; min-width: 0; }
.cellule { display: inline-grid; justify-items: end; padding: 0.1rem 0.4rem; border-radius: var(--rayon-petit); white-space: nowrap; line-height: 1.25; }
.taux { font-size: 0.75rem; color: var(--texte-secondaire); }
.niveau-orange .taux, .niveau-rouge .taux { color: var(--texte); }
:deep(th[scope='row']) { min-width: 9rem; }
.niveau-orange { background: color-mix(in srgb, var(--statut-attente) 22%, var(--surface)); box-shadow: inset 0 0 0 1px var(--statut-attente); }
.niveau-rouge { background: color-mix(in srgb, var(--statut-ecart) 22%, var(--surface)); box-shadow: inset 0 0 0 1px var(--statut-ecart); font-weight: 700; }
.visuellement-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
:deep(.discrete) { color: var(--texte-secondaire); }
:deep(.groupe) { font-weight: 600; background: var(--surface-douce); }
</style>
