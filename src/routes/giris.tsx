import { useState, type FormEvent } from 'react'
import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { KeyRound, Loader2, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { login } from '@/lib/api.functions'

export const Route = createFileRoute('/giris')({
  head: () => ({ meta: [{ title: 'Yönetici girişi · PlayStation FIFA 2027 Turnuvası' }] }),
  component: LoginPage,
})

function LoginPage() {
  const { session } = Route.useRouteContext()
  const router = useRouter()
  const navigate = Route.useNavigate()
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (pending) return
    setPending(true)
    setError(null)
    try {
      const res = await login({ data: { password } })
      if (!res.ok) {
        setError(res.error)
        return
      }
      toast.success('Yönetici olarak giriş yapıldı')
      await router.invalidate()
      await navigate({ to: '/' })
    } catch {
      setError('Giriş yapılamadı. Lütfen tekrar deneyin.')
    } finally {
      setPending(false)
    }
  }

  if (session.isAdmin) {
    return (
      <main className="mx-auto grid max-w-md place-items-center px-4 py-20 text-center">
        <ShieldCheck className="size-10 text-win" aria-hidden />
        <h1 className="mt-4 font-display text-3xl font-bold">Zaten giriş yaptınız</h1>
        <p className="mt-2 text-muted-foreground">
          Fikstürde skor girebilir, maçları ve oyuncuları düzenleyebilirsiniz.
        </p>
        <div className="mt-6 flex gap-2">
          <Button asChild>
            <Link to="/$category" params={{ category: 'calisanlar' }}>
              Çalışanlar
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/$category" params={{ category: 'ogrenciler' }}>
              Öğrenciler
            </Link>
          </Button>
        </div>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-md px-4 py-16 sm:py-24">
      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
        <span className="grid size-11 place-items-center rounded-xl bg-primary/15 text-primary">
          <KeyRound className="size-5" aria-hidden />
        </span>
        <h1 className="mt-4 font-display text-3xl font-bold">Yönetici girişi</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Maç sonuçlarını girmek, fikstürü ve oyuncuları düzenlemek için şifrenizle giriş yapın.
          Ziyaretçiler fikstürü ve puan tablolarını girişsiz görüntüleyebilir.
        </p>
        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="password">Şifre</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'login-error' : undefined}
            />
          </div>
          {error ? (
            <p id="login-error" role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          {!session.passwordConfigured ? (
            <p className="rounded-md border border-gold/40 bg-gold/10 px-3 py-2 text-xs text-muted-foreground">
              Yönetici şifresi henüz tanımlanmamış. Proje ayarlarındaki ortam değişkenlerine{' '}
              <code>ADMIN_PASSWORD</code> değerini ekleyin.
            </p>
          ) : null}
          <Button type="submit" className="w-full" disabled={pending || !password}>
            {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
            Giriş yap
          </Button>
        </form>
      </div>
    </main>
  )
}
