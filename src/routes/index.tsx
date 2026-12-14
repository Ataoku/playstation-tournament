import { useMemo } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { ArrowRight, Briefcase, CalendarDays, ClipboardCheck, GraduationCap } from 'lucide-react'
import { ConsoleBadge, ScoreBox, SlotName, StageBadge } from '@/components/match-bits'
import { Progress } from '@/components/ui/progress'
import { getAllData } from '@/lib/api.functions'
import {
  computeStandings,
  formatDate,
  formatWeekday,
  resolveMatches,
  todayInIstanbul,
  type CategoryData,
  type CategoryId,
  type ResolvedMatch,
} from '@/lib/tournament'

export const Route = createFileRoute('/')({
  loader: () => getAllData(),
  component: Home,
})

function Home() {
  const all = Route.useLoaderData()
  const today = todayInIstanbul()

  const upcoming = useMemo(() => {
    const items: { cat: CategoryData; match: ResolvedMatch }[] = []
    for (const cat of all) {
      for (const m of resolveMatches(cat)) {
        if (!m.played && m.matchDate >= today) items.push({ cat, match: m })
      }
    }
    items.sort(
      (a, b) =>
        a.match.matchDate.localeCompare(b.match.matchDate) ||
        a.match.timeSlot.localeCompare(b.match.timeSlot),
    )
    const firstDay = items[0]?.match.matchDate
    return { day: firstDay, list: items.filter((i) => i.match.matchDate === firstDay) }
  }, [all, today])

  const recent = useMemo(() => {
    const items: { cat: CategoryData; match: ResolvedMatch }[] = []
    for (const cat of all) for (const m of resolveMatches(cat)) if (m.played) items.push({ cat, match: m })
    return items
      .sort((a, b) => b.match.matchDate.localeCompare(a.match.matchDate) || b.match.timeSlot.localeCompare(a.match.timeSlot))
      .slice(0, 4)
  }, [all])

  const opening = all[0]?.category.openingMeeting

  return (
    <main>
      <section className="relative overflow-hidden border-b border-border/60">
        <div className="pitch-lines absolute inset-0" aria-hidden />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-background to-transparent" aria-hidden />
        <div className="relative mx-auto max-w-content px-4 pt-14 pb-12 sm:px-6 sm:pt-20">
          <p className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-semibold tracking-widest text-primary uppercase">
            Serdar Plastik · 2026–2027
          </p>
          <h1 className="mt-5 max-w-4xl font-display text-5xl leading-[0.95] font-extrabold uppercase sm:text-7xl">
            PlayStation <span className="text-primary">FIFA 2027</span> Turnuvası
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
            İki kategori, sekiz grup, 100 maç. Fikstürü takip edin, puan durumunu görün ve
            eleme ağacında şampiyona giden yolu izleyin.
          </p>
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            {opening ? (
              <span>
                Açılış toplantısı: <strong className="text-foreground">{opening}</strong>
              </span>
            ) : null}
            <span>
              Maç saatleri: <strong className="text-foreground">12:00 – 13:00</strong>
            </span>
            <span>
              Konsollar: <strong className="text-foreground">E1 · E4</strong>
            </span>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-content space-y-12 px-4 py-10 sm:px-6">
        <section aria-labelledby="kategoriler">
          <h2 id="kategoriler" className="font-display text-2xl font-bold uppercase">
            Kategori seçin
          </h2>
          <div className="mt-4 grid gap-5 md:grid-cols-2">
            {all.map((cat) => (
              <CategoryCard key={cat.category.id} data={cat} today={today} />
            ))}
          </div>
        </section>

        <section aria-labelledby="yaklasan">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="yaklasan" className="font-display text-2xl font-bold uppercase">
              {upcoming.day === today ? 'Bugünün maçları' : 'Sıradaki maç günü'}
            </h2>
            {upcoming.day ? (
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <CalendarDays className="size-4" aria-hidden />
                {formatDate(upcoming.day)} · <span className="capitalize">{formatWeekday(upcoming.day)}</span>
              </p>
            ) : null}
          </div>
          {upcoming.list.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">
              Planlanmış başka maç yok.
            </p>
          ) : (
            <ul className="mt-4 grid gap-3 lg:grid-cols-2">
              {upcoming.list.map(({ cat, match }) => (
                <MiniMatch key={match.id} cat={cat} match={match} />
              ))}
            </ul>
          )}
        </section>

        {recent.length > 0 ? (
          <section aria-labelledby="son-sonuclar">
            <h2 id="son-sonuclar" className="font-display text-2xl font-bold uppercase">
              Son sonuçlar
            </h2>
            <ul className="mt-4 grid gap-3 lg:grid-cols-2">
              {recent.map(({ cat, match }) => (
                <MiniMatch key={match.id} cat={cat} match={match} />
              ))}
            </ul>
          </section>
        ) : null}

        <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-center">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-win/15 text-win">
            <ClipboardCheck className="size-5" aria-hidden />
          </span>
          <div className="flex-1">
            <h2 className="font-display text-xl font-bold">Excel aktarım raporu</h2>
            <p className="text-sm text-muted-foreground">
              Oyuncu sayıları, grup dağılımları, maç sayıları, tarih-saatler ve eşleşmeler Excel
              fikstürüyle tek tek karşılaştırıldı. Tespit edilen tutarsızlıklar raporda listelenir.
            </p>
          </div>
          <Link
            to="/rapor"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            Raporu aç <ArrowRight className="size-4" aria-hidden />
          </Link>
        </section>
      </div>
    </main>
  )
}

function CategoryCard({ data, today }: { data: CategoryData; today: string }) {
  const resolved = resolveMatches(data)
  const tables = computeStandings(data.players, data.matches)
  const played = resolved.filter((m) => m.played).length
  const total = resolved.length
  const groupCount = resolved.filter((m) => m.stage === 'lig').length
  const next = resolved.find((m) => !m.played && m.matchDate >= today)
  const isEmployees = data.category.id === 'calisanlar'
  const Icon = isEmployees ? Briefcase : GraduationCap
  const perGroup = tables[0]?.rows.length ?? 0

  return (
    <Link
      to="/$category"
      params={{ category: data.category.id as CategoryId }}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card p-6 transition-colors hover:border-primary/60 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none motion-reduce:transition-none"
    >
      <div
        className={`absolute -top-24 -right-24 size-64 rounded-full blur-3xl ${isEmployees ? 'bg-console-e1/20' : 'bg-console-e4/20'}`}
        aria-hidden
      />
      <div className="relative flex items-start justify-between gap-4">
        <div>
          <span className={`grid size-12 place-items-center rounded-xl ${isEmployees ? 'bg-console-e1/15 text-console-e1' : 'bg-console-e4/15 text-console-e4'}`}>
            <Icon className="size-6" aria-hidden />
          </span>
          <h3 className="mt-4 font-display text-4xl font-extrabold uppercase">{data.category.name}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {data.players.length} oyuncu · {tables.length} grup · grup başına {perGroup} oyuncu
          </p>
        </div>
        <ArrowRight className="size-6 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary motion-reduce:transition-none" aria-hidden />
      </div>
      <dl className="relative mt-6 grid grid-cols-3 gap-3 text-center">
        <div className="rounded-lg bg-background/60 px-2 py-2">
          <dd className="font-display text-2xl font-bold tabular">{groupCount}</dd>
          <dt className="text-xs text-muted-foreground">Grup maçı</dt>
        </div>
        <div className="rounded-lg bg-background/60 px-2 py-2">
          <dd className="font-display text-2xl font-bold tabular">{total - groupCount}</dd>
          <dt className="text-xs text-muted-foreground">Eleme maçı</dt>
        </div>
        <div className="rounded-lg bg-background/60 px-2 py-2">
          <dd className="font-display text-2xl font-bold tabular">{total}</dd>
          <dt className="text-xs text-muted-foreground">Toplam</dt>
        </div>
      </dl>
      <div className="relative mt-5 space-y-1.5">
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>İlerleme</span>
          <span className="tabular">
            {played}/{total} maç oynandı
          </span>
        </div>
        <Progress value={total ? (played / total) * 100 : 0} aria-label={`${data.category.name} ilerlemesi`} />
      </div>
      {next ? (
        <p className="relative mt-4 text-sm text-muted-foreground">
          Sıradaki: <span className="font-medium text-foreground">{formatDate(next.matchDate)}</span>, {next.timeSlot}
        </p>
      ) : null}
    </Link>
  )
}

function MiniMatch({ cat, match: m }: { cat: CategoryData; match: ResolvedMatch }) {
  const showDept = cat.category.hasDepartments
  return (
    <li className="rounded-xl border border-border bg-card px-4 py-3">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="font-semibold text-foreground">{cat.category.name}</span>
        <span>·</span>
        <span>Maç {m.matchNo}</span>
        <span className="tabular">{m.timeSlot}</span>
        <ConsoleBadge value={m.console} className="h-5 min-w-7 text-xs" />
        <span className="ml-auto">
          <StageBadge stage={m.stage} group={m.groupName} />
        </span>
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <SlotName slot={m.slot1} showDepartment={showDept} align="right" isWinner={!!m.winner && m.winner.id === m.slot1.player?.id} />
        <ScoreBox match={m} />
        <SlotName slot={m.slot2} showDepartment={showDept} isWinner={!!m.winner && m.winner.id === m.slot2.player?.id} />
      </div>
    </li>
  )
}
