/**
 * Invitations à rejoindre un organisme, pour une personne qui a déjà
 * un compte EduHub actif. Elle n'entre dans l'organisme qu'après avoir accepté.
 *
 * Côté administrateur : /api/accounts/tenants/<tenantId>/invitations/
 * Côté personne invitée (lien de l'email, sans connexion) : /api/accounts/invitations/<token>/
 */

import api, { publicApi } from './api'

export const getInvitations = (tenantId) =>
  api
    .get(`accounts/tenants/${tenantId}/invitations/`)
    .then((r) => r.data)

// Nouveau lien valable 7 jours ; l'ancien ne marche plus
export const renvoyerInvitationOrganisme = (tenantId, invitationId) =>
  api
    .post(`accounts/tenants/${tenantId}/invitations/${invitationId}/renvoyer/`)
    .then((r) => r.data)

export const annulerInvitationOrganisme = (tenantId, invitationId) =>
  api.delete(`accounts/tenants/${tenantId}/invitations/${invitationId}/`)

export const getInvitationPublique = (token) =>
  publicApi
    .get(`accounts/invitations/${token}/`)
    .then((r) => r.data)

export const accepterInvitation = (token) =>
  publicApi
    .post(`accounts/invitations/${token}/accepter/`)
    .then((r) => r.data)

export const refuserInvitation = (token) =>
  publicApi
    .post(`accounts/invitations/${token}/refuser/`)
    .then((r) => r.data)
