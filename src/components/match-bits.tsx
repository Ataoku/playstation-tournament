import { Crown } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  STAGE_LABELS,
  type ResolvedMatch,
  type ResolvedSlot,
  type Stage,
} from '@/lib/tournament'

export function ConsoleBadge({ value, className }: { value: string; className?: string }) {
  const tone =
    value === 'E1'
      ? 'border-console-e1/40 bg-console-e1/10 text-console-e1'
      : value === 'E4'
        ? 'border-console-e4/40 bg-console-e4/10 text-console-e4'
        : 'border-border bg-muted text-muted-foreground'
  return (
    <span
      className={cn(
        'inline-flex h-6 min-w-9 items-center justify-center rounded-md border px-1.5 font-display text-sm font-bold tracking-wide',
        tone,
        className,
      )}
      title={`Konsol ${value}`}
    >
      {value}
    </span>
  )
}

export function StageBadge({ stage, group }: { stage: string; group?: string | null }) {
  const label = STAGE_LABELS[stage as Stage] ?? stage
  const ko = stage !== 'lig'
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold',
        ko
          ? stage === 'final'
            ? 'bg-gold/15 text-gold'
            : 'bg-primary/15 text-primary'
          : 'bg-secondary text-secondary-foreground',
      )}
    >
      {label}
      {group ? <span className="opacity-80">· Grup {group}</span> : null}
    </span>
  )
}

export function SlotName({
  slot,
  showDepartment,
  align = 'left',
  isWinner,
}: {
  slot: ResolvedSlot
  showDepartment: boolean
  align?: 'left' | 'right'
  isWinner?: boolean
}) {
  const right = align === 'right'
  if (!slot.player) {
    return (
      <div className={cn('min-w-0', right && 'text-right')}>
        <p className="truncate text-sm font-medium italic text-muted-foreground">
          {slot.label ?? 'Belirlenecek'}
        </p>
        {slot.provisional ? (
          <p className="truncate text-xs text-muted-foreground/80">
            Şu an: {slot.provisional.name}
          </p>
        ) : null}
      </div>
    )
  }
  return (
    <div className={cn('min-w-0', right && 'text-right')}>
      <p
        className={cn(
          'flex items-center gap-1.5 truncate font-semibold',
          right && 'justify-end',
          isWinner && 'text-win',
        )}
      >
        {isWinner && !right ? <Crown className="size-3.5 shrink-0" aria-label="Kazanan" /> : null}
        <span className="truncate">{slot.player.name}</span>
        {isWinner && right ? <Crown className="size-3.5 shrink-0" aria-label="Kazanan" /> : null}
      </p>
      <p className="truncate text-xs text-muted-foreground">
        {showDepartment ? slot.player.department || '—' : null}
        {slot.label ? (
          <span className="opacity-80">
            {showDepartment ? ' · ' : ''}
            {slot.label}
          </span>
        ) : null}
      </p>
    </div>
  )
}

export function ScoreBox({ match }: { match: ResolvedMatch }) {
  if (!match.played) {
    return (
      <span className="inline-flex h-9 min-w-16 items-center justify-center rounded-md border border-dashed border-border px-2 font-display text-lg text-muted-foreground">
        – : –
      </span>
    )
  }
  return (
    <span className="inline-flex h-9 min-w-16 items-center justify-center gap-1.5 rounded-md bg-foreground px-2 font-display text-xl font-bold text-background tabular">
      <span>{match.score1}</span>
      <span className="opacity-50">:</span>
      <span>{match.score2}</span>
    </span>
  )
}

export function winnerText(match: ResolvedMatch) {
  if (!match.played) return '—'
  if (match.isDraw) return 'Berabere'
  if (match.needsWinner) return 'Penaltı kazananı seçilmeli'
  return match.winner?.name ?? '—'
}
