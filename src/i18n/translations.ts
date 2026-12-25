export type Language = 'en' | 'fr';

const en = {
  appName: 'Pill Reminder',
  // Home
  dosesLeftToday: (n: number) =>
    n === 0 ? 'All doses taken today' : n === 1 ? '1 dose left today' : `${n} doses left today`,
  noMedsYet: 'No medications yet',
  noMedsHint: 'Tap + to add your first medication reminder.',
  today: 'Today',
  upcoming: 'Upcoming',
  allMeds: 'All medications',
  completed: 'Completed',
  missed: 'Missed',
  todaysSchedule: "Today's schedule",
  nothingToday: 'Nothing scheduled for today.',
  nothingHere: 'Nothing here.',
  // Dose
  taken: 'Taken',
  skipped: 'Skipped',
  takenAt: (time: string) => `Taken at ${time}`,
  markTaken: 'Mark as taken',
  skip: 'Skip',
  undo: 'Undo',
  snooze: 'Snooze 10 min',
  // Form
  newMedication: 'New medication',
  editMedication: 'Edit medication',
  name: 'Name',
  namePlaceholder: 'e.g. Paracetamol',
  dosage: 'Dosage',
  dosagePlaceholder: 'e.g. 500 mg',
  form: 'Form',
  quantity: 'Quantity per dose',
  times: 'Reminder times',
  addTime: 'Add time',
  repeat: 'Repeat',
  everyDay: 'Every day',
  color: 'Color',
  stock: 'Pills in stock',
  stockHint: 'Optional. You will be warned when it runs low.',
  notes: 'Notes',
  notesPlaceholder: 'e.g. Take with food',
  save: 'Save',
  cancel: 'Cancel',
  delete: 'Delete',
  deleteConfirmTitle: 'Delete medication?',
  deleteConfirmBody: (name: string) => `"${name}" and its reminders will be removed.`,
  nameRequired: 'Please enter a medication name.',
  timeRequired: 'Please add at least one reminder time.',
  dayRequired: 'Please select at least one day.',
  lowStock: (n: number) => `Low stock: ${n} left`,
  inStock: (n: number) => `${n} in stock`,
  forms: {
    pill: 'Pill',
    capsule: 'Capsule',
    liquid: 'Liquid',
    injection: 'Injection',
    drops: 'Drops',
    inhaler: 'Inhaler',
  },
  timesPerDay: (n: number) => (n === 1 ? 'Once a day' : `${n} times a day`),
  weekdaysShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  // Settings
  settings: 'Settings',
  language: 'Language',
  notifications: 'Notifications',
  notificationsOn: 'Allowed',
  notificationsOff: 'Not allowed — tap to enable',
  exactAlarms: 'Exact-time alarms',
  exactAlarmsHint: 'Lets Android ring exactly on time',
  testNotification: 'Send a test reminder',
  testSent: 'A test reminder will appear in 5 seconds.',
  about: 'About',
  aboutBody:
    'Pill Reminder helps you remember your medication. It does not replace advice from your doctor or pharmacist.',
  // Notifications
  notifTitle: (name: string) => `Time for ${name}`,
  notifBody: (qty: number, dosage: string, form: string, notes: string) =>
    [`Take ${qty} × ${form.toLowerCase()}${dosage ? ` (${dosage})` : ''}`, notes]
      .filter(Boolean)
      .join(' — '),
  channelName: 'Medication reminders',
  permissionDeniedTitle: 'Notifications are off',
  permissionDeniedBody:
    'Enable notifications in your phone settings so Pill Reminder can remind you to take your medication.',
  openSettings: 'Open settings',
};

export type Strings = typeof en;

const fr: Strings = {
  appName: 'Rappel Médicaments',
  dosesLeftToday: (n) =>
    n === 0
      ? "Toutes les prises du jour sont faites"
      : n === 1
        ? "1 prise restante aujourd'hui"
        : `${n} prises restantes aujourd'hui`,
  noMedsYet: 'Aucun médicament',
  noMedsHint: 'Appuyez sur + pour ajouter votre premier rappel.',
  today: "Aujourd'hui",
  upcoming: 'À venir',
  allMeds: 'Tous les médicaments',
  completed: 'Terminés',
  missed: 'Manqués',
  todaysSchedule: 'Programme du jour',
  nothingToday: "Rien de prévu aujourd'hui.",
  nothingHere: 'Rien ici.',
  taken: 'Pris',
  skipped: 'Ignoré',
  takenAt: (time) => `Pris à ${time}`,
  markTaken: 'Marquer comme pris',
  skip: 'Ignorer',
  undo: 'Annuler',
  snooze: 'Rappeler dans 10 min',
  newMedication: 'Nouveau médicament',
  editMedication: 'Modifier le médicament',
  name: 'Nom',
  namePlaceholder: 'ex. Paracétamol',
  dosage: 'Dosage',
  dosagePlaceholder: 'ex. 500 mg',
  form: 'Forme',
  quantity: 'Quantité par prise',
  times: 'Heures de rappel',
  addTime: 'Ajouter une heure',
  repeat: 'Répéter',
  everyDay: 'Tous les jours',
  color: 'Couleur',
  stock: 'Comprimés en stock',
  stockHint: 'Facultatif. Vous serez averti quand le stock sera bas.',
  notes: 'Remarques',
  notesPlaceholder: 'ex. À prendre pendant le repas',
  save: 'Enregistrer',
  cancel: 'Annuler',
  delete: 'Supprimer',
  deleteConfirmTitle: 'Supprimer le médicament ?',
  deleteConfirmBody: (name) => `« ${name} » et ses rappels seront supprimés.`,
  nameRequired: 'Veuillez saisir le nom du médicament.',
  timeRequired: 'Veuillez ajouter au moins une heure de rappel.',
  dayRequired: 'Veuillez sélectionner au moins un jour.',
  lowStock: (n) => `Stock bas : ${n} restant${n > 1 ? 's' : ''}`,
  inStock: (n) => `${n} en stock`,
  forms: {
    pill: 'Comprimé',
    capsule: 'Gélule',
    liquid: 'Sirop',
    injection: 'Injection',
    drops: 'Gouttes',
    inhaler: 'Inhalateur',
  },
  timesPerDay: (n) => (n === 1 ? 'Une fois par jour' : `${n} fois par jour`),
  weekdaysShort: ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'],
  settings: 'Paramètres',
  language: 'Langue',
  notifications: 'Notifications',
  notificationsOn: 'Autorisées',
  notificationsOff: 'Non autorisées — appuyez pour activer',
  exactAlarms: 'Alarmes à l’heure exacte',
  exactAlarmsHint: 'Permet à Android de sonner pile à l’heure',
  testNotification: 'Envoyer un rappel de test',
  testSent: 'Un rappel de test apparaîtra dans 5 secondes.',
  about: 'À propos',
  aboutBody:
    'Rappel Médicaments vous aide à ne pas oublier vos traitements. Il ne remplace pas l’avis de votre médecin ou pharmacien.',
  notifTitle: (name) => `C’est l’heure de prendre ${name}`,
  notifBody: (qty, dosage, form, notes) =>
    [`Prendre ${qty} × ${form.toLowerCase()}${dosage ? ` (${dosage})` : ''}`, notes]
      .filter(Boolean)
      .join(' — '),
  channelName: 'Rappels de médicaments',
  permissionDeniedTitle: 'Notifications désactivées',
  permissionDeniedBody:
    'Activez les notifications dans les réglages du téléphone pour recevoir vos rappels de médicaments.',
  openSettings: 'Ouvrir les réglages',
};

export const translations: Record<Language, Strings> = { en, fr };

export const languageNames: Record<Language, string> = {
  en: 'English',
  fr: 'Français',
};
