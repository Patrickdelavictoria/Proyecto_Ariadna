// Dirige una mesa de prueba mientras rodaje.gd saca fotos en Godot. Solo sirve en la demo: entra por /dev/login.
//   Mesa aparte, sin tocar la compartida: ARIADNA_COMPARTIDA=3057 ARIADNA_COMPARTIDA_DB=<ruta>.db node godot/compartida.mjs servidor
//   node mesa.mjs http://localhost:3057 mapa                          fichas del nivel 1, NPC y peleas
//   node mesa.mjs … pide '{"kind":"map","op":"move",…,"rev":"mapa"}'   cualquier petición, como DM (rev: "mapa" o "ficha" se rellenan solos)
//   node mesa.mjs … pelea [2,3] Pudercerdo 2                          jugadores contra criaturas
//   node mesa.mjs … juega 2.5 20                                      juega por todos: segundos entre jugadas y tope; «solo-enemigos» al final para que los jugadores pasen
//   node mesa.mjs … pasea mira .16 1,0,5 0,-1,2                       camina con la ficha de otra cuenta: dx,dy,pasos
const [origen, orden, ...r] = process.argv.slice(2), duerme = (s) => new Promise((f) => setTimeout(f, s * 1000))
const entra = async (q) => (await fetch(origen + '/dev/login?as=' + q, { redirect: 'manual' })).headers.get('set-cookie').split(';')[0]
const pide = async (Cookie, b) => { const x = await fetch(origen + '/api', { method: 'POST', headers: { Cookie, Origin: origen, 'X-Mesa': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(b) }), d = await x.json(); if (!x.ok) throw Error(d.error); return d }
const dm = await entra('patrick&papel=dm'), estado = (b = {}) => pide(dm, { kind: 'state', ...b })

if (orden === 'mapa') {
  const e = await estado({ mapPlace: 1 })
  for (const t of e.map.tokens) if (t.kind !== 'enemy') console.log(t.id, t.kind, t.name, t.x, t.y, t.seat ?? '')
  console.log(e.npcs.map((n) => n.id + ':' + n.name).join(' ')); console.log(e.fights.map((f) => `pelea ${f.id} «${f.name}» ${f.status}`).join('\n'))
}
if (orden === 'pide') {
  const b = JSON.parse(r[0])
  if (b.rev === 'mapa') b.rev = (await estado({ mapPlace: b.place })).map.rev
  if (b.rev === 'ficha') b.rev = (await estado()).sheets[b.player].rev
  await pide(r[1] ? await entra(r[1]) : dm, b); console.log('hecho')
}
if (orden === 'pelea') {
  const c = (await estado()).catalog.creatures.find((x) => x.nombre === r[1])
  const d = await pide(dm, { kind: 'fight', op: 'create', name: 'Prueba', mode: 'tactica', place: 1, players: JSON.parse(r[0]), enemies: [{ creature: c.id, n: +(r[2] ?? 1) }] })
  console.log('pelea', d.fights[0].id, d.fights[0].fighters.map((x) => `${x.name} ${x.pv}/${x.maxPv}`).join(' · '))
}
if (orden === 'juega') for (let i = 0; i < +(r[1] ?? 20); i++, await duerme(+(r[0] ?? 2.5))) {
  const f = (await estado()).fights.find((x) => x.status === 'combat'); if (!f) { console.log('no hay pelea en curso'); break }
  const x = f.fighters.find((y) => y.fid === f.turn), base = { kind: 'fight', fight: f.id, rev: f.rev }, vivos = f.fighters.filter((y) => y.side !== x?.side && !y.dead).map((y) => y.fid)
  const alcanza = (a) => [...(a.targets ?? []), ...(a.reach ?? [])].find((t) => vivos.includes(t)), a = x?.seat && r[2] !== 'solo-enemigos' && x.abilities.find((y) => y.usable && !y.manual && !y.pide && y.lado !== 'yo' && alcanza(y))
  const que = f.pending ? { op: 'dodge', esquivar: false, todos: true } : x.side === 'B' && !x.seat ? { op: 'enemy' } : a ? { op: 'use', ab: a.i, target: alcanza(a), approach: true } : { op: 'end' }
  try { await pide(dm, { ...base, ...que }) } catch (e) { console.log(e.message); await pide(dm, { ...base, op: 'end' }).catch(() => {}) }
  console.log(que.op, x?.name ?? '', a ? a.name : '', '|', f.fighters.map((y) => `${y.name} ${y.pv}${y.dead ? '†' : ''}`).join(' · '))
}
if (orden === 'pasea') {
  const c = await entra(r[0]), e = await pide(c, { kind: 'state' }), yo = e.map.tokens.find((t) => t.mine); let { x, y } = yo
  for (const [dx, dy, n] of r.slice(2).map((t) => t.split(',').map(Number))) for (let i = 0; i < n; i++, await duerme(+r[1])) try { await pide(c, { kind: 'map', op: 'move', token: yo.id, path: [[x + dx, y + dy]], place: e.map.place, mapOnly: true }); x += dx; y += dy } catch { break }
  console.log('llegó a', x, y)
}
