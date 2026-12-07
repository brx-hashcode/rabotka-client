export const kycContent = {
  pending: {
    title: "Vérification en cours",
    body: "Votre profil est en cours de vérification. Vous recevrez une notification dès qu'elle sera terminée, et vous pourrez alors utiliser Rabotka pleinement.",
    shortLabel: "Vérification en cours",
  },
  // Signed up without identity documents (« Plus tard »).
  missing: {
    title: "Vérifiez votre identité",
    body: "Pour postuler ou publier une mission, envoyez votre pièce d'identité et un selfie. Un agent Rabotka les vérifie ensuite.",
    shortLabel: "Vérifiez votre identité",
    actionLabel: "Envoyer mes documents",
  },
  rejected: {
    title: "Vérification refusée",
    // Resending is the whole route: it puts the dossier back under review.
    // No claim, no support to write to.
    body: "Votre vérification d'identité n'a pas été validée. Envoyez de nouveaux documents : votre dossier sera réexaminé.",
    shortLabel: "Vérification refusée",
    actionLabel: "Envoyer de nouveaux documents",
  },
  screen: {
    backLabel: "Retour",
  },
  // While unverified profiles may work (`canWork`): nothing is blocked, so
  // these ask rather than wall — for everyone's safety, and for the badge.
  prompt: {
    missing: {
      title: "Vérifiez votre profil",
      body: "Pour la sécurité de tous sur Rabotka, envoyez votre pièce d'identité et un selfie. Votre profil portera ensuite le badge « vérifié » et passera en tête des suggestions.",
      actionLabel: "Vérifier mon profil",
      hint: "Pour la sécurité de tous, et le badge « vérifié »",
      // A status, not an action: verifying is done from « Mes informations ».
      badge: "Non vérifié",
    },
    rejected: {
      title: "Vérification refusée",
      body: "Pour la sécurité de tous sur Rabotka, envoyez de nouveaux documents : votre dossier sera réexaminé, et une fois validé votre profil portera le badge « vérifié ».",
      actionLabel: "Envoyer de nouveaux documents",
      hint: "Envoyez de nouveaux documents",
      badge: "Non vérifié",
    },
    pending: {
      title: "Vérification en cours",
      body: "Un agent Rabotka examine vos documents. Une fois validés, votre profil portera le badge « vérifié ».",
      actionLabel: "Voir mon dossier",
      hint: "Un agent examine vos documents",
      badge: "En vérification",
    },
  },
} as const;
