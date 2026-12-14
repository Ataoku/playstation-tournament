import { createServerFn } from '@tanstack/react-start'
import { and, asc, eq, or } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db/index'
import { categories, matches, players } from '../../db/schema'
import {
  checkPassword,
  endSession,
  isAdminRequest,
  isPasswordConfigured,
  requireAdmin,
  startSession,
} from './auth.server'
import type {
  CategoryData,
  CategoryDTO,
  MatchDTO,
  PlayerDTO,
} from './tournament'

const categoryId = z.enum(['calisanlar', 'ogrenciler'])
const groupName = z.enum(['A', 'B', 'C', 'D'])
const score = z.number().int().min(0).max(99).nullable()
const playerRef = z.number().int().positive().nullable()
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Geçersiz tarih')
const timeSlot = z
  .string()
  .trim()
  .regex(/^\d{2}:\d{2}( - \d{2}:\d{2})?$/, 'Saat "12:00 - 12:15" biçiminde olmalı')

function toPlayer(p: typeof players.$inferSelect): PlayerDTO {
  return {
    id: p.id,
    categoryId: p.categoryId,
    name: p.name,
    department: p.department,
    groupName: p.groupName,
    seedOrder: p.seedOrder,
    rosterNo: p.rosterNo,
  }
}

function toMatch(m: typeof matches.$inferSelect): MatchDTO {
  return {
    id: m.id,
    code: m.code,
    categoryId: m.categoryId,
    matchNo: m.matchNo,
    stage: m.stage,
    groupName: m.groupName,
    bracketKey: m.bracketKey,
    matchDate: m.matchDate,
    timeSlot: m.timeSlot,
    console: m.console,
    player1Id: m.player1Id,
    player2Id: m.player2Id,
    player1Source: m.player1Source,
    player2Source: m.player2Source,
    score1: m.score1,
    score2: m.score2,
    winnerId: m.winnerId,
    notes: m.notes,
    excelRow: m.excelRow,
  }
}

async function loadCategory(id: string): Promise<CategoryData | null> {
  const [category] = await db
    .select()
    .from(categories)
    .where(eq(categories.id, id))
  if (!category) return null
  const [ps, ms] = await Promise.all([
    db
      .select()
      .from(players)
      .where(eq(players.categoryId, id))
      .orderBy(asc(players.groupName), asc(players.seedOrder)),
    db
      .select()
      .from(matches)
      .where(eq(matches.categoryId, id))
      .orderBy(asc(matches.matchDate), asc(matches.timeSlot), asc(matches.id)),
  ])
  return {
    category: category as CategoryDTO,
    players: ps.map(toPlayer),
    matches: ms.map(toMatch),
  }
}

/* ------------------------------------------------------------------ */
/* Okuma                                                               */
/* ------------------------------------------------------------------ */

export const getSession = createServerFn({ method: 'GET' }).handler(
  async () => ({
    isAdmin: isAdminRequest(),
    passwordConfigured: isPasswordConfigured(),
  }),
)

export const getAllData = createServerFn({ method: 'GET' }).handler(
  async () => {
    const cats = await db
      .select()
      .from(categories)
      .orderBy(asc(categories.sortOrder))
    const result: CategoryData[] = []
    for (const c of cats) {
      const data = await loadCategory(c.id)
      if (data) result.push(data)
    }
    return result
  },
)

export const getCategoryData = createServerFn({ method: 'GET' })
  .validator(z.object({ categoryId }))
  .handler(async ({ data }) => loadCategory(data.categoryId))

/* ------------------------------------------------------------------ */
/* Oturum                                                              */
/* ------------------------------------------------------------------ */

export const login = createServerFn({ method: 'POST' })
  .validator(z.object({ password: z.string().min(1).max(200) }))
  .handler(async ({ data }) => {
    if (!isPasswordConfigured()) {
      return { ok: false as const, error: 'Yönetici şifresi henüz ayarlanmamış.' }
    }
    if (!checkPassword(data.password)) {
      return { ok: false as const, error: 'Şifre hatalı.' }
    }
    startSession()
    return { ok: true as const }
  })

export const logout = createServerFn({ method: 'POST' }).handler(async () => {
  endSession()
  return { ok: true }
})

/* ------------------------------------------------------------------ */
/* Maçlar                                                              */
/* ------------------------------------------------------------------ */

async function assertPlayersInCategory(cat: string, ids: (number | null)[]) {
  for (const id of ids) {
    if (id === null) continue
    const [p] = await db
      .select({ id: players.id })
      .from(players)
      .where(and(eq(players.id, id), eq(players.categoryId, cat)))
    if (!p) throw new Error('Seçilen oyuncu bu kategoride bulunamadı.')
  }
}

function normalizeResult(input: {
  score1: number | null
  score2: number | null
  winnerId: number | null
}) {
  if ((input.score1 === null) !== (input.score2 === null)) {
    throw new Error('İki skoru birlikte girin veya ikisini de boş bırakın.')
  }
  const tie = input.score1 !== null && input.score1 === input.score2
  return {
    score1: input.score1,
    score2: input.score2,
    winnerId: tie ? input.winnerId : null,
  }
}

export const saveMatchResult = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: z.number().int().positive(),
      score1: score,
      score2: score,
      winnerId: playerRef,
    }),
  )
  .handler(async ({ data }) => {
    requireAdmin()
    const [m] = await db.select().from(matches).where(eq(matches.id, data.id))
    if (!m) throw new Error('Maç bulunamadı.')
    const result = normalizeResult(data)
    if (m.stage === 'lig') result.winnerId = null
    await assertPlayersInCategory(m.categoryId, [result.winnerId])
    await db
      .update(matches)
      .set({ ...result, updatedAt: new Date() })
      .where(eq(matches.id, data.id))
    return { ok: true }
  })

const matchFields = z.object({
  matchNo: z.number().int().min(1).max(999),
  matchDate: dateStr,
  timeSlot,
  console: z.string().trim().min(1).max(20),
  groupName: groupName.nullable(),
  player1Id: playerRef,
  player2Id: playerRef,
  score1: score,
  score2: score,
  winnerId: playerRef,
  notes: z.string().trim().max(500).nullable(),
})

export const updateMatch = createServerFn({ method: 'POST' })
  .validator(matchFields.extend({ id: z.number().int().positive() }))
  .handler(async ({ data }) => {
    requireAdmin()
    const [m] = await db.select().from(matches).where(eq(matches.id, data.id))
    if (!m) throw new Error('Maç bulunamadı.')
    if (m.stage === 'lig') {
      if (!data.groupName) throw new Error('Lig maçı için grup seçin.')
      if (data.player1Id === null || data.player2Id === null) {
        throw new Error('Lig maçında iki oyuncu da seçilmeli.')
      }
    }
    if (data.player1Id !== null && data.player1Id === data.player2Id) {
      throw new Error('Bir oyuncu kendisiyle eşleşemez.')
    }
    await assertPlayersInCategory(m.categoryId, [
      data.player1Id,
      data.player2Id,
      data.winnerId,
    ])
    const result = normalizeResult(data)
    if (m.stage === 'lig') result.winnerId = null
    await db
      .update(matches)
      .set({
        matchNo: data.matchNo,
        matchDate: data.matchDate,
        timeSlot: data.timeSlot,
        console: data.console,
        groupName: m.stage === 'lig' ? data.groupName : null,
        player1Id: data.player1Id,
        player2Id: data.player2Id,
        notes: data.notes || null,
        ...result,
        updatedAt: new Date(),
      })
      .where(eq(matches.id, data.id))
    return { ok: true }
  })

export const createMatch = createServerFn({ method: 'POST' })
  .validator(matchFields.extend({ categoryId }))
  .handler(async ({ data }) => {
    requireAdmin()
    if (!data.groupName) throw new Error('Lig maçı için grup seçin.')
    if (data.player1Id === null || data.player2Id === null) {
      throw new Error('İki oyuncu da seçilmeli.')
    }
    if (data.player1Id === data.player2Id) {
      throw new Error('Bir oyuncu kendisiyle eşleşemez.')
    }
    await assertPlayersInCategory(data.categoryId, [data.player1Id, data.player2Id])
    const result = normalizeResult(data)
    const prefix = data.categoryId === 'calisanlar' ? 'CAL' : 'OGR'
    const code = `${prefix}-EK-${Date.now().toString(36).toUpperCase()}`
    await db.insert(matches).values({
      code,
      categoryId: data.categoryId,
      matchNo: data.matchNo,
      stage: 'lig',
      groupName: data.groupName,
      matchDate: data.matchDate,
      timeSlot: data.timeSlot,
      console: data.console,
      player1Id: data.player1Id,
      player2Id: data.player2Id,
      score1: result.score1,
      score2: result.score2,
      notes: data.notes || null,
    })
    return { ok: true, code }
  })

export const deleteMatch = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.number().int().positive() }))
  .handler(async ({ data }) => {
    requireAdmin()
    const [m] = await db.select().from(matches).where(eq(matches.id, data.id))
    if (!m) throw new Error('Maç bulunamadı.')
    if (m.bracketKey) {
      throw new Error('Eleme ağacındaki maçlar silinemez; tarih ve oyuncularını düzenleyebilirsiniz.')
    }
    await db.delete(matches).where(eq(matches.id, data.id))
    return { ok: true }
  })

/* ------------------------------------------------------------------ */
/* Oyuncular                                                           */
/* ------------------------------------------------------------------ */

const playerFields = z.object({
  name: z.string().trim().min(2, 'İsim en az 2 karakter olmalı').max(80),
  department: z.string().trim().max(80).nullable(),
  groupName,
  seedOrder: z.number().int().min(1).max(50),
})

export const updatePlayer = createServerFn({ method: 'POST' })
  .validator(playerFields.extend({ id: z.number().int().positive() }))
  .handler(async ({ data }) => {
    requireAdmin()
    const [p] = await db.select().from(players).where(eq(players.id, data.id))
    if (!p) throw new Error('Oyuncu bulunamadı.')
    const [dup] = await db
      .select({ id: players.id })
      .from(players)
      .where(and(eq(players.categoryId, p.categoryId), eq(players.name, data.name)))
    if (dup && dup.id !== p.id) throw new Error('Bu isimde bir oyuncu zaten var.')
    await db
      .update(players)
      .set({
        name: data.name,
        department: data.department || null,
        groupName: data.groupName,
        seedOrder: data.seedOrder,
        updatedAt: new Date(),
      })
      .where(eq(players.id, data.id))
    return { ok: true }
  })

export const createPlayer = createServerFn({ method: 'POST' })
  .validator(playerFields.extend({ categoryId }))
  .handler(async ({ data }) => {
    requireAdmin()
    const [dup] = await db
      .select({ id: players.id })
      .from(players)
      .where(and(eq(players.categoryId, data.categoryId), eq(players.name, data.name)))
    if (dup) throw new Error('Bu isimde bir oyuncu zaten var.')
    await db.insert(players).values({
      categoryId: data.categoryId,
      name: data.name,
      department: data.department || null,
      groupName: data.groupName,
      seedOrder: data.seedOrder,
    })
    return { ok: true }
  })

export const deletePlayer = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.number().int().positive() }))
  .handler(async ({ data }) => {
    requireAdmin()
    const used = await db
      .select({ id: matches.id })
      .from(matches)
      .where(
        or(
          eq(matches.player1Id, data.id),
          eq(matches.player2Id, data.id),
          eq(matches.winnerId, data.id),
        ),
      )
      .limit(1)
    if (used.length > 0) {
      throw new Error('Bu oyuncunun fikstürde maçı var. Önce maçlarını düzenleyin veya silin.')
    }
    await db.delete(players).where(eq(players.id, data.id))
    return { ok: true }
  })

/* ------------------------------------------------------------------ */
/* Kategori bilgileri                                                  */
/* ------------------------------------------------------------------ */

export const updateCategory = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: categoryId,
      title: z.string().trim().min(2).max(200),
      info: z.string().trim().max(500).nullable(),
      openingMeeting: z.string().trim().max(100).nullable(),
    }),
  )
  .handler(async ({ data }) => {
    requireAdmin()
    await db
      .update(categories)
      .set({
        title: data.title,
        info: data.info || null,
        openingMeeting: data.openingMeeting || null,
      })
      .where(eq(categories.id, data.id))
    return { ok: true }
  })
