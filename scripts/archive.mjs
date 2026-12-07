#!/usr/bin/env node
// Keep a record of machines that are no longer renewed, for the theme's
// 「留檔」 section: the hub only keeps recent history, so what a machine was
// (where, what, how long, how much traffic, how it pinged) is frozen here.
//
//   node scripts/archive.mjs --ssh <hub alias> 6 7 10    snapshot these hub node ids
//   node scripts/archive.mjs --ssh <hub alias> --refresh  snapshot the archived ones again
//   node scripts/archive.mjs --drop 7                     take one out of the archive
//
// It SSHes into the hub's server and reads monitor.db read-only (sudo), plus
// the hub's own /api/nodes on 127.0.0.1 for traffic totals. The output holds
// no addresses, hostnames or tokens: it ships in your own bundle. Lines to the
// three Chinese carriers are copied from src/data/china-lines.json when there.

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = resolve(root, 'src/data/archive.json')
const LINES = resolve(root, 'src/data/china-lines.json')

const args = process.argv.slice(2)
const opt = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args.splice(i, 2)[1] : undefined
}
const ssh = opt('--ssh')
const db = opt('--db') ?? '/opt/monitor/data/monitor.db'
const port = opt('--port') ?? '28080'
const drop = opt('--drop')
const refresh = args.includes('--refresh')
const ids = args.filter((a) => /^\d+$/.test(a))

const previous = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : { nodes: {} }

function save(data) {
  const text = JSON.stringify(data, null, 1)
  if (/\b\d{1,3}(\.\d{1,3}){3}\b/.test(text)) {
    console.error('refusing to write: output contains an IP address')
    process.exit(1)
  }
  mkdirSync(dirname(OUT), { recursive: true })
  writeFileSync(OUT, text + '\n')
  console.log(`wrote ${Object.keys(data.nodes).length} archived nodes -> src/data/archive.json`)
}

if (drop) {
  delete previous.nodes[drop]
  save(previous)
  process.exit(0)
}

const wanted = refresh ? Object.keys(previous.nodes) : ids
if (!ssh || !wanted.length) {
  console.error('usage: node scripts/archive.mjs --ssh <hub alias> <node id>… | --refresh | --drop <id>')
  process.exit(1)
}

// Runs on the hub's server. Prints one JSON object; only the listed fields.
const PY = `
import json, sqlite3, sys, urllib.request
ids = [int(x) for x in sys.argv[1].split(',')]
c = sqlite3.connect('file:${db}?mode=ro', uri=True)
c.row_factory = sqlite3.Row
keep = ['id','name','country','group_name','public_remark','price','currency','billing_cycle','os','kernel','arch','virt',
        'cpu_name','cpu_cores','mem_total','swap_total','disk_total','traffic_limit','created_at','last_seen']
nodes = {}
for r in c.execute('select * from node where id in (%s)' % ','.join('?' * len(ids)), ids):
    nodes[r['id']] = {k: r[k] for k in keep}
tasks = {r['id']: r['name'] for r in c.execute('select id, name from ping_task')}
for nid in nodes:
    ping = []
    for r in c.execute('select task_id, sum(answered) a, sum(lost) l, sum(latency*answered) s, min(lo) lo, max(hi) hi, min(ts) t0, max(ts) t1 '
                       'from ping_hour where node_id=? group by task_id', (nid,)):
        if r['a']:
            ping.append({'name': tasks.get(r['task_id'], str(r['task_id'])), 'avg': round(r['s'] / r['a']),
                         'loss': round(100 * r['l'] / (r['a'] + r['l']), 1), 'best': r['lo'], 'worst': r['hi'],
                         'from': r['t0'], 'to': r['t1']})
    nodes[nid]['ping'] = ping
try:
    with urllib.request.urlopen('http://127.0.0.1:${port}/api/nodes', timeout=10) as res:
        for n in json.load(res).get('nodes', []):
            if n.get('id') in nodes:
                nodes[n['id']]['total_rx'] = n.get('total_rx') or (n.get('metrics') or {}).get('total_rx')
                nodes[n['id']]['total_tx'] = n.get('total_tx') or (n.get('metrics') or {}).get('total_tx')
except Exception as e:
    print('totals: %s' % e, file=sys.stderr)
print(json.dumps(nodes, ensure_ascii=False))
`

function run(cmd, argv, input) {
  return new Promise((ok, fail) => {
    const p = spawn(cmd, argv, { stdio: ['pipe', 'pipe', 'pipe'] })
    let out = ''
    let err = ''
    p.stdout.on('data', (d) => (out += d))
    p.stderr.on('data', (d) => (err += d))
    p.on('error', fail)
    p.on('close', (code) => (code === 0 ? ok({ out, err }) : fail(new Error(err.trim() || `exit ${code}`))))
    p.stdin.end(input)
  })
}

const { out, err } = await run('ssh', ['-o', 'BatchMode=yes', ssh, `sudo -n python3 - ${wanted.join(',')}`], PY)
if (err.trim()) console.error(err.trim())
const rows = JSON.parse(out)
const lines = existsSync(LINES) ? JSON.parse(readFileSync(LINES, 'utf8')) : null
const iso = (s) => (s ? new Date(s * 1000).toISOString() : null)

const data = { generated: new Date().toISOString(), nodes: { ...previous.nodes } }
for (const id of wanted) {
  const r = rows[id]
  if (!r) {
    console.log(`  #${id}  not on the hub${previous.nodes[id] ? ', keeping the earlier record' : ', skipped'}`)
    continue
  }
  const traced = lines?.nodes[id]
  data.nodes[id] = {
    id,
    name: r.name,
    country: r.country || '',
    group: r.group_name || '',
    remark: r.public_remark || '',
    since: iso(r.created_at),
    until: iso(r.last_seen),
    archived: previous.nodes[id]?.archived ?? new Date().toISOString(),
    price: r.price || 0,
    currency: r.currency || '',
    billing_cycle: r.billing_cycle || '',
    os: r.os || '',
    arch: r.arch || '',
    virt: r.virt || '',
    cpu_name: r.cpu_name || '',
    cpu_cores: r.cpu_cores || 0,
    mem_total: r.mem_total || 0,
    disk_total: r.disk_total || 0,
    traffic_limit: r.traffic_limit || 0,
    total_rx: r.total_rx ?? previous.nodes[id]?.total_rx ?? 0,
    total_tx: r.total_tx ?? previous.nodes[id]?.total_tx ?? 0,
    ping: r.ping.length ? r.ping : (previous.nodes[id]?.ping ?? []),
    lines: traced ? { ct: traced.ct?.line ?? null, cu: traced.cu?.line ?? null, cm: traced.cm?.line ?? null } : (previous.nodes[id]?.lines ?? null),
  }
  const n = data.nodes[id]
  const days = n.since && n.until ? Math.round((Date.parse(n.until) - Date.parse(n.since)) / 864e5) : '?'
  console.log(`  #${id}  ${n.name}  ${n.since?.slice(0, 10)} → ${n.until?.slice(0, 10)} (${days} d)  ${n.ping.map((p) => `${p.name} ${p.avg} ms`).join(', ')}`)
}
save(data)
