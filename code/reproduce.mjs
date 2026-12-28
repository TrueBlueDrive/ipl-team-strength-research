// CricketDream IPL team-strength research, v1.0; original model implementation.
// Input: extracted Cricsheet IPL JSON archive; ODC Attribution License (ODC-BY 1.0).
// https://cricsheet.org/downloads/ | https://opendatacommons.org/licenses/by/1-0/
// node reproduce.mjs <extracted-folder> > ipl-team-strength.csv
// Team-season aggregates only: no original scorecards or personal data redistributed.
//   node scripts/ipl-14-0/aggregate.mjs <folder> > /tmp/ipl-seasons.json
// Same counting rules as scripts/blind-xi/aggregate.mjs. Super Overs are skipped. Also returns league-average rates per
// season, so a player is judged against their own year, and results per team (league stage only).
import fs from 'node:fs'
import path from 'node:path'
const dir = process.argv[2]
if (!dir) throw new Error("Usage: node reproduce.mjs <extracted Cricsheet IPL JSON folder>")
const KINDS = new Set(['bowled', 'caught', 'caught and bowled', 'lbw', 'stumped', 'hit wicket'])
const seasons = {}
let files = 0
for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.json')).sort()) {
  const d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), info = d.info
  if (info.event?.name !== 'Indian Premier League' || info.dates[0] < '2008-01-01' || info.dates[0] > '2026-05-31') continue
  files++
  const y = info.dates[0].slice(0, 4), S = (seasons[y] ??= { teams: {}, runs: 0, balls: 0, wkts: 0, inns1: 0, n1: 0, champion: null, last: '' })
  const reg = info.registry.people, id = n => reg[n] || `name:${n}`
  const T = t => (S.teams[t] ??= { p: {}, w: 0, l: 0, nr: 0 }), team = {}
  const get = n => { const i = id(n), t = team[i]; if (!t) return null; return (T(t).p[i] ??= { n, m: 0, inns: 0, r: 0, b: 0, o: 0, six: 0, pos: Array(12).fill(0), lb: 0, c: 0, w: 0, st: 0 }) }
  for (const [t, list] of Object.entries(info.players)) for (const n of list) { team[id(n)] = t; get(n).m++ }
  const oc = info.outcome, win = oc.winner || oc.eliminator
  if (info.event.stage) { if (/^final$/i.test(info.event.stage) && info.dates[0] >= S.last) { S.champion = win; S.last = info.dates[0] } }
  else for (const t of info.teams) win ? (t === win ? T(t).w++ : T(t).l++) : T(t).nr++
  ;(d.innings || []).forEach((inn, k) => {
    if (inn.super_over) return
    const order = [], out = new Set(); let tot = 0, bb = 0
    const seen = n => { const i = id(n); if (!order.some(x => id(x) === i)) order.push(n) }
    for (const ov of inn.overs || []) for (const b of ov.deliveries) {
      seen(b.batter); seen(b.non_striker)
      const ex = b.extras || {}, bt = get(b.batter), bw = get(b.bowler); tot += b.runs.total
      if (bt) { bt.r += b.runs.batter; if (!ex.wides) bt.b++; if (b.runs.batter === 6 && !b.runs.non_boundary) bt.six++ }
      if (bw) { bw.c += b.runs.batter + (ex.wides || 0) + (ex.noballs || 0); if (!ex.wides && !ex.noballs) { bw.lb++; bb++ } }
      for (const w of b.wickets || []) {
        if (!['retired hurt', 'retired not out'].includes(w.kind)) out.add(w.player_out)
        if (KINDS.has(w.kind) && bw) { bw.w++; S.wkts++ }
        if (w.kind === 'stumped') for (const fl of w.fielders || []) if (fl.name && !fl.substitute) { const q = get(fl.name); if (q) q.st++ }
      }
    }
    order.forEach((n, i) => { const p = get(n); if (p) { p.inns++; p.pos[Math.min(i + 1, 11)]++ } })
    for (const n of out) { const p = get(n); if (p) p.o++ }
    S.runs += tot; S.balls += bb; if (k === 0) { S.inns1 += tot; S.n1++ }
  })
}
// Match the published Perfect 14 draft model, without copying player names or records into the output.
const st = {}, r1 = x => Math.round(x * 10) / 10, slots = 'OOMMMFKABBB'
for (const S of Object.values(seasons)) for (const T of Object.values(S.teams)) for (const [id, p] of Object.entries(T.p)) st[id] = (st[id] || 0) + p.st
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
  return r1(bat+bowl)
}
const rows=[]
for (const [year,S] of Object.entries(seasons)) {
  const lg=S.runs/S.balls
  for (const [team,T] of Object.entries(S.teams)) {
    const p=[]
    for (const [id,a] of Object.entries(T.p)) {
      if(a.m<5) continue
      const at=(lo,hi)=>a.pos.slice(lo,hi+1).reduce((x,v)=>x+v,0)/Math.max(1,a.inns)
      const load=a.lb/a.m, bat=a.inns?(a.r-a.b*lg*.8)/(a.inns+3):0, bowl=a.lb>=12?(a.lb*lg-a.c+8*a.w)/(a.m+3):null
      const bats=a.inns>=3 && at(1,7)>=.5 && a.r/a.inns>=8, bowls=load>=12 && a.lb>=60, some=load>=7 && a.lb>=42
      const pos=[]
      if(bats&&at(1,2)>=.3)pos.push('O');if(bats&&at(3,5)>=.3)pos.push('M');if(bats&&at(5,8)>=.4)pos.push('F')
      if(st[id]>=2 && a.inns>=2)pos.push('K');if(bats&&some&&a.r>=60)pos.push('A');if(bowls)pos.push('B')
      if(!pos.length)pos.push(some||a.lb>a.b?'B':at(1,2)>=.4?'O':at(3,5)>=.4?'M':'F')
      p.push({m:a.m,r:a.r,q:pos.join(''),x:r1(bat),y:bowl===null?null:r1(bowl)})
    }
    p.sort((a,b)=>b.m-a.m||b.r-a.r)
    rows.push({year:+year,team,rating:strengthOf(p),wins:T.w,losses:T.l,nr:T.nr,champion:S.champion===team?1:0,rpo:6*lg,eligible:p.length})
  }
}
rows.sort((a,b)=>b.rating-a.rating||a.year-b.year||a.team.localeCompare(b.team))
const fields=['rank','season','team','model_rating','league_wins','league_losses','league_no_decision','league_win_pct_decided','champion','season_runs_per_over','eligible_players','source','source_license']
const csv=v=>'"'+String(v).replaceAll('"','""')+'"'
console.log(fields.join(','))
rows.forEach((r,i)=>console.log([i+1,r.year,csv(r.team),r.rating.toFixed(1),r.wins,r.losses,r.nr,(r.wins/(r.wins+r.losses)*100).toFixed(2),r.champion,r.rpo.toFixed(4),r.eligible,'https://cricsheet.org/downloads/','https://opendatacommons.org/licenses/by/1-0/'].join(',')))
console.error(`${files} matches; ${rows.length} team-seasons; ${Object.keys(seasons).length} seasons`)
