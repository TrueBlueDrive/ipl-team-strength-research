// CricketDream IPL model lab: one row per decided league match, for model-lab.py. Source: Cricsheet IPL JSON, ODC-BY 1.0.
// node features.mjs <extracted-folder> > matches.csv
//  rate_*  : each side's p14-1 strength for that season with THIS match left out, so a result never helps to explain itself
//  seen_*  : the same strength with nothing left out, used only to show how much that flatters the rating
//  pre_*   : only what was known before the match: each listed player's earlier IPL matches, and a running team score (Elo)
import fs from 'node:fs'
import path from 'node:path'
const dir = process.argv[2], KINDS = new Set(['bowled','caught','caught and bowled','lbw','stumped','hit wicket']), st = {}, ms = []
for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.json')).sort()) {
  const d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), info = d.info
  if (info.event?.name !== 'Indian Premier League' || info.dates[0] < '2008-01-01' || info.dates[0] > '2026-05-31') continue
  const reg = info.registry.people, id = n => reg[n] || `name:${n}`, team = {}, p = {}; let runs = 0, balls = 0
  for (const [t, l] of Object.entries(info.players)) for (const n of l) { team[id(n)] = t; p[id(n)] = { t, m: 1, inns: 0, r: 0, b: 0, pos: Array(12).fill(0), lb: 0, c: 0, w: 0 } }
  for (const inn of d.innings || []) { if (inn.super_over) continue; const order = []
    for (const ov of inn.overs || []) for (const b of ov.deliveries) { for (const n of [b.batter, b.non_striker]) if (!order.includes(id(n))) order.push(id(n))
      const ex = b.extras || {}, bt = p[id(b.batter)], bw = p[id(b.bowler)]; runs += b.runs.total
      if (bt) { bt.r += b.runs.batter; if (!ex.wides) bt.b++ }
      if (bw) { bw.c += b.runs.batter + (ex.wides || 0) + (ex.noballs || 0); if (!ex.wides && !ex.noballs) { bw.lb++; balls++ } }
      for (const w of b.wickets || []) { if (KINDS.has(w.kind) && bw) bw.w++; if (w.kind === 'stumped') for (const fl of w.fielders || []) if (fl.name && !fl.substitute && p[id(fl.name)]) st[id(fl.name)] = (st[id(fl.name)] || 0) + 1 } }
    order.forEach((i, k) => { if (p[i]) { p[i].inns++; p[i].pos[Math.min(k + 1, 11)]++ } }) }
  ms.push({ y: info.dates[0].slice(0, 4), date: info.dates[0], no: info.event.match_number || 999, teams: info.teams, win: info.outcome.winner || info.outcome.eliminator || null, stage: info.event.stage || '', toss: info.toss.winner, p, runs, balls })
}
ms.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.no - b.no)
const r1 = x => Math.round(x * 10) / 10, slots = 'OOMMMFKABBB'

const natural = (p,s) => p.q.includes(slots[s]), half = v => v > 0 ? v / 2 : v
function values(p,s) {
  const k = slots[s], ok = natural(p,s), bowl = p.y ?? -5
  if (k === 'B') return [0, ok ? bowl : half(bowl)]
  if (k === 'A') return [ok ? p.x : half(p.x), ok ? bowl : half(bowl)]
  return [ok ? p.x : half(p.x), 0]
}
function strengthOf(p) {
  const xi = Array(11).fill(null), left = new Set(p)
  for (let i = 0; i < 11; i++) {
    let best = null
    for (const player of left) for (let s = 0; s < 11; s++) if (!xi[s]) {
      const [a,b] = values(player,s), z = a+b+(natural(player,s)?4:0)
      if (!best || z > best[2]) best = [player,s,z]
    }
    if (!best) break
    xi[best[1]]=best[0]; left.delete(best[0])
  }
  let bat=0, bowl=0, fifth=-5
  xi.forEach((player,s)=>{
    if (!player) return
    const [a,b] = values(player,s); bat+=a; bowl+=b
    if (s<7 && player.y!==null && player.y>fifth) fifth=player.y
  })
  bowl+=fifth
  return {s:bat+bowl,bat,bowl}
}

function strength(list, y, team, skip) {
  const T = {}; let runs = 0, balls = 0
  for (const m of list) { if (m === skip) continue; runs += m.runs; balls += m.balls
    if (m.teams.includes(team)) for (const [i, q] of Object.entries(m.p)) if (q.t === team) { const a = (T[i] ??= { m: 0, inns: 0, r: 0, b: 0, pos: Array(12).fill(0), lb: 0, c: 0, w: 0 }); for (const k of ['m','inns','r','b','lb','c','w']) a[k] += q[k]; q.pos.forEach((v, k) => a.pos[k] += v) } }
  const lg = runs / balls, p = []
  for (const [id, a] of Object.entries(T)) { if (a.m < 5) continue
      const at=(lo,hi)=>a.pos.slice(lo,hi+1).reduce((x,v)=>x+v,0)/Math.max(1,a.inns)
      const load=a.lb/a.m, bat=a.inns?(a.r-a.b*lg*.8)/(a.inns+3):0, bowl=a.lb>=12?(a.lb*lg-a.c+8*a.w)/(a.m+3):null
      const bats=a.inns>=3 && at(1,7)>=.5 && a.r/a.inns>=8, bowls=load>=12 && a.lb>=60, some=load>=7 && a.lb>=42
      const pos=[]
      if(bats&&at(1,2)>=.3)pos.push('O');if(bats&&at(3,5)>=.3)pos.push('M');if(bats&&at(5,8)>=.4)pos.push('F')
      if(st[id]>=2 && a.inns>=2)pos.push('K');if(bats&&some&&a.r>=60)pos.push('A');if(bowls)pos.push('B')
      if(!pos.length)pos.push(some||a.lb>a.b?'B':at(1,2)>=.4?'O':at(3,5)>=.4?'M':'F')
      p.push({m:a.m,r:a.r,q:pos.join(''),x:r1(bat),y:bowl===null?null:r1(bowl)})
    }
  p.sort((a,b)=>b.m-a.m||b.r-a.r); return strengthOf(p)
}
// Same club, new name
const CLUB = { 'Delhi Daredevils': 'Delhi Capitals', 'Kings XI Punjab': 'Punjab Kings', 'Royal Challengers Bangalore': 'Royal Challengers Bengaluru', 'Rising Pune Supergiants': 'Rising Pune Supergiant' }, club = t => CLUB[t] || t
const by = {}; for (const m of ms) (by[m.y] ??= []).push(m)
const elo = {}, hist = {}, D = 0.98, recent = []; let lastY = ''
const show = [], full = {}
for (const m of ms) {
  if (m.y !== lastY) { for (const t in elo) elo[t] = 1500 + (elo[t] - 1500) * 0.6; lastY = m.y }
  const [a, b] = m.teams, L = recent.length ? recent.reduce((s, x) => s + x[0], 0) / recent.reduce((s, x) => s + x[1], 0) : 1.38
  const pre = t => { const bat = [], bowl = []; for (const [i, q] of Object.entries(m.p)) if (q.t === t) { const h = hist[i] || { x: 0, n: 0, y: 0, g: 0, lb: 0 }; bat.push(h.x / (h.n + 5)); if (h.lb >= 24) bowl.push(h.y / (h.g + 5)) } const top = (l, n) => l.sort((x, z) => z - x).slice(0, n).reduce((s, v) => s + v, 0); return [top(bat, 7), top(bowl, 5)] }
  if (!m.stage && m.win) { const A = strength(by[m.y], m.y, a, m), B = strength(by[m.y], m.y, b, m), pa = pre(a), pb = pre(b)
    show.push([m.y, m.date, a, b, m.win === a ? 1 : 0, A.s, B.s, A.bat, B.bat, A.bowl, B.bowl, pa[0], pb[0], pa[1], pb[1], elo[club(a)] ?? 1500, elo[club(b)] ?? 1500, m.toss === a ? 1 : 0, strength(by[m.y], m.y, a, null).s, strength(by[m.y], m.y, b, null).s].map(v => typeof v === 'number' ? +v.toFixed(3) : `"${v}"`)) }
  if (m.win) { const ea = elo[club(a)] ?? 1500, eb = elo[club(b)] ?? 1500, e = 1 / (1 + 10 ** ((eb - ea) / 400)), d = 24 * ((m.win === a ? 1 : 0) - e); elo[club(a)] = ea + d; elo[club(b)] = eb - d }
  for (const [i, q] of Object.entries(m.p)) { const h = (hist[i] ??= { x: 0, n: 0, y: 0, g: 0, lb: 0 }); for (const k in h) h[k] *= D; h.x += q.r - q.b * L * .8; h.n += q.inns ? 1 : 0; h.y += q.lb * L - q.c + 8 * q.w; h.g++; h.lb += q.lb }
  recent.push([m.runs, m.balls]); if (recent.length > 60) recent.shift()
}
for (const y in by) for (const t of new Set(by[y].flatMap(m => m.teams))) full[y + '|' + t] = strength(by[y], y, t, null).s
if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(full))
console.log('season,date,team_a,team_b,a_won,rate_a,rate_b,bat_a,bat_b,bowl_a,bowl_b,pre_bat_a,pre_bat_b,pre_bowl_a,pre_bowl_b,elo_a,elo_b,toss_a,seen_a,seen_b')
for (const r of show) console.log(r.join(','))
