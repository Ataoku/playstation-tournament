/**
 * Excel aktarım raporu: veritabanındaki güncel kayıtları, ilk kurulumda
 * kullanılan Excel anlık görüntüsüyle karşılaştırır.
 */
import { excelSnapshot } from '@/data/excel-snapshot'
import { STAGE_LABELS, type CategoryData, type Stage } from '@/lib/tournament'

interface SnapMatch {
  code: string
  excelRow: number
  matchNo: number
  date: string
  time: string
  console: string
  stageLabel: string
  stage: Stage
  group: string | null
  bracketKey: string | null
  p1Raw: string | null
  p2Raw: string | null
  d1Raw: string | null
  d2Raw: string | null
  p1: string | null
  p2: string | null
  d1: string | null
  d2: string | null
  p1Source: string | null
  p2Source: string | null
  p1SourceFromExcel?: boolean
  p2SourceFromExcel?: boolean
}

interface SnapCategory {
  id: string
  name: string
  title: string
  info: string
  openingMeeting: string
  groups: Record<string, string[]>
  roster: { no: number; name: string; nameRaw: string; department: string | null }[]
  matches: SnapMatch[]
  players: { name: string; department: string | null; group: string; seedOrder: number; rosterNo: number | null }[]
}

const snapshot = excelSnapshot as unknown as {
  sourceFile: string
  categories: Record<string, SnapCategory>
}

export const SOURCE_FILE = snapshot.sourceFile

export type CheckStatus = 'ok' | 'warn' | 'error' | 'info'

export interface Check {
  id: string
  title: string
  status: CheckStatus
  summary: string
  details: string[]
}

export interface CategoryReport {
  categoryId: string
  name: string
  checks: Check[]
  sourceNotes: Check[]
}

const EXPECTED: Record<
  string,
  { players: number; perGroup: number; groupMatchesPerGroup: number; total: number; matchesPerPlayer: number }
> = {
  calisanlar: { players: 24, perGroup: 6, groupMatchesPerGroup: 15, total: 68, matchesPerPlayer: 5 },
  ogrenciler: { players: 16, perGroup: 4, groupMatchesPerGroup: 6, total: 32, matchesPerPlayer: 3 },
}

const KO_EXPECTED: Record<string, number> = { ceyrek: 4, yari: 2, ucunculuk: 1, final: 1 }

const worst = (...s: CheckStatus[]): CheckStatus =>
  s.includes('error') ? 'error' : s.includes('warn') ? 'warn' : 'ok'

export function buildReport(all: CategoryData[]): CategoryReport[] {
  return all.map((data) => buildCategoryReport(data))
}

function buildCategoryReport(data: CategoryData): CategoryReport {
  const id = data.category.id
  const snap = snapshot.categories[id]
  const exp = EXPECTED[id]
  const checks: Check[] = []
  const nameById = new Map(data.players.map((p) => [p.id, p.name]))
  const dbByCode = new Map(data.matches.map((m) => [m.code, m]))

  /* 1. Oyuncu sayısı */
  {
    const details: string[] = []
    const excelNames = new Set(snap.players.map((p) => p.name))
    const dbNames = data.players.map((p) => p.name)
    const dupDb = dbNames.filter((n, i) => dbNames.indexOf(n) !== i)
    const missing = [...excelNames].filter((n) => !dbNames.includes(n))
    const extra = dbNames.filter((n) => !excelNames.has(n))
    details.push(
      `Beklenen: ${exp.players} · Excel Gruplar sayfası: ${snap.players.length} · Excel oyuncu listesi: ${snap.roster.length} · Veritabanı: ${data.players.length}`,
    )
    if (missing.length) details.push(`Excel’de olup veritabanında olmayan: ${missing.join(', ')}`)
    if (extra.length) details.push(`Excel’de olmayan (sonradan eklenen veya adı değişen): ${extra.join(', ')}`)
    if (dupDb.length) details.push(`Tekrarlanan oyuncu: ${dupDb.join(', ')}`)
    const status: CheckStatus =
      data.players.length !== exp.players || dupDb.length ? 'error' : missing.length || extra.length ? 'warn' : 'ok'
    checks.push({
      id: 'players',
      title: 'Oyuncu sayısı',
      status,
      summary: status === 'ok' ? `${data.players.length} oyuncu, Excel ile birebir aynı.` : `${data.players.length} oyuncu (beklenen ${exp.players}).`,
      details,
    })
  }

  /* 2. Grup dağılımı */
  {
    const details: string[] = []
    let status: CheckStatus = 'ok'
    for (const [g, names] of Object.entries(snap.groups)) {
      const db = data.players.filter((p) => p.groupName === g).sort((a, b) => a.seedOrder - b.seedOrder)
      const dbNames = db.map((p) => p.name)
      const diffOut = names.filter((n) => !dbNames.includes(n))
      const diffIn = dbNames.filter((n) => !names.includes(n))
      const sizeOk = db.length === exp.perGroup
      if (!sizeOk) status = worst(status, 'error')
      if (diffOut.length || diffIn.length) status = worst(status, 'warn')
      details.push(
        `Grup ${g}: ${db.length}/${exp.perGroup} oyuncu — ${dbNames.join(', ')}` +
          (diffOut.length ? ` · Excel’deki ${diffOut.join(', ')} bu grupta değil` : '') +
          (diffIn.length ? ` · Excel’de olmayan: ${diffIn.join(', ')}` : ''),
      )
    }
    checks.push({
      id: 'groups',
      title: 'Grup dağılımları',
      status,
      summary: status === 'ok' ? `4 grup × ${exp.perGroup} oyuncu, Gruplar sayfasıyla aynı.` : 'Grup dağılımında Excel’den farklılık var.',
      details,
    })
  }

  /* 3. Maç sayıları */
  {
    const details: string[] = []
    let status: CheckStatus = 'ok'
    const lig = data.matches.filter((m) => m.stage === 'lig')
    for (const g of Object.keys(snap.groups)) {
      const n = lig.filter((m) => m.groupName === g).length
      if (n !== exp.groupMatchesPerGroup) status = worst(status, 'error')
      details.push(`Grup ${g}: ${n}/${exp.groupMatchesPerGroup} grup maçı`)
    }
    for (const [stage, n] of Object.entries(KO_EXPECTED)) {
      const c = data.matches.filter((m) => m.stage === stage).length
      if (c !== n) status = worst(status, 'error')
      details.push(`${STAGE_LABELS[stage as Stage]}: ${c}/${n}`)
    }
    details.push(
      `Toplam: ${data.matches.length}/${exp.total} (Excel: ${snap.matches.length}; ${lig.length} grup + ${data.matches.length - lig.length} eleme)`,
    )
    if (data.matches.length !== exp.total) status = worst(status, 'error')
    checks.push({
      id: 'counts',
      title: 'Maç sayıları',
      status,
      summary: status === 'ok' ? `${data.matches.length} maç: ${lig.length} grup maçı + ${data.matches.length - lig.length} eleme maçı.` : 'Maç sayılarında beklenenden sapma var.',
      details,
    })
  }

  /* 4. Tarih, saat, konsol */
  {
    const diffs: string[] = []
    for (const s of snap.matches) {
      const m = dbByCode.get(s.code)
      if (!m) continue
      const parts: string[] = []
      if (m.matchDate !== s.date) parts.push(`tarih ${s.date} → ${m.matchDate}`)
      if (m.timeSlot !== s.time) parts.push(`saat ${s.time} → ${m.timeSlot}`)
      if (m.console !== s.console) parts.push(`konsol ${s.console} → ${m.console}`)
      if (m.matchNo !== s.matchNo) parts.push(`maç no ${s.matchNo} → ${m.matchNo}`)
      if (parts.length) diffs.push(`${s.code} (Excel satır ${s.excelRow}): ${parts.join(', ')}`)
    }
    // Aynı gün, saat ve konsolda çakışan maçlar (kategori içinde)
    const slotMap = new Map<string, string[]>()
    for (const m of data.matches) {
      const k = `${m.matchDate} ${m.timeSlot} ${m.console}`
      slotMap.set(k, [...(slotMap.get(k) ?? []), m.code])
    }
    const clashes = [...slotMap.entries()].filter(([, v]) => v.length > 1).map(([k, v]) => `${k}: ${v.join(', ')}`)
    const badConsole = data.matches.filter((m) => !['E1', 'E4'].includes(m.console)).map((m) => `${m.code}: ${m.console}`)
    const details = [
      ...(diffs.length ? diffs.map((d) => `Excel’den farklı — ${d}`) : [`${snap.matches.length} maçın tarih, saat, konsol ve maç numarası Excel ile aynı.`]),
      ...clashes.map((c) => `Aynı konsolda çakışma — ${c}`),
      ...badConsole.map((c) => `E1/E4 dışında konsol — ${c}`),
    ]
    const status: CheckStatus = clashes.length || badConsole.length ? 'error' : diffs.length ? 'warn' : 'ok'
    checks.push({
      id: 'schedule',
      title: 'Tarih ve saatler',
      status,
      summary:
        status === 'ok'
          ? 'Tüm tarih, saat ve konsollar Excel ile aynı; konsol çakışması yok.'
          : diffs.length
            ? `${diffs.length} maçın programı Excel’den farklı (sonradan düzenlenmiş olabilir).`
            : 'Program çakışması var.',
      details,
    })
  }

  /* 5. Maçlardaki oyuncular */
  {
    const diffs: string[] = []
    for (const s of snap.matches) {
      const m = dbByCode.get(s.code)
      if (!m) continue
      if (s.stage === 'lig') {
        const n1 = m.player1Id ? nameById.get(m.player1Id) : null
        const n2 = m.player2Id ? nameById.get(m.player2Id) : null
        if (n1 !== s.p1 || n2 !== s.p2) {
          diffs.push(`${s.code} (Maç ${s.matchNo}): Excel “${s.p1} – ${s.p2}”, uygulama “${n1 ?? '?'} – ${n2 ?? '?'}”`)
        }
      } else {
        if (m.player1Source !== s.p1Source || m.player2Source !== s.p2Source) {
          diffs.push(`${s.code}: eleme kaynağı değişmiş`)
        }
      }
    }
    const status: CheckStatus = diffs.length ? 'warn' : 'ok'
    checks.push({
      id: 'pairings',
      title: 'Maçlardaki oyuncular',
      status,
      summary:
        status === 'ok'
          ? `${snap.matches.length} maçın tamamında oyuncular / eleme kaynakları Excel ile aynı.`
          : `${diffs.length} maçta oyuncu Excel’den farklı (isim değişikliği veya düzenleme).`,
      details: diffs.length ? diffs : ['Her grup maçında Oyuncu 1 ve Oyuncu 2 Excel ile aynı sırada eşleşiyor.'],
    })
  }

  /* 6. Eksik / tekrarlanan kayıtlar */
  {
    const details: string[] = []
    let status: CheckStatus = 'ok'
    const missing = snap.matches.filter((s) => !dbByCode.has(s.code))
    const snapCodes = new Set(snap.matches.map((s) => s.code))
    const extra = data.matches.filter((m) => !snapCodes.has(m.code))
    if (missing.length) {
      status = 'error'
      details.push(`Excel’de olup uygulamada olmayan: ${missing.map((s) => `${s.code} (Maç ${s.matchNo})`).join(', ')}`)
    }
    if (extra.length) {
      status = worst(status, 'warn')
      details.push(`Excel’de olmayan (sonradan eklenen): ${extra.map((m) => `${m.code} (Maç ${m.matchNo})`).join(', ')}`)
    }
    // Grup içi eşleşmeler: her ikili tam bir kez
    for (const g of Object.keys(snap.groups)) {
      const gp = data.players.filter((p) => p.groupName === g)
      const pairs = new Map<string, number>()
      for (const m of data.matches.filter((x) => x.stage === 'lig' && x.groupName === g)) {
        const k = [m.player1Id, m.player2Id].sort().join('-')
        pairs.set(k, (pairs.get(k) ?? 0) + 1)
      }
      for (let i = 0; i < gp.length; i++)
        for (let j = i + 1; j < gp.length; j++) {
          const k = [gp[i].id, gp[j].id].sort().join('-')
          const c = pairs.get(k) ?? 0
          if (c === 0) {
            status = 'error'
            details.push(`Grup ${g}: ${gp[i].name} – ${gp[j].name} maçı yok`)
          } else if (c > 1) {
            status = 'error'
            details.push(`Grup ${g}: ${gp[i].name} – ${gp[j].name} maçı ${c} kez var`)
          }
        }
      for (const p of gp) {
        const c = data.matches.filter((m) => m.stage === 'lig' && (m.player1Id === p.id || m.player2Id === p.id)).length
        if (c !== exp.matchesPerPlayer) {
          status = 'error'
          details.push(`${p.name}: ${c} grup maçı (beklenen ${exp.matchesPerPlayer})`)
        }
      }
    }
    // Aynı gün iki maça çıkan oyuncu
    const daily = new Map<string, number>()
    for (const m of data.matches) for (const pid of [m.player1Id, m.player2Id]) if (pid) daily.set(`${m.matchDate}|${pid}`, (daily.get(`${m.matchDate}|${pid}`) ?? 0) + 1)
    for (const [k, c] of daily) if (c > 1) {
      status = worst(status, 'warn')
      const [d, pid] = k.split('|')
      details.push(`${nameById.get(Number(pid))} ${d} tarihinde ${c} maça çıkıyor`)
    }
    const codes = data.matches.map((m) => m.code)
    if (new Set(codes).size !== codes.length) {
      status = 'error'
      details.push('Tekrarlanan kayıt kimliği var')
    }
    const noCount = new Map<number, number>()
    for (const m of data.matches) noCount.set(m.matchNo, (noCount.get(m.matchNo) ?? 0) + 1)
    const dupNos = [...noCount.entries()].filter(([, c]) => c > 1).map(([n]) => n)
    if (status === 'ok') details.unshift('Eksik veya tekrarlanan kayıt yok. Her grupta tüm ikili eşleşmeler tam bir kez oynanıyor.')
    if (dupNos.length) {
      details.push(
        `Bilgi: ${dupNos.join(', ')} numaralı maç numaraları birden fazla maçta kullanılıyor; her maçın ayrı bir kayıt kimliği olduğu için bu bir çakışma oluşturmuyor.`,
      )
    }
    checks.push({
      id: 'records',
      title: 'Eksik / tekrarlanan kayıtlar',
      status,
      summary: status === 'ok' ? `${data.matches.length} benzersiz maç kaydı, eksik veya tekrar yok.` : 'Eksik, fazla veya tekrarlanan kayıt var.',
      details,
    })
  }

  return { categoryId: id, name: data.category.name, checks, sourceNotes: sourceNotes(snap) }
}

/** Excel dosyasının kendisinde tespit edilen eksik/çelişkili bilgiler (düzeltilmeden bildirilir). */
function sourceNotes(snap: SnapCategory): Check[] {
  const notes: Check[] = []
  const nos = new Map<number, SnapMatch[]>()
  for (const m of snap.matches) nos.set(m.matchNo, [...(nos.get(m.matchNo) ?? []), m])
  const dup = [...nos.entries()].filter(([, v]) => v.length > 1)
  if (dup.length) {
    notes.push({
      id: 'dup-no',
      title: 'Tekrarlanan maç numaraları',
      status: 'warn',
      summary: `${dup.map(([n]) => n).join(', ')} numaraları hem grup maçlarında hem eleme maçlarında kullanılmış.`,
      details: [
        ...dup.map(([n, v]) => `Maç ${n}: ${v.map((m) => `${m.stageLabel}${m.group ? ` Gr ${m.group}` : ''} (${m.code})`).join(' ve ')}`),
        'Her maça benzersiz kayıt kimliği verildi; maç numaraları Excel’deki gibi korundu.',
      ],
    })
  }
  const semi = snap.matches.filter((m) => m.stage === 'yari' && (m.p1SourceFromExcel || m.p2SourceFromExcel))
  if (semi.length && dup.length) {
    notes.push({
      id: 'semi-ref',
      title: 'Yarı final eşleşme metni belirsiz',
      status: 'warn',
      summary: 'Yarı final satırlarında “38. Maç Galibi” gibi ifadeler, aynı numaralı grup maçlarıyla karışabilir.',
      details: [
        ...semi.map((m) => `Maç ${m.matchNo}: “${m.p1Raw}” – “${m.p2Raw}”`),
        'Bu ifadeler, aynı numaralı çeyrek final maçları olarak yorumlandı (ÇF 1–4).',
      ],
    })
  }
  const empty = snap.matches.filter((m) => m.stage !== 'lig' && (!m.p1Raw || !m.p2Raw))
  if (empty.length) {
    notes.push({
      id: 'empty-ko',
      title: 'Üçüncülük ve final eşleşmeleri boş',
      status: 'info',
      summary: 'Excel’de 3.lük ve final maçlarının oyuncu hücreleri boş bırakılmış.',
      details: [
        ...empty.map((m) => `${m.stageLabel} (Maç ${m.matchNo}, satır ${m.excelRow}): oyuncu bilgisi yok`),
        'Uygulamada standart kural uygulanır: final = yarı final galipleri, 3.lük = yarı final mağlupları. Gerekirse oyuncular elle atanabilir.',
      ],
    })
  }
  const ws: string[] = []
  for (const m of snap.matches)
    for (const raw of [m.p1Raw, m.p2Raw]) if (raw && raw !== raw.trim()) ws.push(`Satır ${m.excelRow}: “${raw}”`)
  for (const r of snap.roster) if (r.nameRaw !== r.name) ws.push(`Oyuncu listesi: “${r.nameRaw}”`)
  if (ws.length) {
    notes.push({
      id: 'whitespace',
      title: 'İsimlerin sonunda boşluk',
      status: 'info',
      summary: 'Bazı isimlerin sonunda fazladan boşluk var; aynı kişinin farklı yazımı gibi görünmemesi için boşluklar kırpıldı.',
      details: ws,
    })
  }
  const dept = new Map(snap.roster.map((r) => [r.name, r.department]))
  const mismatch = new Map<string, Set<string>>()
  for (const m of snap.matches) {
    if (m.stage !== 'lig') continue
    for (const [n, d] of [
      [m.p1, m.d1],
      [m.p2, m.d2],
    ] as const) {
      if (n && d && dept.has(n) && dept.get(n) !== d) {
        mismatch.set(n, new Set([...(mismatch.get(n) ?? []), `${d} (satır ${m.excelRow})`]))
      }
    }
  }
  if (mismatch.size) {
    notes.push({
      id: 'dept',
      title: 'Bölüm yazımı tutarsız',
      status: 'warn',
      summary: 'Fikstürdeki bölüm adı, oyuncu listesindekiyle aynı değil.',
      details: [
        ...[...mismatch.entries()].map(([n, ds]) => `${n}: oyuncu listesinde “${dept.get(n)}”, fikstürde ${[...ds].map((d) => `“${d.split(' (')[0]}”`).filter((v, i, a) => a.indexOf(v) === i).join(', ')} (${ds.size} maç)`),
        'Uygulamada oyuncu listesindeki yazım kullanıldı; Oyuncular sekmesinden değiştirilebilir.',
      ],
    })
  }
  const typo = snap.roster.filter((r) => r.department === 'Ölçüm Sitemleri')
  if (typo.length) {
    notes.push({
      id: 'typo',
      title: 'Olası yazım hatası',
      status: 'info',
      summary: '“Ölçüm Sitemleri” bölüm adı “Ölçüm Sistemleri” olabilir; Excel’deki haliyle bırakıldı.',
      details: typo.map((r) => `${r.name}: “${r.department}”`),
    })
  }
  if (snap.roster.every((r) => !r.department)) {
    notes.push({
      id: 'no-school',
      title: 'Bölüm/Okul bilgisi yok',
      status: 'info',
      summary: 'Öğrenciler sayfasında “Bölüm/Okul” sütunları boş; bu kategoride bölüm bilgisi gösterilmiyor.',
      details: [],
    })
  }
  const first = [...snap.matches].sort((a, b) => a.date.localeCompare(b.date))[0]
  const m = /Başlangıç Tarihi:\s*([^|]+)/.exec(snap.info)
  if (m && first) {
    notes.push({
      id: 'start',
      title: 'Başlangıç tarihi çelişkili',
      status: 'warn',
      summary: `Sayfa başlığında “Başlangıç Tarihi: ${m[1].trim()}” yazıyor, fakat ilk maç ${first.date.split('-').reverse().join('.')} tarihinde; açılış toplantısı ${snap.openingMeeting}.`,
      details: ['Maç tarihleri Excel’deki maç satırlarından aynen alındı; başlık metni değiştirilmedi.'],
    })
  }
  const koTimes = new Map<string, SnapMatch[]>()
  for (const x of snap.matches.filter((x) => x.stage !== 'lig')) {
    const k = `${x.date} ${x.time}`
    koTimes.set(k, [...(koTimes.get(k) ?? []), x])
  }
  for (const [k, v] of koTimes) {
    if (v.length > 1) {
      notes.push({
        id: `parallel-${k}`,
        title: 'Eş zamanlı eleme maçları',
        status: 'info',
        summary: `${v.map((x) => `Maç ${x.matchNo} (${x.console})`).join(' ve ')} aynı anda oynanıyor: ${k.split(' ')[0].split('-').reverse().join('.')} ${k.split(' ').slice(1).join(' ')}.`,
        details: ['Farklı konsollarda olduğu için çakışma değil; diğer yarı final günlerinden farklı bir düzen olduğu için bildirildi.'],
      })
    }
  }
  return notes
}
