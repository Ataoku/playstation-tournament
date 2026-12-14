import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { createFileRoute, notFound, useRouter } from '@tanstack/react-router'
import { CalendarClock, GitBranch, ListOrdered, Loader2, Pencil, Table2, Trophy, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Bracket } from '@/components/bracket'
import { FixtureList } from '@/components/fixture-list'
import { ConsoleBadge } from '@/components/match-bits'
import { PlayersPanel } from '@/components/players-panel'
import { StandingsGrid } from '@/components/standings'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { getCategoryData, updateCategory } from '@/lib/api.functions'
import {
  CATEGORY_IDS,
  computeStandings,
  formatDate,
  playerDisplay,
  resolveMatches,
  todayInIstanbul,
  type CategoryData,
  type CategoryId,
} from '@/lib/tournament'

const TABS = ['fikstur', 'puan', 'sonuclar', 'eleme', 'oyuncular'] as const
type Tab = (typeof TABS)[number]

export const Route = createFileRoute('/$category')({
  validateSearch: (search: Record<string, unknown>): { tab?: Tab } => {
    const tab = search.tab
    return TABS.includes(tab as Tab) && tab !== 'fikstur' ? { tab: tab as Tab } : {}
  },
  loader: async ({ params }) => {
    if (!CATEGORY_IDS.includes(params.category as CategoryId)) throw notFound()
    const data = await getCategoryData({ data: { categoryId: params.category as CategoryId } })
    if (!data) throw notFound()
    return data
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [{ title: `${loaderData.category.name} · PlayStation FIFA 2027 Turnuvası` }]
      : [],
  }),
  pendingComponent: CategorySkeleton,
  component: CategoryPage,
})

function CategoryPage() {
  const data = Route.useLoaderData()
  const { session } = Route.useRouteContext()
  const { tab = 'fikstur' } = Route.useSearch()
  const navigate = Route.useNavigate()
  const isAdmin = session.isAdmin

  const resolved = useMemo(() => resolveMatches(data), [data])
  const tables = useMemo(() => computeStandings(data.players, data.matches), [data])
  const played = resolved.filter((m) => m.played).length
  const today = todayInIstanbul()
  const next = resolved.find((m) => !m.played && m.matchDate >= today)
  const [editInfo, setEditInfo] = useState(false)

  return (
    <main className="mx-auto max-w-content px-4 py-8 sm:px-6">
      <section className="relative overflow-hidden rounded-2xl border border-border bg-card p-5 sm:p-7">
        <div className="pitch-lines absolute inset-0 opacity-60" aria-hidden />
        <div className="relative grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">Kategori</p>
            <h1 className="mt-1 font-display text-4xl font-extrabold uppercase sm:text-5xl">{data.category.name}</h1>
            <p className="mt-2 max-w-3xl text-sm text-muted-foreground">{data.category.title}</p>
            {data.category.info ? (
              <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{data.category.info}</p>
            ) : null}
            {data.category.openingMeeting ? (
              <p className="mt-1 text-sm text-muted-foreground">
                Açılış toplantısı: <span className="font-medium text-foreground">{data.category.openingMeeting}</span>
              </p>
            ) : null}
            {isAdmin ? (
              <Button size="sm" variant="ghost" className="mt-2 -ml-2" onClick={() => setEditInfo(true)}>
                <Pencil aria-hidden />
                Bilgileri düzenle
              </Button>
            ) : null}
          </div>
          <dl className="grid grid-cols-3 gap-3 sm:min-w-[26rem]">
            <Stat label="Oyuncu" value={data.players.length} />
            <Stat label="Grup" value={tables.length} />
            <Stat label="Maç" value={data.matches.length} />
            <div className="col-span-3 space-y-1.5">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Oynanan maçlar</span>
                <span className="tabular">
                  {played}/{data.matches.length}
                </span>
              </div>
              <Progress value={data.matches.length ? (played / data.matches.length) * 100 : 0} aria-label="Turnuva ilerlemesi" />
            </div>
          </dl>
        </div>
        {next ? (
          <div className="relative mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border bg-background/60 px-3 py-2 text-sm">
            <CalendarClock className="size-4 text-primary" aria-hidden />
            <span className="text-muted-foreground">Sıradaki maç:</span>
            <span className="font-semibold">
              {playerDisplay(next.slot1)} – {playerDisplay(next.slot2)}
            </span>
            <span className="text-muted-foreground">
              {next.matchDate === today ? 'Bugün' : formatDate(next.matchDate)} · {next.timeSlot}
            </span>
            <ConsoleBadge value={next.console} />
          </div>
        ) : null}
      </section>

      <Tabs
        value={tab}
        onValueChange={(v) => navigate({ search: v === 'fikstur' ? {} : { tab: v as Tab }, replace: true, resetScroll: false })}
        className="mt-8"
      >
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-card p-1 sm:w-fit">
          <TabsTrigger value="fikstur" className="gap-1.5 px-3 py-1.5">
            <ListOrdered aria-hidden />
            Fikstür
          </TabsTrigger>
          <TabsTrigger value="puan" className="gap-1.5 px-3 py-1.5">
            <Table2 aria-hidden />
            Puan Durumu
          </TabsTrigger>
          <TabsTrigger value="sonuclar" className="gap-1.5 px-3 py-1.5">
            <Trophy aria-hidden />
            Maç Sonuçları
          </TabsTrigger>
          <TabsTrigger value="eleme" className="gap-1.5 px-3 py-1.5">
            <GitBranch aria-hidden />
            Eleme Ağacı
          </TabsTrigger>
          <TabsTrigger value="oyuncular" className="gap-1.5 px-3 py-1.5">
            <Users aria-hidden />
            Oyuncular
          </TabsTrigger>
        </TabsList>
        <div className="mt-5">
          <TabsContent value="fikstur">
            <FixtureList data={data} matches={resolved} isAdmin={isAdmin} mode="fikstur" />
          </TabsContent>
          <TabsContent value="puan">
            <StandingsGrid tables={tables} showDepartment={data.category.hasDepartments} />
          </TabsContent>
          <TabsContent value="sonuclar">
            <FixtureList data={data} matches={resolved} isAdmin={isAdmin} mode="sonuclar" />
          </TabsContent>
          <TabsContent value="eleme">
            <Bracket data={data} matches={resolved} isAdmin={isAdmin} />
          </TabsContent>
          <TabsContent value="oyuncular">
            <PlayersPanel data={data} tables={tables} isAdmin={isAdmin} />
          </TabsContent>
        </div>
      </Tabs>

      {isAdmin ? <CategoryInfoDialog data={data} open={editInfo} onOpenChange={setEditInfo} /> : null}
    </main>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border bg-background/60 px-3 py-2 text-center">
      <dd className="font-display text-3xl font-bold tabular">{value}</dd>
      <dt className="text-xs text-muted-foreground">{label}</dt>
    </div>
  )
}

function CategoryInfoDialog({
  data,
  open,
  onOpenChange,
}: {
  data: CategoryData
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [info, setInfo] = useState('')
  const [opening, setOpening] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setTitle(data.category.title)
    setInfo(data.category.info ?? '')
    setOpening(data.category.openingMeeting ?? '')
    setError(null)
  }, [open, data.category])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setPending(true)
    try {
      await updateCategory({
        data: {
          id: data.category.id as CategoryId,
          title: title.trim(),
          info: info.trim() || null,
          openingMeeting: opening.trim() || null,
        },
      })
      toast.success('Kategori bilgileri kaydedildi')
      await router.invalidate()
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kaydedilemedi.')
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{data.category.name} bilgileri</DialogTitle>
          <DialogDescription>Kategori sayfasının üst kısmında görünen başlık ve açıklamalar.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="c-title">Başlık</Label>
            <Input id="c-title" value={title} onChange={(e) => setTitle(e.target.value)} required minLength={2} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-info">Bilgi satırı</Label>
            <Textarea id="c-info" value={info} onChange={(e) => setInfo(e.target.value)} rows={3} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-open">Açılış toplantısı</Label>
            <Input id="c-open" value={opening} onChange={(e) => setOpening(e.target.value)} />
          </div>
          {error ? (
            <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
              Vazgeç
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
              Kaydet
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function CategorySkeleton() {
  return (
    <main className="mx-auto max-w-content space-y-6 px-4 py-8 sm:px-6" aria-busy="true">
      <div className="h-48 animate-pulse rounded-2xl bg-card motion-reduce:animate-none" />
      <div className="h-10 w-96 max-w-full animate-pulse rounded-lg bg-card motion-reduce:animate-none" />
      <div className="space-y-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-16 animate-pulse rounded-xl bg-card motion-reduce:animate-none" />
        ))}
      </div>
    </main>
  )
}
