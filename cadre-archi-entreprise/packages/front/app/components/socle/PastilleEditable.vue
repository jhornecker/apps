<script setup lang="ts">
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useMenuFlottant } from '~/composables/useMenuFlottant'
import type { TypeObjet } from '~/composables/useI18nStatut'
import type { CouleurPastille } from '~/utils/statuts'

/**
 * Pastille qui, si on lui donne des options, s'ouvre d'un clic sur la liste des valeurs disponibles : le même geste pour un statut
 * comme pour toute valeur énumérée (catégorie, classement…). Sans option, c'est une simple pastille. Deux usages : l'appelant écrit
 * lui-même (elle annonce le choix, `choisi`, et affiche l'éventuelle `erreur`), ou il donne `ecrire` et la pastille porte tout
 * l'envoi : un appel à la fois, message d'erreur traduit, menu refermé, puis `change` quand l'écriture a réussi. `ecrire` rend
 * `false` quand il n'a rien écrit (le choix est traité ailleurs, un dialogue de motif par exemple) : pas de `change` alors.
 */
export type PastilleOption = { valeur: string; type?: TypeObjet; code?: string; libelle?: string; couleur?: CouleurPastille; /** Titre de groupe (« 2027 ») : affiché au-dessus de la première option du groupe, pour ne pas confondre T2 2026 et T2 2027. */ groupe?: string }
const props = defineProps<{
  /** La pastille affichée. */
  type?: TypeObjet
  code?: string
  libelle?: string
  couleur?: CouleurPastille
  options: readonly PastilleOption[]
  /** Libellé accessible du déclencheur (« Changer le statut : En instruction »). */
  etiquette: string
  menu: string
  occupe?: boolean
  erreur?: string
  /** L'écriture du choix, confiée à la pastille (voir plus haut). */
  ecrire?: (valeur: string) => Promise<unknown>
}>()
const emit = defineEmits<{ choisi: [valeur: string]; change: [] }>()
const { envoi, erreur: erreurEnvoi, executer } = useEnvoi()
const { ouvert, racine, declencheur, menuEl, fermer, clavier } = useMenuFlottant()
defineExpose({ fermer })
const choisir = async (valeur: string): Promise<void> => {
  emit('choisi', valeur)
  const ecrire = props.ecrire
  if (ecrire === undefined || envoi.value) return
  let ecrit = true
  const ok = await executer(async () => {
    ecrit = (await ecrire(valeur)) !== false
  })
  fermer()
  if (ok && ecrit) emit('change')
}
</script>

<template>
  <span
    ref="racine"
    class="menu-statut"
    @keydown="clavier"
  >
    <button
      v-if="options.length > 0"
      ref="declencheur"
      type="button"
      class="declencheur"
      aria-haspopup="menu"
      :aria-expanded="ouvert"
      :aria-label="etiquette"
      @click="ouvert = !ouvert"
    >
      <Pill
        :type="type"
        :code="code"
        :libelle="libelle"
        :couleur="couleur"
      />
    </button>
    <Pill
      v-else
      :type="type"
      :code="code"
      :libelle="libelle"
      :couleur="couleur"
    />
    <div
      v-if="ouvert"
      ref="menuEl"
      class="menu"
      role="menu"
      :aria-label="menu"
    >
      <template
        v-for="(o, i) in options"
        :key="o.valeur"
      >
        <span
          v-if="o.groupe !== undefined && o.groupe !== options[i - 1]?.groupe"
          class="groupe"
          role="presentation"
        >{{ o.groupe }}</span>
        <button
          type="button"
          role="menuitem"
          :disabled="occupe || envoi"
          @click.stop="choisir(o.valeur)"
        >
          <Pill
            :type="o.type"
            :code="o.code"
            :libelle="o.libelle"
            :couleur="o.couleur"
          />
        </button>
      </template>
    </div>
    <MessageErreur
      :message="erreur || erreurEnvoi"
      balise="span"
    />
  </span>
</template>

<style scoped>
.menu-statut { position: relative; display: inline-flex; align-items: center; gap: 0.5rem; }
.declencheur { display: inline-flex; align-items: center; min-height: 1.5rem; gap: 0.25rem; padding: 0; border: 0; background: none; cursor: pointer; font: inherit; border-radius: 999px; }
.declencheur::after { content: ''; width: 0.4rem; height: 0.4rem; margin-left: 0.1rem; border-right: 2px solid var(--texte-secondaire); border-bottom: 2px solid var(--texte-secondaire); transform: translateY(-2px) rotate(45deg); }
.declencheur:hover { outline: 2px solid var(--bordure); outline-offset: 2px; }
.declencheur:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.menu {
  position: fixed; top: 0; left: 0; z-index: 50; display: grid; gap: 0.25rem; min-width: 11rem; margin: 0; padding: 0.4rem;
  background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); box-shadow: var(--ombre-panneau);
}
.menu button { width: 100%; padding: 0.3rem 0.5rem; border: 0; border-radius: var(--rayon-petit); background: none; text-align: left; cursor: pointer; font: inherit; }
.menu button:hover:not(:disabled), .menu button:focus-visible { background: var(--surface-douce); outline: none; }
.groupe { padding: 0.3rem 0.5rem 0; font-size: 0.75rem; font-weight: 700; letter-spacing: 0.04em; color: var(--texte-secondaire); border-top: 1px solid var(--bordure); }
.groupe:first-child { border-top: 0; padding-top: 0; }
.erreur { font-size: 0.8125rem; }
</style>
