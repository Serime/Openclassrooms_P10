import type { Status, Topic } from '@ycyw/contracts';

/** Textes affichés. L'application complète les rangera par langue (next-intl). */
export const TOPIC_LABELS: Record<Topic, string> = {
  BOOKING: 'Ma réservation',
  PAYMENT: 'Un paiement',
  VEHICLE: 'Le véhicule',
  OTHER: 'Autre question',
};

export const STATUS_LABELS: Record<Status, string> = {
  WAITING: 'En attente',
  OPEN: 'En cours',
  CLOSED: 'Clôturée',
};

const languages = new Intl.DisplayNames(['fr'], { type: 'language' });

/** « français » plutôt que « fr-FR », qu'un lecteur d'écran épellerait. */
export const formatLanguage = (locale: string) => languages.of(new Intl.Locale(locale).language) ?? locale;

export const formatTime = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso));
