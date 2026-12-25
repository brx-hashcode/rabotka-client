export const editProfileContent = {
  sheet: {
    title: "Modifier le profil",
    description: "Mettez à jour vos informations personnelles",
  },
  avatar: {
    uploaded: "Photo de profil",
    upload: "Importer une photo",
    build: "Créer un avatar",
    change: "Modifier la photo",
    // No photo yet: there is nothing to change.
    add: "Ajouter une photo",
    choose: "Une photo de vous, ou un avatar si vous préférez.",
    buildHint: "Coiffure, teint et couleur au choix",
    hint: "PNG ou JPG, jusqu’à 5 Mo",
    uploading: "Envoi en cours…",
    errors: {
      uploadFailed: "La photo n'a pas pu être envoyée. Réessayez.",
      fileTooLarge: "Cette photo dépasse 5 Mo.",
      invalidType: "Choisissez une photo PNG ou JPG.",
    },
  },
  fields: {
    address: {
      label: "Adresse",
      placeholder: "Rue, quartier",
    },
    firstName: {
      label: "Prénom",
      placeholder: "Votre prénom",
    },
    lastName: {
      label: "Nom",
      placeholder: "Votre nom",
    },
    description: {
      label: "À propos de moi",
      placeholder: "Décrivez-vous en quelques mots…",
      charCount: "/500",
    },
    directPhone: {
      label: "Numéro direct (facultatif)",
      placeholder: "Numéro avec indicatif pays",
      hint: "Si votre numéro WhatsApp n'est pas celui sur lequel on peut vous appeler.",
    },
    email: {
      label: "E-mail (facultatif)",
      placeholder: "nom@exemple.com",
      hint: "Pour recevoir vos factures. Laissez vide si vous n'en avez pas.",
    },
  },
  categories: {
    label: "Domaines d'activité",
    hint: "Choisissez jusqu'à 5 domaines",
    placeholder: "Choisir un domaine",
    addLabel: "+ Ajouter un domaine",
  },
  buttons: {
    edit: "Modifier",
    save: "Enregistrer",
    saving: "Enregistrement...",
  },
  toast: {
    success: "Profil mis à jour.",
    error: "Votre profil n'a pas pu être mis à jour. Réessayez.",
  },
} as const;
