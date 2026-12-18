<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useApiParametrage } from '~/api/parametrage'
import { useI18n } from 'vue-i18n'
import BoutonExportSlide from '~/components/socle/BoutonExportSlide.vue'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import InterrupteurChoix from '~/components/socle/InterrupteurChoix.vue'
import Infobulle from '~/components/socle/Infobulle.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useEcartEquipes } from '~/composables/useEcartEquipes'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { trimestresDesAnnees } from '~/utils/trimestres'
import { trimestreDeReference, type EquipeApi, type EquipesApi, type LigneEcartEquipesApi } from '~/utils/equipes'
import FenetreEquipe from './FenetreEquipe.vue'
import FenetreRattachement from './FenetreRattachement.vue'

/**
 * Paramétrage, onglet Équipes : le registre unique des équipes, groupé par portefeuille puis transverses, avec la capacité de chaque portefeuille (somme
 * de ses équipes actives, calculée par le serveur) ; création, modification et désactivation par l'architecte ; anciens textes libres de lots « non
 * reconnus » à rattacher à une équipe. Les droits viennent du serveur (`droits`), qui revalide chaque commande.
 */
const { t, n } = useI18n()
const api = useApiParametrage()
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const donnees = ref<EquipesApi | undefined>(undefined)
const fenetre = ref<'creation' | EquipeApi | null>(null)
const portefeuilleCreation = ref<string | null>(null)
const { formaterMontantK } = useFormatBudget()
const { lignes: ecarts, horsTrimestre, charger: chargerEcart } = useEcartEquipes()
const trimestre = ref(trimestreDeReference(new Date().getFullYear()))
const anneeTrimestres = ref(new Date().getFullYear())
const choixTrimestres = computed(() => trimestresDesAnnees([anneeTrimestres.value, anneeTrimestres.value + 1]))
const optionsTrimestres = computed(() => choixTrimestres.value.map((x) => ({ cle: x, libelle: q(x) })))
const ouvrirCreation = (portefeuille: string | null): void => {
  portefeuilleCreation.value = portefeuille
  fenetre.value = 'creation'
}
const rattachement = ref<string | null>(null)
const confirmation = ref('')
let chargeUneFois = false
const changerTrimestre = async (): Promise<void> => chargerEcart(trimestre.value)

const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'libelle', libelle: t('equipes.col.libelle'), entete: true, tri: false, filtre: false },
  { cle: 'personnes', libelle: t('equipes.col.personnes'), aligne: 'droite', tri: false, filtre: false },
  { cle: 'internes', libelle: t('equipes.col.internes'), aligne: 'droite', tri: false, filtre: false },
  { cle: 'externes', libelle: t('equipes.col.externes'), aligne: 'droite', tri: false, filtre: false },
  { cle: 'coutInternes', libelle: t('equipes.col.cout_internes'), aligne: 'droite', tri: false, filtre: false },
  { cle: 'coutExternes', libelle: t('equipes.col.cout_externes'), aligne: 'droite', tri: false, filtre: false },
  { cle: 'coutTrimestriel', libelle: t('equipes.col.cout_trimestriel'), aligne: 'droite', tri: false, filtre: false },
  { cle: 'periode', libelle: t('equipes.col.periode'), tri: false, filtre: false },
  { cle: 'etat', libelle: t('equipes.col.etat'), tri: false, filtre: false },
  ...(donnees.value?.droits.declarer === true ? [{ cle: 'actions', libelle: t('equipes.col.actions'), tri: false, filtre: false }] : []),
])
/** Groupes par portefeuille, les équipes transverses (sans portefeuille) toujours en dernier. */
const groupes = computed(() => [...(donnees.value?.groupes ?? [])].sort((a, b) => Number(a.portefeuille === null) - Number(b.portefeuille === null)))
const portefeuilles = computed(() => (donnees.value?.groupes ?? []).flatMap((g) => (g.portefeuille === null ? [] : [{ code: g.portefeuille, libelle: g.libelle ?? g.portefeuille }])))
const titreGroupe = (g: { portefeuille: string | null; libelle: string | null }): string => (g.portefeuille === null ? t('equipes.transverses') : (g.libelle ?? g.portefeuille))

const montant = (v: unknown): string => (typeof v === 'number' ? formaterMontantK(v) : '—')
const effectif = (v: unknown): string => (typeof v === 'number' ? String(v) : '—')
const q = (v: string): string => v.split('-').toReversed().join(' ')
const periode = (l: Readonly<Record<string, unknown>>): string => {
  const debut = l['debut'] as string | null
  const fin = l['fin'] as string | null
  if (debut !== null && fin !== null) return t('equipes.periode.entre', { debut: q(debut), fin: q(fin) })
  if (debut !== null) return t('equipes.periode.depuis', { debut: q(debut) })
  if (fin !== null) return t('equipes.periode.jusqua', { fin: q(fin) })
  return t('equipes.periode.toujours')
}
const ligneEcart = (g: { portefeuille: string | null }): LigneEcartEquipesApi | undefined => (g.portefeuille === null ? undefined : ecarts.value.get(g.portefeuille))
const resume = (l: LigneEcartEquipesApi): string => {
  const capacite = l.capaciteTrimestre === null ? '' : formaterMontantK(l.capaciteTrimestre)
  const cout = l.coutTrimestre === null ? '' : formaterMontantK(l.coutTrimestre)
  if (l.statut === 'cout_non_renseigne') return t('equipes.ecart.resume_cout_non_renseigne', { capacite: capacite === '' ? '—' : capacite, n: l.equipesSansCout }, l.equipesSansCout)
  if (l.statut === 'capacite_non_fixee') return t('equipes.ecart.resume_capacite_non_fixee', { cout })
  const ecart = formaterMontantK(Math.abs(l.ecart ?? 0))
  return t(`equipes.ecart.resume_${l.statut}`, { capacite, cout, ecart })
}

const charger = async (): Promise<void> => {
  try {
    donnees.value = await api.lireEquipes()
    const annees = donnees.value.groupes.flatMap((g) => g.equipes.flatMap((e) => (e.debut === null ? [] : [Number(e.debut.slice(0, 4))])))
    if (annees.length > 0 && !chargeUneFois) {
      anneeTrimestres.value = Math.min(...annees)
      trimestre.value = trimestreDeReference(anneeTrimestres.value)
    }
    chargeUneFois = true
    await chargerEcart(trimestre.value)
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
const fait = async (r: { libelle: string; modifie: boolean }): Promise<void> => {
  confirmation.value = t(r.modifie ? 'equipes.modifiee' : 'equipes.cree', { libelle: r.libelle })
  await charger()
}
const rattache = async (r: { texte: string; lots: number }): Promise<void> => {
  confirmation.value = t('equipes.non_reconnues.fait', { texte: r.texte, lots: r.lots }, r.lots)
  await charger()
}
onMounted(charger)
</script>

<template>
  <div class="equipes">
    <Chargement v-if="etat === 'chargement'" />
    <Erreur
      v-else-if="etat === 'erreur' || !donnees"
      :texte="t('equipes.chargement_erreur')"
      @reessayer="charger"
    />
    <template v-else>
      <div class="entete">
        <p class="aide">
          {{ t('equipes.aide') }}
        </p>
        <div class="trimestre">
          <InterrupteurChoix
            v-model="trimestre"
            data-testid="trimestre-equipes"
            :etiquette="t('equipes.trimestre')"
            :options="optionsTrimestres"
            @update:model-value="changerTrimestre"
          />
        </div>
        <BoutonExportSlide
          commande="exporterSlideEquipes"
          :libelle="t('export.slide_equipes')"
          testid="exporter-slide-equipes"
        />
        <BoutonPlus
          v-if="donnees.droits.declarer"
          :libelle="t('equipes.nouvelle')"
          @click="ouvrirCreation(null)"
        />
      </div>
      <p
        v-if="confirmation"
        role="status"
        class="confirmation"
      >
        {{ confirmation }}
      </p>
      <Carte
        v-for="g in groupes"
        :key="g.portefeuille ?? '_transverses'"
        :titre="titreGroupe(g)"
      >
        <template v-if="g.portefeuille !== null">
          <p
            class="capacite"
            :data-testid="`capacite-${g.portefeuille}`"
          >
            {{ ligneEcart(g)?.coutTrimestre == null ? t('equipes.capacite', { n: n(g.capacite) }) : t('equipes.capacite_cout', { n: n(g.capacite), cout: formaterMontantK(ligneEcart(g)!.coutTrimestre!) }) }}
            <BoutonPlus
              v-if="donnees.droits.declarer"
              petit
              :libelle="t('equipes.nouvelle_dans', { portefeuille: titreGroupe(g) })"
              :data-testid="`nouvelle-${g.portefeuille}`"
              @click="ouvrirCreation(g.portefeuille)"
            />
          </p>
          <p
            v-if="ligneEcart(g) !== undefined && ligneEcart(g)?.statut !== 'aucune_equipe'"
            class="signal"
            :class="`signal--${ligneEcart(g)?.statut}`"
            :data-testid="`signal-${g.portefeuille}`"
          >
            <Infobulle :titre="t('equipes.ecart.aide')">
              <span aria-hidden="true">{{ t('equipes.glyphe_info') }}</span>
              <span class="sr-only">{{ t('equipes.ecart.aide') }}</span>
            </Infobulle>
            {{ resume(ligneEcart(g) as LigneEcartEquipesApi) }}
          </p>
        </template>
        <p
          v-else
          class="aide"
        >
          {{ t('equipes.transverses_aide') }}
        </p>
        <EtatVide
          v-if="g.equipes.length === 0"
          :texte="t('equipes.vide_groupe')"
        />
        <div
          v-else
          class="defile"
        >
          <Tableau
            :colonnes="colonnes"
            :lignes="g.equipes"
            cle-ligne="code"
            lisible
            deborde
            :classe-ligne="(l) => (l['active'] === false || horsTrimestre.includes(String(l['code'])) ? 'discrete' : undefined)"
          >
            <template #cell-internes="{ ligne }">
              {{ effectif(ligne['internes']) }}
            </template>
            <template #cell-externes="{ ligne }">
              {{ effectif(ligne['externes']) }}
            </template>
            <template #cell-coutInternes="{ ligne }">
              {{ montant(ligne['coutInternes']) }}
            </template>
            <template #cell-coutExternes="{ ligne }">
              {{ montant(ligne['coutExternes']) }}
            </template>
            <template #cell-coutTrimestriel="{ ligne }">
              <strong>{{ montant(ligne['coutTrimestriel']) }}</strong>
            </template>
            <template #cell-periode="{ ligne }">
              <span class="periode">{{ periode(ligne) }}</span>
              <small
                v-if="horsTrimestre.includes(String(ligne['code']))"
                class="hors"
              ><br>{{ t('equipes.periode.hors') }}</small>
            </template>
            <template #cell-etat="{ ligne }">
              <Pill
                :libelle="ligne['active'] === true ? t('equipes.etat.active') : t('equipes.etat.desactivee')"
                :couleur="ligne['active'] === true ? 'conforme' : 'brouillon'"
              />
            </template>
            <template #cell-actions="{ ligne }">
              <button
                type="button"
                class="crayon"
                :aria-label="t('equipes.modifier', { libelle: ligne['libelle'] })"
                :title="t('equipes.modifier', { libelle: ligne['libelle'] })"
                @click="fenetre = ligne as unknown as EquipeApi"
              >
                <span aria-hidden="true">{{ t('equipes.glyphe_modifier') }}</span>
              </button>
            </template>
          </Tableau>
        </div>
      </Carte>
      <Carte
        v-if="donnees.nonReconnues.length > 0"
        :titre="t('equipes.non_reconnues.titre')"
        data-testid="non-reconnues"
      >
        <p class="aide">
          {{ t('equipes.non_reconnues.aide') }}
        </p>
        <div class="defile">
          <Tableau
            :colonnes="[
              { cle: 'texte', libelle: t('equipes.non_reconnues.col_texte'), entete: true, tri: false, filtre: false },
              { cle: 'lots', libelle: t('equipes.non_reconnues.col_lots'), aligne: 'droite', tri: false, filtre: false },
              { cle: 'initiatives', libelle: t('equipes.non_reconnues.col_initiatives'), aligne: 'droite', tri: false, filtre: false },
              ...(donnees.droits.rattacher ? [{ cle: 'actions', libelle: t('equipes.non_reconnues.col_actions'), tri: false, filtre: false }] : []),
            ]"
            :lignes="donnees.nonReconnues"
            cle-ligne="texte"
            lisible
            deborde
          >
            <template #cell-actions="{ ligne }">
              <button
                type="button"
                class="bouton"
                @click="rattachement = String(ligne['texte'])"
              >
                {{ t('equipes.non_reconnues.rattacher') }}
              </button>
            </template>
          </Tableau>
        </div>
      </Carte>
      <p
        v-if="!donnees.droits.declarer"
        class="aide"
      >
        {{ t('equipes.lecture_seule') }}
      </p>
    </template>
    <FenetreEquipe
      v-if="fenetre !== null && donnees"
      :equipe="fenetre === 'creation' ? undefined : fenetre"
      :portefeuille="portefeuilleCreation"
      :portefeuilles="portefeuilles"
      @fait="fait"
      @ferme="fenetre = null; portefeuilleCreation = null"
    />
    <FenetreRattachement
      v-if="rattachement !== null && donnees"
      :texte="rattachement"
      :groupes="donnees.groupes"
      @fait="rattache"
      @ferme="rattachement = null"
    />
  </div>
</template>

<style scoped>
.equipes { display: grid; gap: 1.25rem; max-width: 78rem; }
@media (max-width: 56.25rem) { .equipes { grid-template-columns: minmax(0, 1fr); } }
.defile { position: relative; overflow-x: auto; max-width: 100%; min-width: 0; }
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.capacite { display: flex; gap: 0.6rem; align-items: center; margin: 0 0 0.75rem; font-weight: 600; }
.signal--disponible { background: color-mix(in srgb, var(--statut-conforme) 14%, var(--surface)); font-weight: 600; }
.signal--depassement { background: color-mix(in srgb, var(--statut-attente) 18%, var(--surface)); font-weight: 600; }
.capacite { justify-content: space-between; }
.signal { margin: 0 0 0.75rem; padding: 0.5rem 0.8rem; border-radius: var(--rayon); color: var(--texte); background: var(--surface-douce); }
.trimestre { display: flex; gap: 0.5rem; align-items: center; margin-left: auto; }
@media (max-width: 56.25rem) { .trimestre { flex-wrap: wrap; min-width: 0; max-width: 100%; } }
.trimestre select { font: inherit; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); }
.periode { white-space: nowrap; }
.hors { color: var(--texte-secondaire); }
.entete { display: flex; gap: 0.75rem; align-items: flex-start; justify-content: space-between; }
@media (max-width: 56.25rem) { .entete { flex-wrap: wrap; } }
.entete .aide { margin: 0; }
.confirmation { margin: 0; padding: 0.5rem 0.8rem; border-radius: var(--rayon); color: var(--texte); background: color-mix(in srgb, var(--statut-conforme) 12%, var(--surface)); }
.crayon { display: inline-grid; place-items: center; width: 2rem; height: 2rem; padding: 0; font: inherit; color: var(--couleur-accent); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); cursor: pointer; }
.crayon:hover { border-color: var(--couleur-accent); background: var(--surface-douce); }
.crayon:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
:deep(.discrete) { color: var(--texte-secondaire); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
