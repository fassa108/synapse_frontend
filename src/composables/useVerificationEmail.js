import { ref } from 'vue'
import { verifierEmailMembre } from '../services/membres'

/**
 * Ajout d'un membre en deux temps : l'administrateur saisit d'abord
 * l'adresse, EduHub dit ensuite ce qu'il faut demander. L'admin n'a
 * pas à deviner si la personne a déjà un compte.
 *
 * - statut : null tant que l'adresse n'est pas vérifiée, puis
 *   'nouveau' | 'invitation' | 'activation' (voir verifierEmailMembre)
 * - explication : phrase à afficher quand il n'y a rien d'autre à saisir
 */
export const useVerificationEmail = (tenantId) => {
  const statut = ref(null)

  const verifier = async (email) => {
    statut.value = (await verifierEmailMembre(tenantId, email.trim())).statut
  }

  const reinitialiser = () => {
    statut.value = null
  }

  const explication = (email) =>
    ({
      invitation:
        `${email} a déjà un compte EduHub. Cette personne recevra une invitation ` +
        `à rejoindre l'organisme, valable 7 jours, et n'y aura accès qu'après l'avoir acceptée.`,
      activation:
        `${email} a déjà un compte EduHub, mais il n'a jamais été activé. ` +
        `Il sera ajouté à l'organisme et recevra un nouveau lien d'activation.`,
    })[statut.value] ?? ''

  return { statut, verifier, reinitialiser, explication }
}
