<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import Pill from '~/components/socle/Pill.vue'
import AjoutDependanceRapide from './AjoutDependanceRapide.vue'
import CarteLot from './CarteLot.vue'
import FormulaireLot from './FormulaireLot.vue'
import PopupLot from './PopupLot.vue'
import SectionDependances from '~/components/dependances/SectionDependances.vue'
import { lireErreurApi } from '~/utils/actions'
import type { DependancesInitiativeApi } from '~/utils/dependances'
import { alertesAffichees, couleurAlerte, couleurEtat, livrablesDe, pourcentage, type LotInitApi, type LotsInitiativeApi } from '~/utils/lots'

/**
 * Onglet « Lots » de la fiche d'une initiative : consolidation calculée par le serveur (période, avancement, état d'exécution, pire
 * alerte), mini-frise et tableau des lots (titre, statut, dépendances, période). L'étape de l'initiative et l'état d'exécution sont
 * affichés séparément. Aucune notion de charge : l'extension Capacité n'est pas active. Le serveur annonce ce qui est modifiable.
 */
const props = defineProps<{ id: string }>()
const { t, te } = useI18n()
const api = useApi()

const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const donnees = ref<LotsInitiativeApi | undefined>(undefined)
const formulaire = ref<{ lot?: LotInitApi } | undefined>(undefined)
const popup = ref<{ genre: 'livrables' | 'alertes'; lot?: LotInitApi } | undefined>(undefined)
const ajoutRapide = ref<{ lot: string; sens: 'depend_de' | 'requis_par' } | undefined>(undefined)
const liensEntrants = ref<DependancesInitiativeApi | undefined>(undefined)
const erreur = ref('')
const occupe = ref(false)

const charger = async (): Promise<void> => {
  try {
    donnees.value = await api.lire<LotsInitiativeApi>(`objets/${encodeURIComponent(props.id)}/lots`)
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
    return
  }
  try {
    liensEntrants.value = await api.lire<DependancesInitiativeApi>(`objets/${encodeURIComponent(props.id)}/dependances`)
  } catch {
    liensEntrants.value = undefined
  }
}
onMounted(charger)
watch(() => props.id, () => { etat.value = 'chargement'; formulaire.value = undefined; void charger() })

const conso = computed(() => donnees.value?.consolidation)
const periodeTexte = (p: { debut: string; fin: string } | null): string => (p === null ? '' : t('lots.periode_valeur', { debut: p.debut, fin: p.fin }))

const ecrire = async (commande: string, corps: Record<string, unknown>): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  try {
    await api.ecrire(`commandes/${commande}`, 'POST', corps)
    await charger()
  } catch (e) {
    const err = lireErreurApi(e)
    const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
    erreur.value = te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
  } finally {
    occupe.value = false
  }
}
const changerStatut = (lot: LotInitApi, vers: string): Promise<void> => ecrire('changerStatutLot', { lot: lot.id, vers })
const supprimer = async (lot: LotInitApi): Promise<void> => {
  if (globalThis.window !== undefined && !globalThis.window.confirm(t('lots.action.confirmer_suppression', { id: lot.id }))) return
  await ecrire('supprimerLot', { lot: lot.id })
}
const fait = async (): Promise<void> => {
  formulaire.value = undefined
  await charger()
}
const requisPar = (lot: string): readonly string[] => {
  const noeuds = liensEntrants.value?.noeuds ?? []
  return (noeuds.find((n) => n.noeud === lot)?.requisPar ?? []).map((d) => d.source)
}
const alertes = computed(() => alertesAffichees(donnees.value?.lots ?? []))
const rouges = computed(() => alertes.value.filter((a) => a.niveau === 'rouge').length)
const alertesPopup = computed(() => (popup.value?.lot ? alertes.value.filter((a) => a.lot === popup.value?.lot?.id) : alertes.value))
const libelleAlerte = (code: string): string => (te(`lots.alerte.${code}`) ? t(`lots.alerte.${code}`) : te(`dependances.alerte.${code}`) ? t(`dependances.alerte.${code}`) : code)
const ajoutFait = async (): Promise<void> => {
  ajoutRapide.value = undefined
  await charger()
}
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !donnees || !conso"
    @reessayer="charger"
  />
  <div
    v-else
    class="lots"
  >
    <Carte :titre="t('lots.consolidation.titre')">
      <dl class="conso">
        <dt>{{ t('lots.consolidation.etape') }}</dt>
        <dd>
          <Pill
            type="initiative"
            :code="donnees.etape"
          />
        </dd>
        <dt>{{ t('lots.consolidation.etat') }}</dt>
        <dd>
          <Pill
            :couleur="couleurEtat(conso.etat)"
            :libelle="t(`lots.etat.${conso.etat}`)"
          />
        </dd>
        <dt>{{ t('lots.consolidation.avancement') }}</dt>
        <dd>
          <template v-if="conso.avancement.total > 0">
            {{ t('lots.avancement', { livres: conso.avancement.livres, total: conso.avancement.total }) }}
            <progress
              :value="conso.avancement.livres"
              :max="conso.avancement.total"
              :aria-label="t('lots.consolidation.avancement')"
            >
              {{ pourcentage(conso.avancement) }} %
            </progress>
          </template>
          <template v-else>
            {{ t('lots.avancement_vide') }}
          </template>
        </dd>
        <dt>{{ t('lots.consolidation.periode') }}</dt>
        <dd>{{ conso.periode ? periodeTexte(conso.periode) : t('lots.consolidation.periode_vide') }}</dd>
        <dt>{{ t('lots.consolidation.alerte') }}</dt>
        <dd>
          <Pill
            v-if="conso.alerte"
            :couleur="couleurAlerte(conso.alerte)"
            :libelle="t(`lots.alerte.${conso.alerte}`)"
          />
          <template v-else>
            {{ t('lots.consolidation.alerte_aucune') }}
          </template>
        </dd>
      </dl>
      <p
        v-if="conso.implicite"
        class="note"
      >
        {{ t('lots.implicite_note') }}
      </p>
    </Carte>

    <Carte :titre="t('lots.frise.titre')">
      <template #action>
        <button
          v-if="alertes.length > 0"
          type="button"
          class="synthese"
          @click="popup = { genre: 'alertes' }"
        >
          {{ t('lots.glyphe.alerte') }} {{ t('lots.alertes.synthese', { n: alertes.length }) }}<template v-if="rouges > 0">
            · {{ t('lots.alertes.rouges', { n: rouges }) }}
          </template>
        </button>
        <BoutonPlus
          v-if="donnees.modifiable"
          :libelle="t('lots.action.ajouter')"
          @click="formulaire = {}"
        />
      </template>
      <p
        v-if="erreur"
        class="erreur"
        role="alert"
      >
        {{ erreur }}
      </p>
      <p
        v-if="donnees.lots.length === 0"
        class="vide"
      >
        {{ t('lots.vide') }}
      </p>
      <ol
        v-else
        class="frise-cartes"
        :aria-label="t('lots.frise.titre')"
      >
        <CarteLot
          v-for="l in donnees.lots"
          :key="l.id"
          :lot="l"
          :modifiable="donnees.modifiable"
          :occupe="occupe"
          :requis-par="requisPar(l.id)"
          @statut="changerStatut(l, $event)"
          @modifier="formulaire = { lot: l }"
          @supprimer="supprimer(l)"
          @livrables="popup = { genre: 'livrables', lot: l }"
          @alertes="popup = { genre: 'alertes', lot: l }"
          @ajouter="ajoutRapide = { lot: l.id, sens: $event }"
        />
        <li
          v-if="donnees.modifiable"
          class="decouper"
        >
          <button
            type="button"
            @click="formulaire = {}"
          >
            {{ t('lots.frise.ajouter') }}
          </button>
        </li>
      </ol>
    </Carte>

    <aside
      v-if="formulaire"
      class="panneau"
      role="dialog"
      aria-modal="true"
      :aria-label="formulaire.lot ? t('lots.formulaire.titre_modif', { id: formulaire.lot.id }) : t('lots.formulaire.titre_ajout')"
    >
      <p class="somme">
        {{ t('lots.panneau.somme', { somme: donnees.minimum, total: donnees.dureeTrimestres ?? donnees.minimum }) }}
        <strong v-if="donnees.reste > 0">{{ t('lots.panneau.reste', { n: donnees.reste }) }}</strong>
      </p>
      <FormulaireLot
        :initiative="id"
        :lot="formulaire.lot"
        :reste="donnees.reste"
        :duree-initiative="donnees.dureeTrimestres"
        @fait="fait"
        @annule="formulaire = undefined"
      />
    </aside>

    <PopupLot
      v-if="popup?.genre === 'livrables' && popup.lot"
      :titre="t('lots.popup.livrables', { lot: popup.lot.id })"
      @ferme="popup = undefined"
    >
      <ul class="liste-popup">
        <li
          v-for="(l, i) in livrablesDe(popup.lot)"
          :key="i"
        >
          {{ l }}
        </li>
      </ul>
    </PopupLot>
    <PopupLot
      v-if="popup?.genre === 'alertes'"
      :titre="t('lots.popup.alertes')"
      @ferme="popup = undefined"
    >
      <p
        v-if="alertesPopup.length === 0"
        class="vide"
      >
        {{ t('lots.popup.alertes_vide') }}
      </p>
      <ul class="liste-popup">
        <li
          v-for="(a, i) in alertesPopup"
          :key="i"
        >
          <Pill
            :couleur="couleurAlerte(a.niveau)"
            :libelle="libelleAlerte(a.code)"
          />
          <code>{{ a.lot }}</code>
          <IdLink
            v-if="a.cible !== null"
            :id="a.cible"
          />
        </li>
      </ul>
    </PopupLot>
    <AjoutDependanceRapide
      v-if="ajoutRapide"
      :lot="ajoutRapide.lot"
      :sens="ajoutRapide.sens"
      :initiative="id"
      @fait="ajoutFait"
      @annule="ajoutRapide = undefined"
    />

    <SectionDependances :id="id" />
  </div>
</template>

<style scoped>
.lots { display: grid; gap: 1.25rem; }
.conso { display: grid; grid-template-columns: minmax(10rem, 14rem) 1fr; gap: 0.5rem 1.5rem; margin: 0; }
dt { color: var(--texte-secondaire); }
dd { margin: 0; display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
progress { width: 8rem; accent-color: var(--couleur-accent); }
.note, .vide { margin: 0.75rem 0 0; color: var(--texte-secondaire); }
.erreur { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.frise-cartes { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); gap: 0.75rem; }
.decouper { display: grid; place-items: center; min-height: 6rem; border: 2px dashed var(--bordure); border-radius: var(--rayon); }
.decouper button, .synthese { font: inherit; padding: 0.2rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); cursor: pointer; }
.synthese { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); border-color: var(--statut-ecart); margin-right: 0.5rem; }
.panneau { position: fixed; top: 0; right: 0; bottom: 0; z-index: 40; width: min(34rem, 100vw); overflow: auto; padding: 1rem; display: grid; align-content: start; gap: 0.75rem; border-left: 1px solid var(--bordure); background: var(--surface); }
.somme { margin: 0; display: flex; gap: 1rem; flex-wrap: wrap; color: var(--texte-secondaire); }
.liste-popup { margin: 0; padding: 0; list-style: none; display: grid; gap: 0.5rem; }
.liste-popup li { display: flex; gap: 0.5rem; align-items: center; flex-wrap: wrap; }
</style>
