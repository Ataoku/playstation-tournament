import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core'

/**
 * Turnuva kategorileri: "calisanlar" ve "ogrenciler".
 * Excel'deki sayfa başlıkları ve bilgi satırları burada saklanır.
 */
export const categories = pgTable('categories', {
  id: text().primaryKey(),
  name: text().notNull(),
  title: text().notNull(),
  info: text(),
  openingMeeting: text('opening_meeting'),
  hasDepartments: boolean('has_departments').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
})

export const players = pgTable(
  'players',
  {
    id: serial().primaryKey(),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id),
    name: text().notNull(),
    department: text(),
    groupName: text('group_name').notNull(),
    /** Gruplar sayfasındaki "Lig Sırası" — eşitlikte son sıralama ölçütü. */
    seedOrder: integer('seed_order').notNull(),
    /** Fikstür sayfasındaki "Oyuncu Listesi" numarası. */
    rosterNo: integer('roster_no'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    unique('players_category_name_unique').on(t.categoryId, t.name),
    index('players_category_idx').on(t.categoryId),
  ],
)

/**
 * Maçlar. `id` ve `code` benzersizdir; Excel'deki maç numarası (`match_no`)
 * çalışanlar kategorisinde tekrar ettiği için anahtar olarak kullanılmaz.
 */
export const matches = pgTable(
  'matches',
  {
    id: serial().primaryKey(),
    code: text().notNull().unique(),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id),
    matchNo: integer('match_no').notNull(),
    /** lig | ceyrek | yari | ucunculuk | final */
    stage: text().notNull(),
    groupName: text('group_name'),
    /** Eleme maçları için ağaç anahtarı: CF1..CF4, YF1, YF2, UCUNCU, FINAL */
    bracketKey: text('bracket_key'),
    matchDate: date('match_date', { mode: 'string' }).notNull(),
    timeSlot: text('time_slot').notNull(),
    console: text().notNull(),
    player1Id: integer('player1_id').references(() => players.id, {
      onDelete: 'set null',
    }),
    player2Id: integer('player2_id').references(() => players.id, {
      onDelete: 'set null',
    }),
    /** Eleme eşleşmesinin kaynağı: group:A:1, winner:CF1, loser:YF1 */
    player1Source: text('player1_source'),
    player2Source: text('player2_source'),
    score1: integer(),
    score2: integer(),
    /** Eleme maçında skor eşitse (penaltılar) kazananı belirler. */
    winnerId: integer('winner_id').references(() => players.id, {
      onDelete: 'set null',
    }),
    notes: text(),
    /** Aktarımın yapıldığı Excel satırı (izlenebilirlik için). */
    excelRow: integer('excel_row'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    unique('matches_category_bracket_unique').on(t.categoryId, t.bracketKey),
    index('matches_category_idx').on(t.categoryId),
  ],
)

export type Category = typeof categories.$inferSelect
export type Player = typeof players.$inferSelect
export type Match = typeof matches.$inferSelect
