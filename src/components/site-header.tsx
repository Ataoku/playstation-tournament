import { Link, useRouteContext, useRouter } from '@tanstack/react-router'
import { Gamepad2, LogIn, LogOut, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { logout } from '@/lib/api.functions'
import { cn } from '@/lib/utils'

const navLink =
  'rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground motion-reduce:transition-none'
const navActive = 'bg-secondary text-foreground'

export function SiteHeader() {
  const { session } = useRouteContext({ from: '__root__' })
  const router = useRouter()

  async function handleLogout() {
    await logout()
    toast.success('Çıkış yapıldı')
    await router.invalidate()
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur">
      <div className="mx-auto flex max-w-content flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5" aria-label="Ana sayfa">
          <span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground shadow-[0_0_24px_-4px_var(--primary)]">
            <Gamepad2 className="size-5" aria-hidden />
          </span>
          <span className="leading-tight">
            <span className="block font-display text-lg font-bold uppercase tracking-wide">
              FIFA 2027 Turnuvası
            </span>
            <span className="block text-xs text-muted-foreground">
              Serdar Plastik · PlayStation
            </span>
          </span>
        </Link>
        <nav className="order-3 flex w-full items-center gap-1 overflow-x-auto sm:order-none sm:ml-4 sm:w-auto" aria-label="Kategoriler">
          <Link
            to="/$category"
            params={{ category: 'calisanlar' }}
            className={navLink}
            activeProps={{ className: cn(navLink, navActive) }}
          >
            Çalışanlar
          </Link>
          <Link
            to="/$category"
            params={{ category: 'ogrenciler' }}
            className={navLink}
            activeProps={{ className: cn(navLink, navActive) }}
          >
            Öğrenciler
          </Link>
          <Link
            to="/rapor"
            className={navLink}
            activeProps={{ className: cn(navLink, navActive) }}
          >
            Aktarım Raporu
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {session.isAdmin ? (
            <>
              <span className="hidden items-center gap-1.5 rounded-md border border-win/40 bg-win/10 px-2.5 py-1 text-xs font-semibold text-win sm:inline-flex">
                <ShieldCheck className="size-3.5" aria-hidden />
                Yönetici modu
              </span>
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                <LogOut aria-hidden />
                Çıkış
              </Button>
            </>
          ) : (
            <Button variant="outline" size="sm" asChild>
              <Link to="/giris">
                <LogIn aria-hidden />
                Yönetici girişi
              </Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}
