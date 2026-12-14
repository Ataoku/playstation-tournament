import { useState } from 'react'
import { Crown, Medal, Pencil, Trophy } from 'lucide-react'
import { ConsoleBadge } from '@/components/match-bits'
import { MatchEditDialog } from '@/components/match-edit-dialog'
import { cn } from '@/lib/utils'
import {
  BRACKET_LABELS,
  formatShortDate,
  type CategoryData,
  type ResolvedMatch,
  type ResolvedSlot,
} from '@/lib/tournament'

const COLUMNS: { title: string; keys: string[] }[] = [
  { title: 'Çeyrek Final', keys: ['CF1', 'CF2', 'CF3', 'CF4'] },
  { title: 'Yarı Final', keys: ['YF1', 'YF2'] },
  { title: 'Final', keys: ['FINAL'] },
]

export function Bracket({
  data,
  matches,
  isAdmin,
}: {
  data: CategoryData
  matches: ResolvedMatch[]
  isAdmin: boolean
}) {
  const [editing, setEditing] = useState<ResolvedMatch | null>(null)
  const byKey = new Map(matches.filter((m) => m.bracketKey).map((m) => [m.bracketKey as string, m]))
  const final = byKey.get('FINAL')
  const third = byKey.get('UCUNCU')

  return (
    <div className="space-y-6">
      {final?.winner ? (
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-gold/50 bg-gold/10 p-4">
          <Trophy className="size-8 text-gold" aria-hidden />
          <div>
            <p className="text-xs font-semibold tracking-widest text-gold uppercase">Şampiyon</p>
            <p className="font-display text-2xl font-bold">{final.winner.name}</p>
          </div>
          {final.loser ? (
            <p className="text-sm text-muted-foreground">İkinci: {final.loser.name}</p>
          ) : null}
          {third?.winner ? (
            <p className="text-sm text-muted-foreground">Üçüncü: {third.winner.name}</p>
          ) : null}
        </div>
      ) : null}

      <div className="pitch-lines overflow-x-auto rounded-xl border border-border bg-card/40 p-4">
        <div className="grid min-w-[52rem] grid-cols-3 gap-6">
          {COLUMNS.map((col) => (
            <div key={col.title} className="flex flex-col">
              <h3 className="mb-3 text-center font-display text-sm font-semibold tracking-widest text-muted-foreground uppercase">
                {col.title}
              </h3>
              <div className="flex flex-1 flex-col justify-around gap-4">
                {col.keys.map((k) => {
                  const m = byKey.get(k)
                  return m ? (
                    <BracketCard key={k} match={m} isAdmin={isAdmin} onEdit={() => setEditing(m)} highlight={k === 'FINAL'} />
                  ) : null
                })}
                {col.title === 'Final' && third ? (
                  <div className="mt-2">
                    <p className="mb-2 flex items-center justify-center gap-1.5 text-center font-display text-sm font-semibold tracking-widest text-muted-foreground uppercase">
                      <Medal className="size-4" aria-hidden />
                      Üçüncülük
                    </p>
                    <BracketCard match={third} isAdmin={isAdmin} onEdit={() => setEditing(third)} />
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Çeyrek final eşleşmeleri ilgili grubun tüm maçları oynandığında kesinleşir; o zamana kadar
        “Şu an” satırı mevcut sıralamayı gösterir. Yarı final, üçüncülük ve final eşleşmeleri önceki
        maçların sonucuna göre otomatik dolar.
      </p>

      {isAdmin ? (
        <MatchEditDialog data={data} match={editing} open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} />
      ) : null}
    </div>
  )
}

function BracketCard({
  match: m,
  isAdmin,
  onEdit,
  highlight,
}: {
  match: ResolvedMatch
  isAdmin: boolean
  onEdit: () => void
  highlight?: boolean
}) {
  return (
    <article
      className={cn(
        'rounded-lg border bg-card shadow-sm',
        highlight ? 'border-gold/60 shadow-[0_0_30px_-12px_var(--gold)]' : 'border-border',
      )}
      aria-label={`${BRACKET_LABELS[m.bracketKey ?? ''] ?? ''} — Maç ${m.matchNo}`}
    >
      <header className="flex items-center justify-between gap-2 border-b border-border/70 px-3 py-1.5 text-xs text-muted-foreground">
        <span className="font-semibold text-foreground">
          {BRACKET_LABELS[m.bracketKey ?? ''] ?? m.bracketKey} · Maç {m.matchNo}
        </span>
        <span className="flex items-center gap-1.5">
          {formatShortDate(m.matchDate)} · {m.timeSlot.split(' - ')[0]}
          <ConsoleBadge value={m.console} className="h-5 min-w-7 text-xs" />
        </span>
      </header>
      <div className="divide-y divide-border/60">
        <Line slot={m.slot1} score={m.score1} win={!!m.winner && m.winner.id === m.slot1.player?.id} />
        <Line slot={m.slot2} score={m.score2} win={!!m.winner && m.winner.id === m.slot2.player?.id} />
      </div>
      {m.needsWinner || isAdmin ? (
        <footer className="flex items-center justify-between gap-2 border-t border-border/70 px-3 py-1.5">
          <span className="text-xs text-gold">{m.needsWinner ? 'Penaltı kazananı seçilmeli' : ''}</span>
          {isAdmin ? (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium text-primary hover:bg-accent"
            >
              <Pencil className="size-3" aria-hidden />
              Düzenle
            </button>
          ) : null}
        </footer>
      ) : null}
    </article>
  )
}

function Line({ slot, score, win }: { slot: ResolvedSlot; score: number | null; win: boolean }) {
  return (
    <div className={cn('flex items-center gap-2 px-3 py-2', win && 'bg-win/10')}>
      <div className="min-w-0 flex-1">
        {slot.player ? (
          <p className={cn('flex items-center gap-1.5 truncate text-sm font-semibold', win && 'text-win')}>
            {win ? <Crown className="size-3.5 shrink-0" aria-label="Kazanan" /> : null}
            <span className="truncate">{slot.player.name}</span>
          </p>
        ) : (
          <p className="truncate text-sm italic text-muted-foreground">{slot.label ?? 'Belirlenecek'}</p>
        )}
        {slot.player && slot.label ? (
          <p className="truncate text-[11px] text-muted-foreground">{slot.label}</p>
        ) : null}
        {!slot.player && slot.provisional ? (
          <p className="truncate text-[11px] text-muted-foreground/80">Şu an: {slot.provisional.name}</p>
        ) : null}
      </div>
      <span className={cn('w-6 text-right font-display text-lg font-bold tabular', win ? 'text-win' : 'text-foreground')}>
        {score ?? ''}
      </span>
    </div>
  )
}
