<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import type { EquipeApi, EquipesApi } from '~/utils/equipes'
import FenetreEquipe from './FenetreEquipe.vue'
import FenetreRattachement from './FenetreRattachement.vue'

/**
 * Paramétrage, onglet Équipes : le registre unique des équipes, groupé par portefeuille puis transverses, avec la capacité de chaque portefeuille (somme
 * de ses équipes actives, calculée par le serveur) ; création, modification et désactivation par l'architecte ; anciens textes libres de lots « non
 * reconnus » à rattacher à une équipe. Les droits viennent du serveur (`droits`), qui revalide chaque commande.
 */
const { t, n } = useI18n()
const api = useApi()
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const donnees = ref<EquipesApi | undefined>(undefined)
const fenetre = ref<'creation' | EquipeApi | null>(null)
const rattachement = ref<string | null>(null)
const confirmation = ref('')

const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'libelle', libelle: t('equipes.col.libelle'), entete: true, tri: false, filtre: false },
  { cle: 'personnes', libelle: t('equipes.col.personnes'), aligne: 'droite', tri: false, filtre: false },
  { cle: 'initiatives', libelle: t('equipes.col.initiatives'), aligne: 'droite', tri: false, filtre: false },
  { cle: 'lots', libelle: t('equipes.col.lots'), aligne: 'droite', tri: false, filtre: false },
  { cle: 'etat', libelle: t('equipes.col.etat'), tri: false, filtre: false },
  ...(donnees.value?.droits.declarer === true ? [{ cle: 'actions', libelle: t('equipes.col.actions'), tri: false, filtre: false }] : []),
])
const portefeuilles = computed(() => (donnees.value?.groupes ?? []).flatMap((g) => (g.portefeuille === null ? [] : [{ code: g.portefeuille, libelle: g.libelle ?? g.portefeuille }])))
const titreGroupe = (g: { portefeuille: string | null; libelle: string | null }): string => (g.portefeuille === null ? t('equipes.transverses') : (g.libelle ?? g.portefeuille))

const charger = async (): Promise<void> => {
  try {
    donnees.value = await api.lire<EquipesApi>('equipes')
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
        <BoutonPlus
          v-if="donnees.droits.declarer"
          :libelle="t('equipes.nouvelle')"
          @click="fenetre = 'creation'"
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
        v-for="g in donnees.groupes"
        :key="g.portefeuille ?? '_transverses'"
        :titre="titreGroupe(g)"
      >
        <p
          v-if="g.portefeuille !== null"
          class="capacite"
          :data-testid="`capacite-${g.portefeuille}`"
        >
          {{ t('equipes.capacite', { n: n(g.capacite) }) }}
        </p>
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
            :classe-ligne="(l) => (l['active'] === false ? 'discrete' : undefined)"
          >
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
      :portefeuilles="portefeuilles"
      @fait="fait"
      @ferme="fenetre = null"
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
.equipes { display: grid; gap: 1.25rem; max-width: 56rem; }
.defile { position: relative; overflow-x: auto; max-width: 100%; min-width: 0; }
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.capacite { margin: 0 0 0.75rem; font-weight: 600; }
.entete { display: flex; gap: 0.75rem; align-items: flex-start; justify-content: space-between; }
.entete .aide { margin: 0; }
.confirmation { margin: 0; padding: 0.5rem 0.8rem; border-radius: var(--rayon); color: var(--texte); background: color-mix(in srgb, var(--statut-conforme) 12%, var(--surface)); }
.crayon { display: inline-grid; place-items: center; width: 2rem; height: 2rem; padding: 0; font: inherit; color: var(--couleur-accent); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); cursor: pointer; }
.crayon:hover { border-color: var(--couleur-accent); background: var(--surface-douce); }
.crayon:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
:deep(.discrete) { color: var(--texte-secondaire); }
</style>
