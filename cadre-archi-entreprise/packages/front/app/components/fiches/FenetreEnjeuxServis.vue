<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useApiEnjeux } from '~/api/enjeux'
import { useEnvoi } from '~/composables/useEnvoi'
import { corpsLienEnjeu, ecartsEnjeux, noeudsChoix, type ArbreChoixEnjeux, type LigneEnjeuServi } from '~/utils/enjeux-servis'

/**
 * Fenêtre « Rattacher à un enjeu » : recherche, puis choix d'un ou plusieurs enjeux, stratégiques ou opérationnels. Un enjeu déjà servi via un gap est grisé
 * (il n'a pas besoin d'un lien direct). Écriture par `commandes/gererLien` (une commande par ajout ou retrait) ; l'arbre des enjeux vient de `enjeux/arbre`.
 */
const props = defineProps<{ initiative: string; titre: string; lignes: readonly LigneEnjeuServi[] }>()
const emit = defineEmits<{ fait: []; ferme: [] }>()
const { t } = useI18n()
const api = useApiObjets()
const apiEnjeux = useApiEnjeux()
const arbre = ref<ArbreChoixEnjeux | undefined>(undefined)
const recherche = ref('')
const filtre = ref<'tous' | 'strategique' | 'operationnel'>('tous')
const actuels = computed(() => new Set(props.lignes.filter((l) => l.lien === 'direct').map((l) => l.id)))
const viaGap = computed(() => new Map(props.lignes.filter((l) => l.lien === 'via_gap').map((l) => [l.id, l])))
const voulus = ref<Set<string>>(new Set(actuels.value))
const { envoi, erreur, executer } = useEnvoi({ generique: 'enjeux.servis.erreur' })
const dialogue = ref<InstanceType<typeof Dialogue> | null>(null)

onMounted(async () => {
  try {
    arbre.value = await apiEnjeux.lireArbreEnjeux()
  } catch {
    erreur.value = t('enjeux.servis.erreur')
  }
})
const noeuds = computed(() => (arbre.value === undefined ? [] : noeudsChoix(arbre.value, recherche.value).filter((n) => filtre.value === 'tous' || n.niveau === filtre.value)))
const ecarts = computed(() => ecartsEnjeux(actuels.value, voulus.value))
const modifie = computed(() => ecarts.value.ajouter.length + ecarts.value.retirer.length > 0)
const basculer = (id: string): void => {
  const s = new Set(voulus.value)
  if (s.has(id)) s.delete(id)
  else s.add(id)
  voulus.value = s
}
const valider = async (): Promise<void> => {
  const ok = await executer(async () => {
    for (const enjeu of ecarts.value.ajouter) await api.gererLien(corpsLienEnjeu(props.initiative, enjeu, 'ajouter'))
    for (const enjeu of ecarts.value.retirer) await api.gererLien(corpsLienEnjeu(props.initiative, enjeu, 'retirer'))
  })
  if (ok) {
    emit('fait')
    dialogue.value?.fermer()
  }
}
</script>

<template>
  <Dialogue
    ref="dialogue"
    :titre="t('enjeux.servis.fenetre.titre')"
    variante="simple"
    largeur="large"
    soumettre
    @ferme="emit('ferme')"
    @soumet="valider"
  >
    <p class="contexte">
      {{ initiative }} · {{ titre }}
    </p>
    <div class="outils">
      <input
        v-model="recherche"
        type="search"
        :aria-label="t('enjeux.servis.fenetre.recherche')"
        :placeholder="t('enjeux.servis.fenetre.recherche')"
      >
      <div
        class="filtres"
        role="group"
        :aria-label="t('enjeux.servis.fenetre.niveau')"
      >
        <button
          v-for="n in (['tous', 'strategique', 'operationnel'] as const)"
          :key="n"
          type="button"
          :aria-pressed="filtre === n"
          @click="filtre = n"
        >
          {{ t(`enjeux.servis.fenetre.niveau_${n}`) }}
        </button>
      </div>
    </div>
    <ul
      class="arbre"
      :aria-label="t('enjeux.servis.fenetre.liste')"
    >
      <li
        v-for="n in noeuds"
        :key="n.id"
        :class="[n.niveau, { grise: viaGap.has(n.id) }]"
      >
        <label>
          <input
            type="checkbox"
            :checked="voulus.has(n.id)"
            :disabled="viaGap.has(n.id)"
            @change="basculer(n.id)"
          >
          <span class="code">{{ n.code }}</span>
          <span class="titre">{{ n.titre }}</span>
          <span
            v-if="n.niveau === 'strategique'"
            class="niveau"
          >{{ t('enjeux.servis.niveau.strategique') }}</span>
          <span
            v-if="viaGap.has(n.id)"
            class="via"
          >{{ t('enjeux.servis.deja_via_gap') }}</span>
        </label>
      </li>
      <li
        v-if="arbre !== undefined && noeuds.length === 0"
        class="vide"
      >
        {{ t('enjeux.servis.fenetre.aucun') }}
      </li>
    </ul>
    <p class="aide">
      {{ t('enjeux.servis.fenetre.aide') }}
    </p>
    <MessageErreur :message="erreur" />
    <template #pied>
      <span class="compte">{{ t('enjeux.servis.fenetre.selection', voulus.size) }}</span>
      <button
        type="button"
        class="bouton"
        @click="dialogue?.fermer()"
      >
        {{ t('enjeux.servis.fenetre.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi || !modifie"
      >
        {{ t('enjeux.servis.fenetre.rattacher') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.contexte { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.outils { display: flex; gap: 0.75rem; flex-wrap: wrap; align-items: center; margin-bottom: 0.75rem; }
input[type='search'] { flex: 1; min-width: 14rem; font: inherit; padding: 0.4rem 0.7rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.filtres { display: inline-flex; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); overflow: hidden; }
.filtres button { font: inherit; padding: 0.3rem 0.8rem; border: 0; background: var(--surface); color: var(--texte); cursor: pointer; }
.filtres button[aria-pressed='true'] { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.arbre { list-style: none; margin: 0; padding: 0; max-height: 22rem; overflow: auto; display: grid; gap: 0.1rem; }
@media (max-width: 56.25rem) { .arbre { grid-template-columns: minmax(0, 1fr); } }
.arbre li label { display: flex; align-items: center; gap: 0.6rem; padding: 0.4rem 0.6rem; border-radius: var(--rayon-petit); cursor: pointer; }
.arbre li.strategique label { font-weight: 600; background: var(--surface-douce); margin-top: 0.3rem; }
.arbre li.operationnel label { margin-left: 1.75rem; }
.arbre li.grise label { color: var(--texte-secondaire); cursor: not-allowed; }
.code { font-family: ui-monospace, Consolas, monospace; font-size: 0.85rem; padding: 0.05rem 0.4rem; border-radius: 6px; background: var(--surface-douce); }
.titre { flex: 1; min-width: 0; }
.niveau { font-size: 0.75rem; padding: 0.05rem 0.5rem; border: 1px solid var(--couleur-accent); border-radius: 999px; color: var(--couleur-accent); font-weight: 600; }
.via { font-size: 0.75rem; padding: 0.05rem 0.5rem; border-radius: 999px; background: var(--surface-douce); }
.vide, .aide { color: var(--texte-secondaire); }
.aide { margin: 0.75rem 0 0; font-size: 0.9rem; }
.compte { margin-right: auto; color: var(--texte-secondaire); }
</style>
