-- Table exigée par le relais PostgreSQL de Socket.IO (@socket.io/postgres-adapter).
-- Un signal PostgreSQL est limité à 8 000 octets : les messages plus longs passent par cette table.
-- Le relais la vide lui-même.
CREATE TABLE "socket_io_attachments" (
	"id" bigserial UNIQUE,
	"created_at" timestamptz DEFAULT now(),
	"payload" bytea
);
