import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useRouter } from '@tanstack/react-router'
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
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
import { createPlayer, deletePlayer, updatePlayer } from '@/lib/api.functions'
import { GROUPS, type CategoryData, type GroupTable, type PlayerDTO } from '@/lib/tournament'

export function PlayersPanel({
  data,
  tables,
  isAdmin,
}: {
  data: CategoryData
  tables: GroupTable[]
  isAdmin: boolean
}) {
  const [editing, setEditing] = useState<PlayerDTO | null>(null)
  const [creating, setCreating] = useState(false)
  const showDept = data.category.hasDepartments
  const statsById = useMemo(
    () => new Map(tables.flatMap((t) => t.rows.map((r) => [r.player.id, r] as const))),
    [tables],
  )

  return (
    <div className="space-y-4">
      {isAdmin ? (
        <div className="flex justify-end">
          <Button size="sm" variant="secondary" onClick={() => setCreating(true)}>
            <Plus aria-hidden />
            Oyuncu ekle
          </Button>
        </div>
      ) : null}
      <div className="grid gap-5 md:grid-cols-2">
        {GROUPS.map((g) => {
          const list = data.players.filter((p) => p.groupName === g).sort((a, b) => a.seedOrder - b.seedOrder)
          return (
            <section key={g} className="overflow-hidden rounded-xl border border-border bg-card" aria-labelledby={`pl-${g}`}>
              <h3 id={`pl-${g}`} className="border-b border-border bg-secondary/50 px-4 py-2.5 font-display text-lg font-bold uppercase">
                {g} Grubu <span className="text-sm font-medium normal-case text-muted-foreground">· {list.length} oyuncu</span>
              </h3>
              <ul className="divide-y divide-border/70">
                {list.map((p) => {
                  const s = statsById.get(p.id)
                  return (
                    <li key={p.id} className="flex items-center gap-3 px-4 py-2.5">
                      <span className="grid size-7 shrink-0 place-items-center rounded-md bg-muted text-xs font-bold text-muted-foreground" title="Lig sırası">
                        {p.seedOrder}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{p.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {showDept ? `${p.department || '—'} · ` : ''}
                          {p.rosterNo ? `Liste no ${p.rosterNo}` : 'Sonradan eklendi'}
                        </p>
                      </div>
                      <span className="text-right text-xs text-muted-foreground tabular">
                        {s ? `${s.played} maç · ${s.points} P` : ''}
                      </span>
                      {isAdmin ? (
                        <Button size="icon-sm" variant="ghost" onClick={() => setEditing(p)} aria-label={`${p.name} düzenle`}>
                          <Pencil aria-hidden />
                        </Button>
                      ) : null}
                    </li>
                  )
                })}
                {list.length === 0 ? <li className="px-4 py-6 text-center text-sm text-muted-foreground">Bu grupta oyuncu yok.</li> : null}
              </ul>
            </section>
          )
        })}
      </div>
      {isAdmin ? (
        <>
          <PlayerDialog data={data} player={editing} open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} />
          <PlayerDialog data={data} player={null} open={creating} onOpenChange={setCreating} />
        </>
      ) : null}
    </div>
  )
}

function PlayerDialog({
  data,
  player,
  open,
  onOpenChange,
}: {
  data: CategoryData
  player: PlayerDTO | null
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [department, setDepartment] = useState('')
  const [groupName, setGroupName] = useState('A')
  const [seedOrder, setSeedOrder] = useState('1')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const showDept = data.category.hasDepartments

  useEffect(() => {
    if (!open) return
    setError(null)
    setName(player?.name ?? '')
    setDepartment(player?.department ?? '')
    setGroupName(player?.groupName ?? 'A')
    setSeedOrder(String(player?.seedOrder ?? data.players.filter((p) => p.groupName === 'A').length + 1))
  }, [open, player, data.players])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setPending(true)
    setError(null)
    const payload = {
      name: name.trim(),
      department: department.trim() || null,
      groupName: groupName as 'A' | 'B' | 'C' | 'D',
      seedOrder: Number(seedOrder),
    }
    try {
      if (player) {
        await updatePlayer({ data: { ...payload, id: player.id } })
        toast.success('Oyuncu kaydedildi')
      } else {
        await createPlayer({ data: { ...payload, categoryId: data.category.id as 'calisanlar' | 'ogrenciler' } })
        toast.success('Oyuncu eklendi')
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
    if (!player || !window.confirm(`${player.name} silinsin mi?`)) return
    setPending(true)
    try {
      await deletePlayer({ data: { id: player.id } })
      toast.success('Oyuncu silindi')
      await router.invalidate()
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Silinemedi.')
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{player ? 'Oyuncuyu düzenle' : 'Yeni oyuncu'}</DialogTitle>
          <DialogDescription>
            İsim değişikliği fikstürdeki tüm maçlara otomatik yansır. Grup değişikliğinde grup maçlarını da güncellemeyi unutmayın.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="p-name">Ad soyad</Label>
            <Input id="p-name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
          </div>
          {showDept ? (
            <div className="space-y-1.5">
              <Label htmlFor="p-dept">Bölüm</Label>
              <Input id="p-dept" value={department} onChange={(e) => setDepartment(e.target.value)} />
            </div>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="p-group">Grup</Label>
              <NativeSelect id="p-group" value={groupName} onChange={(e) => setGroupName(e.target.value)}>
                {GROUPS.map((g) => (
                  <option key={g} value={g}>
                    Grup {g}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-seed">Lig sırası</Label>
              <Input id="p-seed" type="number" min={1} value={seedOrder} onChange={(e) => setSeedOrder(e.target.value)} required />
            </div>
          </div>
          {error ? (
            <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm">
              {error}
            </p>
          ) : null}
          <DialogFooter className="gap-2 sm:justify-between">
            {player ? (
              <Button type="button" variant="ghost" onClick={onDelete} disabled={pending} className="text-destructive hover:text-destructive">
                <Trash2 aria-hidden />
                Sil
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
