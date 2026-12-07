import { useState } from 'react'
import { servedDays, type ArchivedNode } from '../lib/archive'
import { bytes, cycle, money } from '../lib/format'
import type { Place } from '../lib/geo'
import { locale, t } from '../lib/i18n'
import { CnLinesChips } from './CnLines'
import { Flag } from './Flag'

// 「留檔」: machines that served and were let go. A quiet, collapsed section
// under the live lists; each record is a card frozen at the day it went dark.

const date = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(locale(), { year: 'numeric', month: 'short', day: 'numeric' }) : '?'

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1">
      <span className="shrink-0 text-[12.5px] text-muted">{label}</span>
      <span className="min-w-0 truncate text-right font-mono text-[13px]">{value || '—'}</span>
    </div>
  )
}

function Record({ a, place }: { a: ArchivedNode; place?: Place }) {
  const days = servedDays(a)
  const price = money(a.price, a.currency)
  const spec = [
    a.cpu_cores ? t('{n} 核', { n: a.cpu_cores }) : '',
    a.mem_total ? bytes(a.mem_total, 1) : '',
    a.disk_total ? bytes(a.disk_total, 0) : '',
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <article className="panel flex flex-col gap-3 p-4">
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="size-2 shrink-0 rounded-full border border-muted/70" />
          <h3 className="truncate text-[16px] font-semibold text-fg/85">{a.name}</h3>
          <Flag code={a.country} className="h-3.5 w-5 opacity-80 grayscale-[35%]" />
        </div>
        <span className="shrink-0 rounded-full border border-line px-2 py-0.5 text-[12px] text-muted">{t('已封存')}</span>
      </header>

      <div className="-mt-1 flex items-baseline justify-between gap-3 font-mono text-[13px]">
        <span className="min-w-0 truncate text-muted">
          {date(a.since)} → {date(a.until)}
        </span>
        {days !== null && <span className="shrink-0 text-fg/80">{t('服役 {n} 天', { n: days })}</span>}
      </div>

      <div className="rounded-lg bg-bg/50 px-3 py-1.5">
        <Fact label={t('地區')} value={[place && place.source !== 'country' ? place.label : '', a.country, a.group].filter(Boolean).join(' · ')} />
        <Fact label={t('規格')} value={spec} />
        <Fact label={t('系統')} value={[a.os?.replace(/ GNU\/Linux| LTS/g, ''), a.virt].filter(Boolean).join(' · ')} />
        <Fact label={t('價格')} value={price ? `${price}${cycle(a.billing_cycle) ? ` / ${cycle(a.billing_cycle)}` : ''}` : t('免費 / 未設定')} />
        <Fact label={t('累計流量')} value={`↑ ${bytes(a.total_tx)}  ↓ ${bytes(a.total_rx)}`} />
      </div>

      {!!a.ping?.length && (
        <div className="flex flex-col gap-1 text-[13px]">
          {a.ping.map((p) => (
            <div key={p.name} className="grid grid-cols-[1fr_auto_auto] items-baseline gap-3">
              <span className="truncate text-muted">{p.name}</span>
              <span className="font-mono tabular-nums">{t('平均 {n} ms', { n: p.avg })}</span>
              <span className={`w-14 text-right font-mono tabular-nums ${p.loss >= 5 ? 'text-bad/80' : 'text-muted'}`}>{p.loss.toFixed(1)}%</span>
            </div>
          ))}
        </div>
      )}

      {a.lines && <CnLinesChips lines={a.lines} />}
      {a.remark && <p className="text-[13px] text-muted">{a.remark}</p>}
    </article>
  )
}

export function Archive({ nodes, places }: { nodes: ArchivedNode[]; places: Map<string, Place> }) {
  const [open, setOpen] = useState(false)
  if (!nodes.length) return null
  return (
    <section className="flex flex-col gap-3">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="panel flex items-center gap-3 px-4 py-3 text-left hover:bg-primary-soft/40"
      >
        <svg viewBox="0 0 16 16" className={`size-4 shrink-0 text-muted transition-transform ${open ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <path d="M6 3.5 10.5 8 6 12.5" />
        </svg>
        <span className="hud text-fg!">{t('留檔')}</span>
        <span className="font-mono text-[12px] text-muted">{nodes.length}</span>
        <span className="ml-auto truncate text-[13px] text-muted">{t('已停止續費的機器，留作紀念')}</span>
      </button>
      {open && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {nodes.map((a) => (
            <Record key={a.id} a={a} place={places.get(a.id)} />
          ))}
        </div>
      )}
    </section>
  )
}
