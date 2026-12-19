/**
 * Tables de la preuve de concept.
 * Elles reprennent la figure 7 de la proposition d'architecture, limitée au tchat.
 */
import { ROLES, STATUSES, TOPICS } from '@ycyw/contracts';
import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';

const instant = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => instant('created_at').notNull().defaultNow();
const updatedAt = () => instant('updated_at').notNull().defaultNow();

// --- Comptes. Les colonnes sans équivalent dans la figure 7 sont exigées par Better Auth. ---

export const appUser = pgTable(
  'app_user',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull().unique(),
    emailVerified: boolean('email_verified').notNull().default(false),
    name: text('display_name').notNull(),
    role: text('role', { enum: ROLES }).notNull().default('CUSTOMER'),
    locale: text('locale').notNull().default('fr-FR'),
    image: text('image'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [check('app_user_role', sql`${table.role} IN ('CUSTOMER', 'ADVISOR')`)],
);

export const account = pgTable(
  'account',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => appUser.id, { onDelete: 'cascade' }),
    providerId: text('provider_id').notNull(),
    accountId: text('account_id').notNull(),
    /** Empreinte Argon2id, jamais le mot de passe. */
    password: text('password_hash'),
    // Toujours vides ici : Better Auth exige ces colonnes pour la connexion par un autre service.
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: instant('access_token_expires_at'),
    refreshTokenExpiresAt: instant('refresh_token_expires_at'),
    scope: text('scope'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [unique('account_provider').on(table.providerId, table.accountId), index('account_user').on(table.userId)],
);

export const session = pgTable(
  'session',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => appUser.id, { onDelete: 'cascade' }),
    token: text('token').notNull().unique(),
    expiresAt: instant('expires_at').notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index('session_user').on(table.userId)],
);

export const verification = pgTable('verification', {
  id: uuid('id').primaryKey().defaultRandom(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: instant('expires_at').notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// --- Tchat ---

export const conversation = pgTable(
  'conversation',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    customerId: uuid('customer_id').notNull().references(() => appUser.id),
    advisorId: uuid('advisor_id').references(() => appUser.id),
    topic: text('topic', { enum: TOPICS }).notNull(),
    locale: text('locale').notNull(),
    status: text('status', { enum: STATUSES }).notNull().default('WAITING'),
    /** Numéro du dernier message. Augmenté sous verrou, d'où une suite sans trou. */
    lastSequence: integer('last_sequence').notNull().default(0),
    createdAt: createdAt(),
    closedAt: instant('closed_at'),
  },
  (table) => [
    check('conversation_topic', sql`${table.topic} IN ('BOOKING', 'PAYMENT', 'VEHICLE', 'OTHER')`),
    check('conversation_status', sql`${table.status} IN ('WAITING', 'OPEN', 'CLOSED')`),
    // Une conversation ouverte a toujours un conseiller, une demande en attente n'en a jamais.
    check('conversation_advisor', sql`(${table.status} <> 'OPEN' OR ${table.advisorId} IS NOT NULL)
      AND (${table.status} <> 'WAITING' OR ${table.advisorId} IS NULL)`),
    index('conversation_queue').on(table.status, table.createdAt),
    index('conversation_customer').on(table.customerId),
    index('conversation_advisor_index').on(table.advisorId),
  ],
);

export const message = pgTable(
  'message',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    conversationId: uuid('conversation_id').notNull().references(() => conversation.id, { onDelete: 'cascade' }),
    sequence: integer('sequence').notNull(),
    clientMessageId: uuid('client_message_id').notNull(),
    authorId: uuid('author_id').notNull().references(() => appUser.id),
    body: text('body').notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    // Deux garanties tenues par la base, même si le code se trompe : pas de doublon, pas de désordre.
    unique('message_order').on(table.conversationId, table.sequence),
    unique('message_once').on(table.conversationId, table.clientMessageId),
    check('message_body', sql`char_length(${table.body}) BETWEEN 1 AND 2000`),
  ],
);
