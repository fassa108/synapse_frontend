<script setup>
/**
 * InvitationsEnAttente — invitations envoyées à des personnes qui ont
 * déjà un compte EduHub et qui n'ont pas encore répondu.
 *
 * Seule l'adresse est affichée : le nom n'apparaît dans la liste des
 * membres qu'une fois l'invitation acceptée. Rien ne s'affiche s'il n'y
 * a aucune invitation pour ce rôle.
 *
 * Props :
 *   - tenantId
 *   - role : 'FORMATEUR' | 'APPRENANT'
 * Exposé :
 *   - recharger() : à appeler après un ajout
 */
import { ref, computed, onMounted } from 'vue'
import InfoBanner from '../ui/InfoBanner.vue'
import {
  getInvitations,
  renvoyerInvitationOrganisme,
  annulerInvitationOrganisme,
} from '../../services/invitations'

const props = defineProps({
  tenantId: { type: [Number, String], required: true },
  role:     { type: String, required: true },
})

const invitations = ref([])
const enCours = ref(null) // id de l'invitation en cours de traitement
const retour = ref(null)  // { variant, message }

const duRole = computed(() => invitations.value.filter((i) => i.role === props.role))

const recharger = async () => {
  try {
    invitations.value = await getInvitations(props.tenantId)
  } catch {
    // Non bloquant : la liste des membres reste utilisable
  }
}

onMounted(recharger)
defineExpose({ recharger })

const dateCourte = (iso) => new Date(iso).toLocaleDateString('fr-FR')

const renvoyer = async (invitation) => {
  enCours.value = invitation.id
  retour.value = null
  try {
    const maj = await renvoyerInvitationOrganisme(props.tenantId, invitation.id)
    invitations.value = invitations.value.map((i) => (i.id === maj.id ? maj : i))
    retour.value = { variant: 'success', message: `Invitation renvoyée à ${maj.email}. Le nouveau lien est valable 7 jours.` }
  } catch (e) {
    retour.value = {
      variant: 'error',
      message: e.response?.status === 429
        ? "Trop d'envois pour cette invitation. Réessayez dans une heure."
        : "L'invitation n'a pas pu être renvoyée.",
    }
  } finally {
    enCours.value = null
  }
}

const annuler = async (invitation) => {
  if (!window.confirm(`Annuler l'invitation envoyée à ${invitation.email} ? Le lien reçu ne fonctionnera plus.`)) return
  enCours.value = invitation.id
  retour.value = null
  try {
    await annulerInvitationOrganisme(props.tenantId, invitation.id)
    invitations.value = invitations.value.filter((i) => i.id !== invitation.id)
  } catch {
    retour.value = { variant: 'error', message: "L'invitation n'a pas pu être annulée." }
  } finally {
    enCours.value = null
  }
}

const bouton = 'flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition disabled:cursor-wait disabled:opacity-60'
</script>

<template>
  <section v-if="duRole.length" class="mb-6 rounded-2xl border border-slate-200 bg-white">
    <div class="flex items-center gap-2 border-b border-slate-100 px-5 py-3">
      <i class="fa-solid fa-envelope-open-text text-indigo-500"></i>
      <h2 class="font-['Sora'] text-sm font-semibold text-gray-900">
        Invitations envoyées ({{ duRole.length }})
      </h2>
      <span class="font-['Plus_Jakarta_Sans'] text-xs text-zinc-400">
        en attente de réponse
      </span>
    </div>

    <InfoBanner v-if="retour" :variant="retour.variant" :message="retour.message" class="mx-5 mt-3" />

    <ul class="divide-y divide-slate-100 font-['Plus_Jakarta_Sans'] text-sm">
      <li v-for="inv in duRole" :key="inv.id" class="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
        <div>
          <p class="font-medium text-gray-900">{{ inv.email }}</p>
          <p class="text-xs" :class="inv.expiree ? 'text-red-500' : 'text-zinc-500'">
            {{ inv.expiree
              ? `Expirée le ${dateCourte(inv.date_expiration)}`
              : `Envoyée le ${dateCourte(inv.date_creation)}, valable jusqu'au ${dateCourte(inv.date_expiration)}` }}
          </p>
        </div>
        <div class="flex items-center gap-1">
          <button
            type="button"
            :class="[bouton, 'text-indigo-600 hover:bg-indigo-50']"
            :disabled="enCours === inv.id"
            @click="renvoyer(inv)"
          >
            <i class="fa-solid fa-paper-plane"></i> Renvoyer
          </button>
          <button
            type="button"
            :class="[bouton, 'text-red-600 hover:bg-red-50']"
            :disabled="enCours === inv.id"
            @click="annuler(inv)"
          >
            <i class="fa-solid fa-xmark"></i> Annuler
          </button>
        </div>
      </li>
    </ul>
  </section>
</template>
