/** Every string on the « Références » screen, the worker's side. */
export const refereesContent = {
  screenTitle: "Références",
  loading: "Chargement…",
  invalidTitle: "Ce lien n’est plus valable",
  invalid: "Ouvrez le lien complet reçu sur WhatsApp ou dans vos notifications.",
  unavailable: "Cette page n’a pas pu être chargée. Vérifiez votre connexion et réessayez.",
  retry: "Réessayer",
  title: (business: string) => `${business} demande des références`,
  body: (room: number) =>
    `Indiquez ${room === 1 ? "une personne qui peut" : `jusqu’à ${room} personnes qui peuvent`} parler de votre travail : un ancien responsable, un client, un collègue. Chacune recevra un court questionnaire par e-mail.`,
  allNamed: (business: string) => `Merci. Les personnes indiquées ont reçu le questionnaire de ${business}.`,
  closed: "Cette candidature n’est plus en cours. Aucune autre référence n’est attendue.",
  named: "Personnes indiquées",
  state: {
    WAITING: "Questionnaire envoyé",
    DONE: "Terminé",
    CLOSED: "Clos",
  },
  referee: (n: number) => `Référence ${n}`,
  name: "Nom et prénom",
  email: "Adresse e-mail",
  relationship: "Lien (ex. ancien responsable)",
  company: "Organisation (facultatif)",
  addAnother: "Ajouter une autre personne",
  remove: "Retirer",
  privacy: (business: string) =>
    `Prévenez-les avant : leurs réponses sont transmises à ${business} uniquement, vous ne les verrez pas.`,
  incomplete: "Indiquez le nom, l’adresse e-mail et le lien de chaque personne.",
  send: "Envoyer",
  failed: "L’envoi n’a pas abouti. Réessayez.",
  sent: "Merci. Le questionnaire leur a été envoyé.",
  private: "Ce lien est personnel, merci de ne pas le partager.",
} as const;
