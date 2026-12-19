<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
import { periodeDeCampagne, type ChoixRetentionApi } from '~/utils/grille-campagne'

/**
 * Pastille de statut de l'annuelle : un clic ouvre la liste des choix possibles (au lieu d'avancer d'un état). Les choix, leur ordre et leur disponibilité
 * viennent du serveur (`ligne.choixRetention`, TECH-E02-F08) : le front ne fait que les mettre en forme. Le geste est annoncé (`statut`), l'appelant écrit et relit ;
 * les droits sont ceux du serveur (`modifiable.retention`).
 */
export type StatutRetention = { statut: 'non_retenue' | 'retenue' | 'planifiee'; campagne?: string }
/** Ce que le menu lit d'une ligne : celle de la grille, ou celle que la fiche compose de sa situation (mêmes choix, mêmes droits). */
export type LigneMenuRetention = {
  initiative: string
  reliquat: boolean
  choixRetention: readonly ChoixRetentionApi[]
  choix: { nature: 'case' | 'engagee' | 'retenue' }
  modifiable: { retention: boolean }
}
const props = defineProps<{ ligne: LigneMenuRetention; edition: boolean }>()
const emit = defineEmits<{ statut: [choix: StatutRetention] }>()
const { t } = useI18n()
const ouvert = ref(false)
const idListe = useId()
const l = computed(() => props.ligne)
const court = (campagne: string | null): string => { const p = periodeDeCampagne(campagne); return p === null ? '' : t(`budget.periode_campagne.${p}`) }

type Option = { indisponible?: boolean; cle: string; libelle: string; couleur: 'accent' | 'conforme' | 'brouillon' | 'attente'; courant: boolean; choix: StatutRetention }
const RAISON = { campagne_a_ouvrir: 'budget.arbitrer.menu.planifiee_a_ouvrir', hors_portefeuille: 'budget.arbitrer.menu.planifiee_hors_portefeuille' } as const
const option = (c: ChoixRetentionApi): Option => {
  const choix: StatutRetention = { statut: c.statut, ...(c.campagne === null ? {} : { campagne: c.campagne }) }
  const base = { courant: c.courant, choix, ...(c.indisponible === null ? {} : { indisponible: true }) }
  if (c.statut === 'non_retenue') return { ...base, cle: 'non_retenue', libelle: t('budget.arbitrer.choix.non_retenue'), couleur: 'brouillon' }
  if (c.statut === 'retenue') return { ...base, cle: 'retenue', libelle: t('budget.arbitrer.choix.retenue_annuelle'), couleur: 'accent' }
  if (c.courant) {
    return l.value.reliquat
      ? { ...base, cle: 'reliquat', libelle: t('budget.grille.reliquat'), couleur: 'attente' }
      : { ...base, cle: 'planifiee', libelle: t('budget.arbitrer.choix.retenue', { campagne: court(c.campagne) }), couleur: 'conforme' }
  }
  const cle = c.indisponible === null ? 'budget.arbitrer.menu.planifiee' : RAISON[c.indisponible]
  return { ...base, cle: `planifiee-${c.campagne ?? ''}`, libelle: t(cle, { campagne: court(c.campagne) }), couleur: 'conforme' }
}
const options = computed<readonly Option[]>(() => {
  const liste = l.value.choixRetention.map(option)
  const planifiable = l.value.choix.nature !== 'retenue'
  const aucune: Option = { cle: 'aucune', libelle: t('budget.arbitrer.menu.aucune'), couleur: 'brouillon', courant: false, indisponible: true, choix: { statut: 'non_retenue' } }
  return planifiable && !l.value.choixRetention.some((c) => c.statut === 'planifiee') ? [...liste, aucune] : liste
})
const repli: Option = { cle: 'non_retenue', libelle: '', couleur: 'brouillon', courant: true, choix: { statut: 'non_retenue' } }
const courante = computed<Option>(() => options.value.find((o) => o.courant) ?? { ...repli, libelle: t('budget.arbitrer.choix.non_retenue') })
const actif = computed(() => props.edition && l.value.modifiable.retention)
const sortie = (e: FocusEvent): void => {
  if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) ouvert.value = false
}
const declencheur = ref<HTMLButtonElement | null>(null)
const liste = ref<HTMLDivElement | null>(null)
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
    <div
      v-if="ouvert && actif"
      :id="idListe"
      ref="liste"
      class="liste"
      role="menu"
      :aria-label="t('budget.arbitrer.menu.titre', { id: l.initiative })"
      :data-testid="`menu-${l.initiative}`"
      @keydown="clavierListe"
    >
      <button
        v-for="o in options"
        :key="o.cle"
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
    </div>
  </span>
</template>

<style scoped>
.menu-statut { position: relative; display: inline-block; }
.declencheur { display: inline-flex; align-items: center; gap: 0.2rem; padding: 0; border: 0; background: none; font: inherit; cursor: pointer; }
.declencheur:disabled { cursor: default; }
.chevron { font-size: 0.7rem; color: var(--texte-secondaire); }
.chevron::before { content: '\25BE'; }
.liste { position: absolute; z-index: 20; top: 100%; left: 0; display: grid; margin: 0.25rem 0 0; padding: 0.25rem; min-width: 11rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: 0.5rem; box-shadow: 0 6px 18px rgb(0 0 0 / 0.15); }
@media (max-width: 56.25rem) { .liste { grid-template-columns: minmax(0, 1fr); } }
.option { display: flex; align-items: center; gap: 0.5rem; width: 100%; padding: 0.3rem 0.5rem; border: 0; border-radius: 0.35rem; background: none; font: inherit; text-align: left; cursor: pointer; }
.option:hover, .option:focus-visible { background: var(--surface-douce); }
.coche { width: 1rem; color: var(--texte-secondaire); }
.option[aria-checked='true'] .coche::before { content: '\2713'; }
</style>
