import { dataId } from './ids'
import type { Node } from './types'

// Machines no longer renewed. They leave the live lists, the map's points,
// the summary and the yearly value, and are kept in the 「留檔」 section; the
// places they were stay lit on the map. Which ones: the bundled snapshot
// (scripts/archive.mjs, frozen while the hub still had their history) plus
// the theme setting 「封存的節點」 (names or #ids, one per line).

export interface ArchivedPing {
  name: string
  avg: number
  loss: number
  best?: number
  worst?: number
}
export interface ArchivedNode {
  id: string
  name: string
  country: string
  group?: string
  remark?: string
  since: string | null // first seen
  until: string | null // last seen
  price?: number
  currency?: string
  billing_cycle?: string
  os?: string
  arch?: string
  virt?: string
  cpu_name?: string
  cpu_cores?: number
  mem_total?: number
  disk_total?: number
  traffic_limit?: number
  total_rx?: number
  total_tx?: number
  ping?: ArchivedPing[]
  lines?: { ct: string | null; cu: string | null; cm: string | null } | null
}
interface ArchiveData {
  generated: string
  nodes: Record<string, ArchivedNode>
}

// `vite build --mode base` (the public release) leaves the deployment's own data out.
const files = import.meta.env.VITE_ATLAS_BASE
  ? {}
  : import.meta.glob<ArchiveData>('../data/archive.json', { eager: true, import: 'default' })
const SNAPSHOT: ArchiveData | null = Object.values(files)[0] ?? null

const parseList = (text: string) =>
  text
    .split('\n')
    .map((l) => l.trim().toLowerCase())
    .filter((l) => l && !l.startsWith('//'))

// A live node as a record, for machines archived only through the setting.
const fromNode = (n: Node): ArchivedNode => ({
  id: n.id,
  name: n.name,
  country: n.country ?? '',
  group: n.group,
  remark: n.public_remark,
  since: null,
  until: n.last_seen_ago != null ? new Date(Date.now() - n.last_seen_ago * 1000).toISOString() : null,
  price: n.price,
  currency: n.currency,
  billing_cycle: n.billing_cycle,
  os: n.os,
  arch: n.arch,
  virt: n.virt,
  cpu_name: n.cpu_name,
  cpu_cores: n.cpu_cores,
  mem_total: n.mem_total,
  disk_total: n.disk_total,
  traffic_limit: n.traffic_limit,
  total_rx: n.total_rx ?? n.metrics?.total_rx,
  total_tx: n.total_tx ?? n.metrics?.total_tx,
})

// Split the hub's nodes into live and archived; snapshot records of nodes the
// hub no longer has are kept too. Archived records come out newest-gone first.
export function splitArchive(nodes: Node[], setting: string): { live: Node[]; archived: ArchivedNode[] } {
  const listed = parseList(setting)
  const snap = SNAPSHOT?.nodes ?? {}
  const isArchived = (n: Node) =>
    !!snap[dataId(n.id)] || listed.includes(`#${n.id}`) || listed.includes(`#${dataId(n.id)}`) || listed.includes(n.name.toLowerCase())
  const live: Node[] = []
  const archived = new Map<string, ArchivedNode>()
  for (const n of nodes) {
    if (!isArchived(n)) live.push(n)
    else archived.set(dataId(n.id), snap[dataId(n.id)] ?? fromNode(n))
  }
  for (const [id, rec] of Object.entries(snap)) if (!archived.has(id)) archived.set(id, rec)
  const gone = (a: ArchivedNode) => (a.until ? Date.parse(a.until) : 0)
  return { live, archived: [...archived.values()].sort((a, b) => gone(b) - gone(a)) }
}

// Days between first and last seen, when both are known.
export const servedDays = (a: ArchivedNode) =>
  a.since && a.until ? Math.max(1, Math.round((Date.parse(a.until) - Date.parse(a.since)) / 864e5)) : null
