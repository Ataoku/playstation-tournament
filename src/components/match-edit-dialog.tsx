import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useRouter } from '@tanstack/react-router'
import { Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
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
import { NativeSelect } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { createMatch, deleteMatch, updateMatch } from '@/lib/api.functions'
import {
  CONSOLES,
  GROUPS,
  STAGE_LABELS,
  type CategoryData,
  type ResolvedMatch,
  type Stage,
} from '@/lib/tournament'

type Props = {
  data: CategoryData
  /** Düzenlenecek maç; boşsa yeni lig maçı oluşturulur. */
  match: ResolvedMatch | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

type FormState = {
  matchNo: string
  matchDate: string
  timeSlot: string
  console: string
  groupName: string
  player1Id: string
  player2Id: string
  score1: string
  score2: string
  winnerId: string
  notes: string
}

function initialState(data: CategoryData, match: ResolvedMatch | null): FormState {
  if (!match) {
    const maxNo = Math.max(0, ...data.matches.filter((m) => m.stage === 'lig').map((m) => m.matchNo))
    return {
      matchNo: String(maxNo + 1),
      matchDate: new Date().toISOString().slice(0, 10),
      timeSlot: '12:00 - 12:15',
      console: 'E4',
      groupName: 'A',
      player1Id: '',
      player2Id: '',
      score1: '',
      score2: '',
      winnerId: '',
      notes: '',
    }
  }
  return {
    matchNo: String(match.matchNo),
    matchDate: match.matchDate,
    timeSlot: match.timeSlot,
    console: match.console,
    groupName: match.groupName ?? '',
    player1Id: match.player1Id ? String(match.player1Id) : '',
    player2Id: match.player2Id ? String(match.player2Id) : '',
    score1: match.score1 === null ? '' : String(match.score1),
    score2: match.score2 === null ? '' : String(match.score2),
    winnerId: match.winnerId ? String(match.winnerId) : '',
    notes: match.notes ?? '',
  }
}

const toNum = (v: string) => (v.trim() === '' ? null : Number(v))

export function MatchEditDialog({ data, match, open, onOpenChange }: Props) {
  const router = useRouter()
  const [form, setForm] = useState<FormState>(() => initialState(data, match))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setForm(initialState(data, match))
      setError(null)
    }
  }, [open, match, data])

  const isNew = !match
  const stage = (match?.stage ?? 'lig') as Stage
  const knockout = stage !== 'lig'
  const set = (k: keyof FormState) => (v: string) => setForm((f) => ({ ...f, [k]: v }))

  const groupPlayers = useMemo(() => {
    const list = [...data.players].sort((a, b) => a.name.localeCompare(b.name, 'tr'))
    if (knockout) return list
    return list.filter((p) => p.groupName === form.groupName)
  }, [data.players, knockout, form.groupName])

  // Eleme maçında kazanan seçimi için iki tarafın oyuncusu
  const p1 = form.player1Id
    ? data.players.find((p) => p.id === Number(form.player1Id))
    : match?.slot1.player
  const p2 = form.player2Id
    ? data.players.find((p) => p.id === Number(form.player2Id))
    : match?.slot2.player
  const tie =
    form.score1 !== '' && form.score2 !== '' && Number(form.score1) === Number(form.score2)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const payload = {
      matchNo: Number(form.matchNo),
      matchDate: form.matchDate,
      timeSlot: form.timeSlot.trim(),
      console: form.console,
      groupName: knockout ? null : ((form.groupName || null) as 'A' | 'B' | 'C' | 'D' | null),
      player1Id: toNum(form.player1Id),
      player2Id: toNum(form.player2Id),
      score1: toNum(form.score1),
      score2: toNum(form.score2),
      winnerId: knockout && tie ? toNum(form.winnerId) : null,
      notes: form.notes.trim() || null,
    }
    if (knockout && tie && payload.winnerId === null) {
      setError('Skor eşit: penaltılarla kazanan oyuncuyu seçin.')
      return
    }
    setPending(true)
    try {
      if (isNew) {
        await createMatch({
          data: { ...payload, categoryId: data.category.id as 'calisanlar' | 'ogrenciler' },
        })
        toast.success('Maç eklendi')
      } else {
        await updateMatch({ data: { ...payload, id: match.id } })
        toast.success('Maç kaydedildi')
      }
      await router.invalidate()
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kaydedilemedi.')
    } finally {
      setPending(false)
    }
  }

  async function onDelete() {
    if (!match) return
    if (!window.confirm(`Maç ${match.matchNo} (${match.code}) silinsin mi? Bu işlem geri alınamaz.`)) return
    setPending(true)
    try {
      await deleteMatch({ data: { id: match.id } })
      toast.success('Maç silindi')
      await router.invalidate()
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Silinemedi.')
    } finally {
      setPending(false)
    }
  }

  const title = isNew
    ? 'Yeni lig maçı'
    : `Maç ${match.matchNo} · ${STAGE_LABELS[stage]}${match.groupName ? ` · Grup ${match.groupName}` : ''}`

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{title}</DialogTitle>
          <DialogDescription>
            {isNew
              ? 'Fikstüre yeni bir grup maçı ekleyin.'
              : `Kayıt kimliği: ${match.code}. Skoru, programı veya oyuncuları güncelleyin.`}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-6">
          <fieldset className="space-y-3">
            <legend className="mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Sonuç
            </legend>
            <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="score1" className="block truncate">
                  {p1?.name ?? match?.slot1.label ?? 'Oyuncu 1'}
                </Label>
                <Input
                  id="score1"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={99}
                  value={form.score1}
                  onChange={(e) => set('score1')(e.target.value)}
                  className="h-12 text-center font-display text-2xl font-bold"
                  placeholder="–"
                />
              </div>
              <span className="pb-3 font-display text-2xl text-muted-foreground">:</span>
              <div className="space-y-1.5">
                <Label htmlFor="score2" className="block truncate text-right">
                  {p2?.name ?? match?.slot2.label ?? 'Oyuncu 2'}
                </Label>
                <Input
                  id="score2"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={99}
                  value={form.score2}
                  onChange={(e) => set('score2')(e.target.value)}
                  className="h-12 text-center font-display text-2xl font-bold"
                  placeholder="–"
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Maç oynanmadıysa iki skoru da boş bırakın. Kazanan ve puan tablosu otomatik hesaplanır.
            </p>
            {knockout && tie ? (
              <div className="space-y-1.5 rounded-lg border border-gold/40 bg-gold/10 p-3">
                <Label htmlFor="winner">Skor eşit — penaltılarla kazanan</Label>
                <NativeSelect
                  id="winner"
                  value={form.winnerId}
                  onChange={(e) => set('winnerId')(e.target.value)}
                >
                  <option value="">Seçin…</option>
                  {p1 ? <option value={p1.id}>{p1.name}</option> : null}
                  {p2 ? <option value={p2.id}>{p2.name}</option> : null}
                </NativeSelect>
                {!p1 || !p2 ? (
                  <p className="text-xs text-muted-foreground">
                    Kazanan seçebilmek için önce iki oyuncunun belli olması gerekir.
                  </p>
                ) : null}
              </div>
            ) : null}
          </fieldset>

          <fieldset className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <legend className="col-span-full mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Program
            </legend>
            <div className="space-y-1.5">
              <Label htmlFor="matchNo">Maç no</Label>
              <Input
                id="matchNo"
                type="number"
                min={1}
                value={form.matchNo}
                onChange={(e) => set('matchNo')(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="console">Konsol</Label>
              <NativeSelect
                id="console"
                value={form.console}
                onChange={(e) => set('console')(e.target.value)}
              >
                {[...new Set([...CONSOLES, form.console])].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="matchDate">Tarih</Label>
              <Input
                id="matchDate"
                type="date"
                value={form.matchDate}
                onChange={(e) => set('matchDate')(e.target.value)}
                required
              />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="timeSlot">Saat</Label>
              <Input
                id="timeSlot"
                value={form.timeSlot}
                onChange={(e) => set('timeSlot')(e.target.value)}
                placeholder="12:00 - 12:15"
                required
              />
            </div>
            {!knockout ? (
              <div className="col-span-2 space-y-1.5">
                <Label htmlFor="groupName">Grup</Label>
                <NativeSelect
                  id="groupName"
                  value={form.groupName}
                  onChange={(e) => set('groupName')(e.target.value)}
                >
                  {GROUPS.map((g) => (
                    <option key={g} value={g}>
                      Grup {g}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            ) : null}
          </fieldset>

          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="col-span-full mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Oyuncular
            </legend>
            {(['player1Id', 'player2Id'] as const).map((key, i) => {
              const slot = i === 0 ? match?.slot1 : match?.slot2
              return (
                <div key={key} className="space-y-1.5">
                  <Label htmlFor={key}>Oyuncu {i + 1}</Label>
                  <NativeSelect
                    id={key}
                    value={form[key]}
                    onChange={(e) => set(key)(e.target.value)}
                    required={!knockout}
                  >
                    <option value="">
                      {knockout ? `Otomatik: ${slot?.label ?? 'kaynağa göre'}` : 'Seçin…'}
                    </option>
                    {groupPlayers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                        {knockout ? ` (Grup ${p.groupName})` : ''}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              )
            })}
            {knockout ? (
              <p className="col-span-full text-xs text-muted-foreground">
                “Otomatik” seçiliyken oyuncu, grup sıralamasına veya önceki maçın sonucuna göre
                belirlenir. Eşitlik gibi durumlarda oyuncuyu elle atayabilirsiniz.
              </p>
            ) : null}
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor="notes">Not</Label>
            <Textarea
              id="notes"
              value={form.notes}
              onChange={(e) => set('notes')(e.target.value)}
              placeholder="Ör. ertelendi, penaltılar 4-3…"
              rows={2}
            />
          </div>

          {error ? (
            <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive-foreground">
              {error}
            </p>
          ) : null}

          <DialogFooter className="gap-2 sm:justify-between">
            {!isNew && !match.bracketKey ? (
              <Button type="button" variant="ghost" onClick={onDelete} disabled={pending} className="text-destructive hover:text-destructive">
                <Trash2 aria-hidden />
                Maçı sil
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
                Vazgeç
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
                Kaydet
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
