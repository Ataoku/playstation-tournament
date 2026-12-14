import { useMemo, useState } from 'react'
import { CalendarDays, Pencil, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { MatchEditDialog } from '@/components/match-edit-dialog'
import { ConsoleBadge, ScoreBox, SlotName, StageBadge, winnerText } from '@/components/match-bits'
import { cn } from '@/lib/utils'
import {
  GROUPS,
  STAGE_LABELS,
  STAGE_ORDER,
  formatDate,
  formatWeekday,
  todayInIstanbul,
  type CategoryData,
  type ResolvedMatch,
} from '@/lib/tournament'

type Props = {
  data: CategoryData
  matches: ResolvedMatch[]
  isAdmin: boolean
  /** "fikstur": tüm maçlar tarih sırasıyla; "sonuclar": oynanan maçlar, en yeni önce. */
  mode: 'fikstur' | 'sonuclar'
}

export function FixtureList({ data, matches, isAdmin, mode }: Props) {
  const [query, setQuery] = useState('')
  const [stage, setStage] = useState('')
  const [group, setGroup] = useState('')
  const [status, setStatus] = useState(mode === 'sonuclar' ? 'oynandi' : '')
  const [editing, setEditing] = useState<ResolvedMatch | null>(null)
  const [creating, setCreating] = useState(false)
  const showDept = data.category.hasDepartments
  const today = todayInIstanbul()

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr')
    let list = matches.filter((m) => {
      if (stage && m.stage !== stage) return false
      if (group && m.groupName !== group) return false
      if (status === 'oynandi' && !m.played) return false
      if (status === 'bekliyor' && m.played) return false
      if (q) {
        const hay = [
          m.slot1.player?.name,
          m.slot2.player?.name,
          m.slot1.player?.department,
          m.slot2.player?.department,
          m.slot1.label,
          m.slot2.label,
          String(m.matchNo),
          m.code,
        ]
          .filter(Boolean)
          .join(' ')
          .toLocaleLowerCase('tr')
        if (!hay.includes(q)) return false
      }
      return true
    })
    if (mode === 'sonuclar') list = [...list].reverse()
    return list
  }, [matches, query, stage, group, status, mode])

  const byDate = useMemo(() => {
    const map = new Map<string, ResolvedMatch[]>()
    for (const m of filtered) {
      const arr = map.get(m.matchDate) ?? []
      arr.push(m)
      map.set(m.matchDate, arr)
    }
    return [...map.entries()]
  }, [filtered])

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card/60 p-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative min-w-0 flex-1 sm:min-w-56">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={showDept ? 'Oyuncu, bölüm veya maç no ara' : 'Oyuncu veya maç no ara'}
            className="pl-9"
            aria-label="Ara"
          />
        </div>
        <div className="grid grid-cols-3 gap-2 sm:flex">
          <NativeSelect value={stage} onChange={(e) => setStage(e.target.value)} aria-label="Aşama" className="sm:w-40">
            <option value="">Tüm aşamalar</option>
            {STAGE_ORDER.map((s) => (
              <option key={s} value={s}>
                {STAGE_LABELS[s]}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Grup" className="sm:w-32">
            <option value="">Tüm gruplar</option>
            {GROUPS.map((g) => (
              <option key={g} value={g}>
                Grup {g}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Durum" className="sm:w-36">
            <option value="">Tüm maçlar</option>
            <option value="oynandi">Oynananlar</option>
            <option value="bekliyor">Oynanacaklar</option>
          </NativeSelect>
        </div>
        {isAdmin && mode === 'fikstur' ? (
          <Button size="sm" variant="secondary" onClick={() => setCreating(true)} className="sm:ml-auto">
            <Plus aria-hidden />
            Maç ekle
          </Button>
        ) : null}
      </div>

      <p className="text-sm text-muted-foreground" aria-live="polite">
        {filtered.length} maç gösteriliyor
      </p>

      {byDate.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground">
          {mode === 'sonuclar' && !query && !stage && !group
            ? 'Henüz sonuç girilmedi. Maç skorları girildikçe burada listelenecek.'
            : 'Bu filtrelere uyan maç yok.'}
        </div>
      ) : (
        <div className="space-y-6">
          {byDate.map(([date, list]) => {
            const isToday = date === today
            return (
              <section key={date} aria-labelledby={`d-${date}`}>
                <div className="mb-2 flex items-center gap-2">
                  <CalendarDays className="size-4 text-muted-foreground" aria-hidden />
                  <h3 id={`d-${date}`} className="font-display text-lg font-semibold">
                    {formatDate(date)}
                    <span className="ml-2 text-sm font-normal text-muted-foreground capitalize">
                      {formatWeekday(date)}
                    </span>
                  </h3>
                  {isToday ? (
                    <span className="rounded-full bg-win px-2 py-0.5 text-xs font-bold text-win-foreground">
                      BUGÜN
                    </span>
                  ) : null}
                </div>
                <ul className={cn('divide-y divide-border overflow-hidden rounded-xl border bg-card', isToday ? 'border-win/50' : 'border-border')}>
                  {list.map((m) => (
                    <li key={m.id}>
                      <MatchRow match={m} showDept={showDept} isAdmin={isAdmin} onEdit={() => setEditing(m)} />
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      )}

      {isAdmin ? (
        <>
          <MatchEditDialog
            data={data}
            match={editing}
            open={editing !== null}
            onOpenChange={(o) => !o && setEditing(null)}
          />
          <MatchEditDialog data={data} match={null} open={creating} onOpenChange={setCreating} />
        </>
      ) : null}
    </div>
  )
}

function MatchRow({
  match: m,
  showDept,
  isAdmin,
  onEdit,
}: {
  match: ResolvedMatch
  showDept: boolean
  isAdmin: boolean
  onEdit: () => void
}) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-x-3 gap-y-2 px-3 py-3 sm:px-4 lg:grid-cols-[7.5rem_9rem_minmax(0,1fr)_auto_minmax(0,1fr)_9rem_2.25rem]">
      {/* Maç bilgisi */}
      <div className="col-span-3 flex items-center gap-2 lg:col-span-1 lg:block">
        <p className="font-display text-base font-bold">Maç {m.matchNo}</p>
        <p className="text-[11px] text-muted-foreground" title="Benzersiz kayıt kimliği">
          {m.code}
        </p>
        <div className="ml-auto flex items-center gap-2 lg:hidden">
          <span className="text-sm tabular text-muted-foreground">{m.timeSlot}</span>
          <ConsoleBadge value={m.console} />
          <StageBadge stage={m.stage} group={m.groupName} />
        </div>
      </div>
      <div className="hidden lg:block">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium tabular">{m.timeSlot}</span>
        </div>
        <div className="mt-1 flex items-center gap-1.5">
          <ConsoleBadge value={m.console} />
          <StageBadge stage={m.stage} group={m.groupName} />
        </div>
      </div>

      <SlotName slot={m.slot1} showDepartment={showDept} align="right" isWinner={!!m.winner && m.winner.id === m.slot1.player?.id} />
      <ScoreBox match={m} />
      <SlotName slot={m.slot2} showDepartment={showDept} isWinner={!!m.winner && m.winner.id === m.slot2.player?.id} />

      <div className="col-span-3 flex items-center justify-between gap-2 lg:col-span-1 lg:block">
        <p className="text-xs text-muted-foreground lg:hidden">Kazanan</p>
        <p className={cn('text-sm font-medium lg:truncate', m.needsWinner && 'text-gold', m.winner && 'text-win')}>
          <span className="hidden text-xs font-normal text-muted-foreground lg:block">Kazanan</span>
          {winnerText(m)}
        </p>
        {m.notes ? <p className="text-xs text-muted-foreground lg:mt-0.5 lg:truncate">{m.notes}</p> : null}
        {isAdmin ? (
          <Button size="sm" variant="outline" onClick={onEdit} className="lg:hidden">
            <Pencil aria-hidden />
            Düzenle
          </Button>
        ) : null}
      </div>
      <div className="hidden lg:block">
        {isAdmin ? (
          <Button size="icon-sm" variant="ghost" onClick={onEdit} aria-label={`Maç ${m.matchNo} düzenle`}>
            <Pencil aria-hidden />
          </Button>
        ) : null}
      </div>
    </div>
  )
}
