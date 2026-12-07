/** « LinkedIn »: the profile link a worker sends with every application. */
export const linkedinContent = {
  title: "LinkedIn",
  seoTitle: "LinkedIn — Rabotka",
  row: { added: "Ajouté", missing: "À ajouter" },
  loadError: "Impossible de charger votre LinkedIn.",
  intro: {
    title: "Ajoutez votre LinkedIn",
    body: "Votre profil LinkedIn part avec chacune de vos candidatures : les recruteurs y voient votre parcours.",
  },
  how: {
    title: "Où trouver le lien ?",
    steps: [
      "Ouvrez l’application LinkedIn et allez sur votre profil.",
      "Touchez « … » puis « Partager le profil » → « Copier le lien ».",
      "Revenez ici et collez-le.",
    ],
  },
  field: {
    label: "Lien de votre profil LinkedIn",
    placeholder: "linkedin.com/in/votre-nom",
  },
  save: "Enregistrer",
  saved: "LinkedIn ajouté à votre profil.",
  open: "Voir mon profil LinkedIn",
  sent: "Envoyé avec vos candidatures.",
  remove: "Retirer",
  removed: "LinkedIn retiré de votre profil.",
  confirm: {
    title: "Retirer votre LinkedIn ?",
    body: "Vos prochaines candidatures partiront sans votre LinkedIn.",
    action: "Retirer",
  },
} as const;
