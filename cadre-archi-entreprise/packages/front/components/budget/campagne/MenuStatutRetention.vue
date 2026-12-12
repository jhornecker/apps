<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
import { periodeDeCampagne, type LigneGrilleCampagneApi } from '~/utils/grille-campagne'

/**
 * Pastille de statut de l'annuelle : un clic ouvre la liste des choix possibles (au lieu d'avancer d'un état). Une initiative planifiée ou en reliquat ne peut que
 * passer en « non retenue » ; une fois non retenue, les autres statuts s'offrent : retenue (annuelle) ou planifiée dans l'une des campagnes de période ouvertes.
 * Mise en forme seulement : le geste est annoncé (`statut`), l'appelant écrit et relit ; les droits sont ceux du serveur (`modifiable.retention`).
 */
export type StatutRetention = { statut: 'non_retenue' | 'retenue' | 'planifiee'; campagne?: string }
const props = defineProps<{ ligne: LigneGrilleCampagneApi; campagnesPeriode: readonly { campagne: string; ouverte?: boolean; portefeuilles?: readonly string[] }[]; edition: boolean }>()
const emit = defineEmits<{ statut: [choix: StatutRetention] }>()
const { t } = useI18n()
const ouvert = ref(false)
const idListe = useId()
const l = computed(() => props.ligne)
const court = (campagne: string | null): string => { const p = periodeDeCampagne(campagne); return p === null ? '' : t(`budget.periode_campagne.${p}`) }

type Option = { indisponible?: boolean; cle: string; libelle: string; couleur: 'accent' | 'conforme' | 'brouillon' | 'attente'; courant: boolean; choix: StatutRetention }
const planifiee = computed(() => l.value.choix.nature === 'retenue')
const courante = computed<Option>(() => {
  if (planifiee.value) {
    return l.value.reliquat
      ? { cle: 'reliquat', libelle: t('budget.grille.reliquat'), couleur: 'attente', courant: true, choix: { statut: 'planifiee' } }
      : { cle: 'planifiee', libelle: t('budget.arbitrer.choix.retenue', { campagne: court(l.value.choix.campagne) }), couleur: 'conforme', courant: true, choix: { statut: 'planifiee', ...(l.value.choix.campagne === null ? {} : { campagne: l.value.choix.campagne }) } }
  }
  return l.value.choix.coche
    ? { cle: 'retenue', libelle: t('budget.arbitrer.choix.retenue_annuelle'), couleur: 'accent', courant: true, choix: { statut: 'retenue' } }
    : { cle: 'non_retenue', libelle: t('budget.arbitrer.choix.non_retenue'), couleur: 'brouillon', courant: true, choix: { statut: 'non_retenue' } }
})
const nonRetenue: Option = { cle: 'non_retenue', libelle: '', couleur: 'brouillon', courant: false, choix: { statut: 'non_retenue' } }
const options = computed<readonly Option[]>(() => {
  const nr = { ...nonRetenue, libelle: t('budget.arbitrer.choix.non_retenue') }
  if (planifiee.value) return [courante.value, nr]
  return [
    { ...nr, courant: !l.value.choix.coche },
    { cle: 'retenue', libelle: t('budget.arbitrer.choix.retenue_annuelle'), couleur: 'accent', courant: l.value.choix.coche, choix: { statut: 'retenue' } },
    ...(props.campagnesPeriode.length === 0 ? [{ cle: 'aucune', libelle: t('budget.arbitrer.menu.aucune'), couleur: 'brouillon', courant: false, indisponible: true, choix: { statut: 'non_retenue' } } as Option] : []),
    ...props.campagnesPeriode.map((c): Option => {
      const horsPerimetre = c.portefeuilles !== undefined && l.value.portefeuille !== null && !c.portefeuilles.includes(l.value.portefeuille)
      const cle = c.ouverte === false ? 'budget.arbitrer.menu.planifiee_a_ouvrir' : horsPerimetre ? 'budget.arbitrer.menu.planifiee_hors_portefeuille' : 'budget.arbitrer.menu.planifiee'
      return { cle: `planifiee-${c.campagne}`, libelle: t(cle, { campagne: court(c.campagne) }), couleur: 'conforme', courant: false, indisponible: c.ouverte === false || horsPerimetre, choix: { statut: 'planifiee', campagne: c.campagne } }
    }),
  ]
})
const actif = computed(() => props.edition && l.value.modifiable.retention)
const sortie = (e: FocusEvent): void => {
  if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) ouvert.value = false
}
const declencheur = ref<HTMLButtonElement | null>(null)
const liste = ref<HTMLUListElement | null>(null)
/** Options atteignables au clavier : les indisponibles sont désactivées, donc hors du parcours. */
const focusables = (): HTMLButtonElement[] => [...(liste.value?.querySelectorAll<HTMLButtonElement>('button.option:not(:disabled)') ?? [])]
const focaliser = (i: number): void => {
  const b = focusables()
  if (b.length === 0) return
  b[((i % b.length) + b.length) % b.length]?.focus()
}
const ouvrir = async (): Promise<void> => {
  ouvert.value = true
  await nextTick()
  const b = focusables()
  const i = b.findIndex((x) => x.getAttribute('aria-checked') === 'true')
  focaliser(Math.max(i, 0))
}
const fermer = (rendreFocus: boolean): void => {
  ouvert.value = false
  if (rendreFocus) declencheur.value?.focus()
}
const basculer = (): void => { if (ouvert.value) fermer(false); else void ouvrir() }
const clavierDeclencheur = (e: KeyboardEvent): void => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); void ouvrir() }
}
const clavierListe = (e: KeyboardEvent): void => {
  const b = focusables()
  const i = b.indexOf(document.activeElement as HTMLButtonElement)
  if (e.key === 'ArrowDown') focaliser(i + 1)
  else if (e.key === 'ArrowUp') focaliser(i - 1)
  else if (e.key === 'Home') focaliser(0)
  else if (e.key === 'End') focaliser(b.length - 1)
  else if (e.key === 'Tab') { fermer(false); return }
  else return
  e.preventDefault()
}
const choisir = (o: Option): void => {
  fermer(true)
  if (!o.courant && o.indisponible !== true) emit('statut', o.choix)
}
</script>

<template>
  <span
    class="menu-statut"
    @keydown.esc="fermer(true)"
    @focusout="sortie"
  >
    <button
      ref="declencheur"
      type="button"
      class="declencheur"
      :disabled="!actif"
      aria-haspopup="menu"
      :aria-expanded="ouvert"
      :aria-controls="idListe"
      :aria-label="`${courante.libelle} : ${t('budget.arbitrer.menu.titre', { id: l.initiative })}`"
      :data-testid="`retention-${l.initiative}`"
      @click="basculer"
      @keydown="clavierDeclencheur"
    >
      <Pill
        :libelle="courante.libelle"
        :couleur="courante.couleur"
      />
      <span
        v-if="actif"
        class="chevron"
        aria-hidden="true"
      />
    </button>
    <ul
      v-if="ouvert && actif"
      :id="idListe"
      ref="liste"
      class="liste"
      role="menu"
      :aria-label="t('budget.arbitrer.menu.titre', { id: l.initiative })"
      :data-testid="`menu-${l.initiative}`"
      @keydown="clavierListe"
    >
      <li
        v-for="o in options"
        :key="o.cle"
        role="none"
      >
        <button
          type="button"
          role="menuitemradio"
          class="option"
          tabindex="-1"
          :aria-checked="o.courant"
          :disabled="o.indisponible === true"
          :data-testid="`statut-${l.initiative}-${o.cle}`"
          @click="choisir(o)"
        >
          <span
            class="coche"
            aria-hidden="true"
          />
          <Pill
            :libelle="o.libelle"
            :couleur="o.couleur"
          />
        </button>
      </li>
    </ul>
  </span>
</template>

<style scoped>
.menu-statut { position: relative; display: inline-block; }
.declencheur { display: inline-flex; align-items: center; gap: 0.2rem; padding: 0; border: 0; background: none; font: inherit; cursor: pointer; }
.declencheur:disabled { cursor: default; }
.chevron { font-size: 0.7rem; color: var(--texte-secondaire); }
.chevron::before { content: '\25BE'; }
.liste { position: absolute; z-index: 20; top: 100%; left: 0; margin: 0.25rem 0 0; padding: 0.25rem; min-width: 11rem; list-style: none; background: var(--surface); border: 1px solid var(--bordure); border-radius: 0.5rem; box-shadow: 0 6px 18px rgb(0 0 0 / 0.15); }
.option { display: flex; align-items: center; gap: 0.5rem; width: 100%; padding: 0.3rem 0.5rem; border: 0; border-radius: 0.35rem; background: none; font: inherit; text-align: left; cursor: pointer; }
.option:hover, .option:focus-visible { background: var(--surface-douce); }
.coche { width: 1rem; color: var(--texte-secondaire); }
.option[aria-checked='true'] .coche::before { content: '\2713'; }
</style>
