import { CheckCircle2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { GroupTable } from '@/lib/tournament'

export function StandingsGrid({
  tables,
  showDepartment,
  qualifiers = 2,
}: {
  tables: GroupTable[]
  showDepartment: boolean
  qualifiers?: number
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-5 xl:grid-cols-2">
        {tables.map((t) => (
          <section
            key={t.group}
            aria-labelledby={`grp-${t.group}`}
            className="overflow-hidden rounded-xl border border-border bg-card"
          >
            <header className="flex items-center justify-between gap-3 border-b border-border bg-secondary/50 px-4 py-3">
              <h3 id={`grp-${t.group}`} className="font-display text-xl font-bold uppercase tracking-wide">
                {t.group} Grubu
              </h3>
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 text-xs font-medium',
                  t.complete ? 'text-win' : 'text-muted-foreground',
                )}
              >
                {t.complete ? <CheckCircle2 className="size-3.5" aria-hidden /> : null}
                {t.playedMatches}/{t.totalMatches} maç oynandı
              </span>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] text-sm">
                <thead>
                  <tr className="text-xs text-muted-foreground">
                    <th scope="col" className="w-10 px-3 py-2 text-left font-medium">#</th>
                    <th scope="col" className="px-2 py-2 text-left font-medium">Oyuncu</th>
                    <th scope="col" className="px-2 py-2 text-center font-medium" title="Maç sayısı">
                      O
                    </th>
                    <th scope="col" className="px-2 py-2 text-center font-medium" title="Galibiyet">
                      G
                    </th>
                    <th scope="col" className="px-2 py-2 text-center font-medium" title="Beraberlik">
                      B
                    </th>
                    <th scope="col" className="px-2 py-2 text-center font-medium" title="Mağlubiyet">
                      M
                    </th>
                    <th scope="col" className="px-2 py-2 text-center font-medium" title="Attığı gol">
                      AG
                    </th>
                    <th scope="col" className="px-2 py-2 text-center font-medium" title="Yediği gol">
                      YG
                    </th>
                    <th scope="col" className="px-2 py-2 text-center font-medium" title="Averaj">
                      AV
                    </th>
                    <th scope="col" className="px-3 py-2 text-center font-semibold text-foreground" title="Puan">
                      P
                    </th>
                  </tr>
                </thead>
                <tbody className="tabular">
                  {t.rows.map((r) => {
                    const q = r.rank <= qualifiers
                    return (
                      <tr key={r.player.id} className={cn('border-t border-border/70', q && 'bg-primary/[0.06]')}>
                        <td className="px-3 py-2.5">
                          <span
                            className={cn(
                              'grid size-6 place-items-center rounded-md text-xs font-bold',
                              q ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                            )}
                          >
                            {r.rank}
                          </span>
                        </td>
                        <td className="px-2 py-2.5">
                          <p className="font-semibold">{r.player.name}</p>
                          {showDepartment ? (
                            <p className="text-xs text-muted-foreground">{r.player.department || '—'}</p>
                          ) : null}
                        </td>
                        <td className="px-2 py-2.5 text-center">{r.played}</td>
                        <td className="px-2 py-2.5 text-center">{r.won}</td>
                        <td className="px-2 py-2.5 text-center">{r.drawn}</td>
                        <td className="px-2 py-2.5 text-center">{r.lost}</td>
                        <td className="px-2 py-2.5 text-center">{r.goalsFor}</td>
                        <td className="px-2 py-2.5 text-center">{r.goalsAgainst}</td>
                        <td
                          className={cn(
                            'px-2 py-2.5 text-center',
                            r.goalDiff > 0 && 'text-win',
                            r.goalDiff < 0 && 'text-destructive',
                          )}
                        >
                          {r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff}
                        </td>
                        <td className="px-3 py-2.5 text-center font-display text-lg font-bold">{r.points}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Galibiyet 3, beraberlik 1 puan. Sıralama: puan → averaj → atılan gol → Excel’deki lig sırası.
        Her gruptan ilk {qualifiers} oyuncu (vurgulu) çeyrek finale yükselir; grup maçları
        tamamlanınca eleme eşleşmeleri otomatik dolar.
      </p>
    </div>
  )
}
