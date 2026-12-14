/**
 * Turnuva iş kuralları — sunucu ve tarayıcıda ortak kullanılan saf fonksiyonlar.
 * Puan tablosu, eleme eşleşmelerinin çözümlenmesi ve kazanan hesaplaması burada.
 */

export type CategoryId = 'calisanlar' | 'ogrenciler'
export const CATEGORY_IDS: CategoryId[] = ['calisanlar', 'ogrenciler']
export const GROUPS = ['A', 'B', 'C', 'D'] as const

export type Stage = 'lig' | 'ceyrek' | 'yari' | 'ucunculuk' | 'final'

export const STAGE_LABELS: Record<Stage, string> = {
  lig: 'Lig Turu',
  ceyrek: 'Çeyrek Final',
  yari: 'Yarı Final',
  ucunculuk: '3.lük Maçı',
  final: 'Final',
}

export const STAGE_ORDER: Stage[] = ['lig', 'ceyrek', 'yari', 'ucunculuk', 'final']

export const BRACKET_LABELS: Record<string, string> = {
  CF1: 'ÇF 1',
  CF2: 'ÇF 2',
  CF3: 'ÇF 3',
  CF4: 'ÇF 4',
  YF1: 'YF 1',
  YF2: 'YF 2',
  UCUNCU: '3.lük',
  FINAL: 'Final',
}

export const CONSOLES = ['E1', 'E4'] as const

export interface CategoryDTO {
  id: string
  name: string
  title: string
  info: string | null
  openingMeeting: string | null
  hasDepartments: boolean
  sortOrder: number
}

export interface PlayerDTO {
  id: number
  categoryId: string
  name: string
  department: string | null
  groupName: string
  seedOrder: number
  rosterNo: number | null
}

export interface MatchDTO {
  id: number
  code: string
  categoryId: string
  matchNo: number
  stage: string
  groupName: string | null
  bracketKey: string | null
  matchDate: string
  timeSlot: string
  console: string
  player1Id: number | null
  player2Id: number | null
  player1Source: string | null
  player2Source: string | null
  score1: number | null
  score2: number | null
  winnerId: number | null
  notes: string | null
  excelRow: number | null
}

export interface CategoryData {
  category: CategoryDTO
  players: PlayerDTO[]
  matches: MatchDTO[]
}

export interface StandingRow {
  player: PlayerDTO
  rank: number
  played: number
  won: number
  drawn: number
  lost: number
  goalsFor: number
  goalsAgainst: number
  goalDiff: number
  points: number
}

export interface GroupTable {
  group: string
  rows: StandingRow[]
  totalMatches: number
  playedMatches: number
  complete: boolean
}

export interface ResolvedSlot {
  player: PlayerDTO | null
  /** Oyuncu kesinleşti mi (elle atandı veya kaynak tamamlandı). */
  confirmed: boolean
  /** Henüz kesinleşmemişse, mevcut duruma göre olası oyuncu. */
  provisional: PlayerDTO | null
  /** Kaynak etiketi, ör. "A Grubu Birincisi". */
  label: string | null
  manual: boolean
}

export interface ResolvedMatch extends MatchDTO {
  slot1: ResolvedSlot
  slot2: ResolvedSlot
  played: boolean
  isDraw: boolean
  winner: PlayerDTO | null
  loser: PlayerDTO | null
  /** Eleme maçında skor eşit ama kazanan seçilmemiş. */
  needsWinner: boolean
}

export function isKnockout(stage: string) {
  return stage !== 'lig'
}

export function hasScore(m: Pick<MatchDTO, 'score1' | 'score2'>) {
  return m.score1 !== null && m.score2 !== null
}

/** Maçları tarih, saat ve konsola göre sıralar. */
export function sortMatches<T extends MatchDTO>(list: T[]): T[] {
  return [...list].sort(
    (a, b) =>
      a.matchDate.localeCompare(b.matchDate) ||
      a.timeSlot.localeCompare(b.timeSlot) ||
      a.console.localeCompare(b.console) ||
      a.id - b.id,
  )
}

/**
 * Grup puan tabloları. Galibiyet 3, beraberlik 1 puan.
 * Sıralama: Puan → Averaj → Atılan gol → Excel'deki lig sırası.
 */
export function computeStandings(
  players: PlayerDTO[],
  matches: MatchDTO[],
): GroupTable[] {
  const groups = [...new Set([...GROUPS, ...players.map((p) => p.groupName)])]
  return groups
    .map((group) => {
      const groupPlayers = players.filter((p) => p.groupName === group)
      const groupMatches = matches.filter(
        (m) => m.stage === 'lig' && m.groupName === group,
      )
      const stats = new Map<number, StandingRow>()
      for (const p of groupPlayers) {
        stats.set(p.id, {
          player: p,
          rank: 0,
          played: 0,
          won: 0,
          drawn: 0,
          lost: 0,
          goalsFor: 0,
          goalsAgainst: 0,
          goalDiff: 0,
          points: 0,
        })
      }
      let playedMatches = 0
      for (const m of groupMatches) {
        if (!hasScore(m)) continue
        playedMatches++
        const s1 = m.score1 as number
        const s2 = m.score2 as number
        const a = m.player1Id !== null ? stats.get(m.player1Id) : undefined
        const b = m.player2Id !== null ? stats.get(m.player2Id) : undefined
        if (a) {
          a.played++
          a.goalsFor += s1
          a.goalsAgainst += s2
        }
        if (b) {
          b.played++
          b.goalsFor += s2
          b.goalsAgainst += s1
        }
        if (s1 > s2) {
          if (a) {
            a.won++
            a.points += 3
          }
          if (b) b.lost++
        } else if (s2 > s1) {
          if (b) {
            b.won++
            b.points += 3
          }
          if (a) a.lost++
        } else {
          if (a) {
            a.drawn++
            a.points += 1
          }
          if (b) {
            b.drawn++
            b.points += 1
          }
        }
      }
      const rows = [...stats.values()]
      for (const r of rows) r.goalDiff = r.goalsFor - r.goalsAgainst
      rows.sort(
        (x, y) =>
          y.points - x.points ||
          y.goalDiff - x.goalDiff ||
          y.goalsFor - x.goalsFor ||
          x.player.seedOrder - y.player.seedOrder ||
          x.player.name.localeCompare(y.player.name, 'tr'),
      )
      rows.forEach((r, i) => (r.rank = i + 1))
      return {
        group,
        rows,
        totalMatches: groupMatches.length,
        playedMatches,
        complete:
          groupMatches.length > 0 && playedMatches === groupMatches.length,
      }
    })
    .filter((g) => g.rows.length > 0 || g.totalMatches > 0)
}

const RANK_WORDS: Record<number, string> = {
  1: 'Birincisi',
  2: 'İkincisi',
  3: 'Üçüncüsü',
  4: 'Dördüncüsü',
}

export function sourceLabel(
  source: string | null,
  matches: MatchDTO[],
): string | null {
  if (!source) return null
  const [kind, a, b] = source.split(':')
  if (kind === 'group') {
    return `${a} Grubu ${RANK_WORDS[Number(b)] ?? `${b}.`}`
  }
  const ref = matches.find((m) => m.bracketKey === a)
  const name = BRACKET_LABELS[a] ?? a
  const no = ref ? ` (Maç ${ref.matchNo})` : ''
  if (kind === 'winner') return `${name} Galibi${no}`
  if (kind === 'loser') return `${name} Mağlubu${no}`
  return source
}

/** Tüm maçların oyuncularını, kazananlarını ve eleme kaynaklarını çözümler. */
export function resolveMatches(data: CategoryData): ResolvedMatch[] {
  const { players, matches } = data
  const byId = new Map(players.map((p) => [p.id, p]))
  const tables = computeStandings(players, matches)
  const tableByGroup = new Map(tables.map((t) => [t.group, t]))
  const byBracket = new Map(
    matches.filter((m) => m.bracketKey).map((m) => [m.bracketKey as string, m]),
  )
  const cache = new Map<number, ResolvedMatch>()

  const resolveSource = (
    source: string | null,
    depth: number,
  ): Omit<ResolvedSlot, 'label' | 'manual'> => {
    const empty = { player: null, confirmed: false, provisional: null }
    if (!source || depth > 8) return empty
    const [kind, a, b] = source.split(':')
    if (kind === 'group') {
      const table = tableByGroup.get(a)
      const row = table?.rows[Number(b) - 1]
      if (!table || !row) return empty
      if (table.complete) return { player: row.player, confirmed: true, provisional: null }
      return {
        player: null,
        confirmed: false,
        provisional: table.playedMatches > 0 ? row.player : null,
      }
    }
    const ref = byBracket.get(a)
    if (!ref) return empty
    const r = resolve(ref, depth + 1)
    const target = kind === 'winner' ? r.winner : r.loser
    if (target) return { player: target, confirmed: true, provisional: null }
    return empty
  }

  const slot = (
    playerId: number | null,
    source: string | null,
    depth: number,
  ): ResolvedSlot => {
    const label = sourceLabel(source, matches)
    if (playerId !== null) {
      const p = byId.get(playerId) ?? null
      return { player: p, confirmed: !!p, provisional: null, label, manual: !!source }
    }
    return { ...resolveSource(source, depth), label, manual: false }
  }

  const resolve = (m: MatchDTO, depth = 0): ResolvedMatch => {
    const cached = cache.get(m.id)
    if (cached) return cached
    const slot1 = slot(m.player1Id, m.player1Source, depth)
    const slot2 = slot(m.player2Id, m.player2Source, depth)
    const played = hasScore(m)
    let winner: PlayerDTO | null = null
    let loser: PlayerDTO | null = null
    let isDraw = false
    let needsWinner = false
    const p1 = slot1.player
    const p2 = slot2.player
    if (played) {
      const s1 = m.score1 as number
      const s2 = m.score2 as number
      if (s1 > s2) {
        winner = p1
        loser = p2
      } else if (s2 > s1) {
        winner = p2
        loser = p1
      } else if (isKnockout(m.stage)) {
        if (p1 && m.winnerId === p1.id) {
          winner = p1
          loser = p2
        } else if (p2 && m.winnerId === p2.id) {
          winner = p2
          loser = p1
        } else {
          needsWinner = true
        }
      } else {
        isDraw = true
      }
    }
    const result: ResolvedMatch = {
      ...m,
      slot1,
      slot2,
      played,
      isDraw,
      winner,
      loser,
      needsWinner,
    }
    if (depth === 0) cache.set(m.id, result)
    return result
  }

  return sortMatches(matches).map((m) => resolve(m))
}

/** Avrupa/İstanbul saatine göre bugünün tarihi (YYYY-MM-DD). */
export function todayInIstanbul(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

const dayFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
const weekdayFormatter = new Intl.DateTimeFormat('tr-TR', {
  weekday: 'long',
  timeZone: 'UTC',
})
const shortFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})

function toUtcDate(iso: string) {
  const [y, mo, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, mo - 1, d))
}

export function formatDate(iso: string) {
  return dayFormatter.format(toUtcDate(iso))
}
export function formatWeekday(iso: string) {
  return weekdayFormatter.format(toUtcDate(iso))
}
export function formatShortDate(iso: string) {
  return shortFormatter.format(toUtcDate(iso))
}

export function playerDisplay(slot: ResolvedSlot) {
  if (slot.player) return slot.player.name
  return slot.label ?? 'Belirlenecek'
}
