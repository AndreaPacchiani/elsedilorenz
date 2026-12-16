/**
 * Prove delle americane: npm run prova:americane
 * Pezzi scelti, attacchi (entro 1 mm), lista del materiale, pezzi sovrapposti.
 * Solo conti: non serve né il database né un browser.
 */
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { carica } from './carica.mjs'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const app = await carica()
const A = await app.modulo('allestimento.ts')
const D = await app.modulo('modello.ts')
const M = await app.modulo('montaggio.ts')
const C = await app.modulo('americane/catalogo.ts')
const G = await app.modulo('americane/giunti.ts')
const S = await app.modulo('americane/spazio.ts')
const V = await app.modulo('americane/converti.ts')
const T = await app.modulo('americane/tipo.ts')
const N = await app.modulo('americane/suggerimenti.ts')
const F = await app.modulo('americane/forma3d.ts')
const P = await app.modulo('americane/posa.ts')

let bene = 0
const male = []
let gruppo = ''
const titolo = (t) => {
  gruppo = t
  console.log(`\n${t}`)
}
const prova = (nome, vero, dettaglio = '') => {
  if (vero) bene++
  else male.push(`${gruppo} · ${nome}${dettaglio ? ` → ${dettaglio}` : ''}`)
  console.log(`  ${vero ? 'ok   ' : 'ERRORE'} ${nome}${vero ? '' : ` → ${dettaglio}`}`)
}
const uguale = (nome, ho, voglio) => prova(nome, JSON.stringify(ho) === JSON.stringify(voglio), `ho ${JSON.stringify(ho)}, volevo ${JSON.stringify(voglio)}`)
const leggi = (f) => JSON.parse(fs.readFileSync(`prove/dati/${f}`, 'utf8'))

// ---------------------------------------------------------------------
const rad = (g) => (g * Math.PI) / 180
const rif = (id, nome) => ({ id, nome, codice: id })
const vuoto = { voci: [], elementi: [] }
const tipo = (serie, extra = {}) => ({ ...C.conSerie(A.nuovaVoce(vuoto, 'struttura', 'americana'), C.serieVoce(serie)), id: `tipo-${serie.id}`, ...extra })
const F34 = C.SERIE.find((s) => s.id === 'gt-f34')
const F33 = C.SERIE.find((s) => s.id === 'gt-f33')
const quadra = tipo(F34, { giunto: 'angolo' })
const quadraCubi = tipo(F34, { giunto: 'cubo' })
const triangolare = tipo(F33, { giunto: 'angolo' })
const torre = { ...A.nuovaVoce(vuoto, 'struttura', 'torre'), id: 'torre', sigla: 'TR' }
const aMano = { ...A.nuovaVoce(vuoto, 'struttura', 'americana'), id: 'a-mano', giunto: 'angolo', angolo: rif('ang', 'Angolo 2 vie 90°'), cubo: rif('cub', 'Cubo'), pezzi: [3, 2, 1, 0.5].map((l) => ({ articolo: rif(`p${l}`, `Dritto ${l} m`), lunghezza: l, raggio: 0 })) }

/** Lati che partono tutti da un punto, nelle direzioni date (gradi in pianta) */
const stella = (voce, gradi, giro = 0, L = 4) => ({
  ...A.nuovaStruttura(vuoto, voce, [{ x: 0, y: 0 }, { x: 1, y: 0 }], false, 5),
  nodi: [{ x: 0, y: 0 }, ...gradi.map((g) => ({ x: L * Math.cos(rad(g)), y: L * Math.sin(rad(g)) }))],
  lati: gradi.map((_, i) => ({ a: 0, b: i + 1, curva: 0, ...(giro ? { giro } : {}) })),
})
const conTorre = (s, nodo = 0) => ({ ...s, sostegni: [{ id: 't', voce: 'torre', numero: 1, lato: s.lati.findIndex((l) => l.a === nodo || l.b === nodo), t: s.lati.find((l) => l.a === nodo || l.b === nodo).a === nodo ? 0 : 1 }] })
const giunto = (s, voce) => A.giunti(s, voce, [voce, torre])[0]
const codice = (g) => (!g ? 'niente' : g.tipo === 'pezzo' ? g.incastro.pezzo.codice : g.tipo)
const conta = (s, voci) => Object.fromEntries(A.dettaglioStruttura(s, voci).righe.map((r) => [r.articolo.codice || r.articolo.id, r.quantita]).sort())

/** Di quanto sono lontani gli attacchi del pezzo da quelli dei lati: centro, direzione e correnti (metri) */
function erroreAttacchi(s, voce, voci) {
  const serie = C.serieDi(voce)
  let max = 0
  for (const g of A.giunti(s, voce, voci)) {
    if (!g?.incastro) continue
    const i = g.incastro
    g.lati.forEach((l, k) => {
      const via = A.viaLato(s, l.lato, l.capo)
      const a = i.attacchi[i.vie[k]]
      const p = S.applica(i.giro, a.p)
      const capo = S.per(via.d, l.ingombro)
      max = Math.max(max, Math.hypot(...S.meno(p, capo)))
      const suoi = C.correntiIn(serie.sezione, S.applica(i.giro, a.d), S.applica(i.giro, a.su)).map((c) => S.piu(p, c))
      for (const c of C.correntiIn(serie.sezione, via.d, via.su)) max = Math.max(max, Math.min(...suoi.map((q) => Math.hypot(...S.meno(S.piu(capo, c), q)))))
    })
  }
  return max
}

/** Coppie di lati i cui pezzi dritti si toccano (in pianta, 2 mm di agio) */
function sovrapposti(s, voce, voci) {
  const ing = A.ingombri(s, voci)
  const h = voce.larghezza / 2 - 0.002
  const rett = s.lati.map((l, i) => {
    if (l.curva !== 0) return null
    const a = s.nodi[l.a]
    const b = s.nodi[l.b]
    const L = Math.hypot(b.x - a.x, b.y - a.y)
    const u = { x: (b.x - a.x) / L, y: (b.y - a.y) / L }
    const p = (k, o) => ({ x: a.x + u.x * k - u.y * o, y: a.y + u.y * k + u.x * o })
    const [da, al] = [ing.a[i] + 0.002, L - ing.b[i] - 0.002]
    return al > da ? { u, v: [p(da, -h), p(al, -h), p(al, h), p(da, h)] } : null
  })
  let n = 0
  for (let i = 0; i < rett.length; i++)
    for (let j = i + 1; j < rett.length; j++) {
      const [a, b] = [rett[i], rett[j]]
      if (!a || !b) continue
      const assi = [a.u, { x: -a.u.y, y: a.u.x }, b.u, { x: -b.u.y, y: b.u.x }]
      const divisi = assi.some((u) => {
        const [x, y] = [a, b].map((r) => r.v.map((p) => p.x * u.x + p.y * u.y))
        return Math.max(...x) <= Math.min(...y) || Math.max(...y) <= Math.min(...x)
      })
      if (!divisi) n++
    }
  return n
}
const MM = 0.001

// ---------------------------------------------------------------------
titolo('1. Gli errori di prima (con la regola di allora)')
for (const g of [45, 60, 100, 120, 135]) uguale(`due lati a ${g}°: contava un angolo da 90°`, V.giuntiPrima(stella(aMano, [0, g]), aMano, [aMano])[0], 'angolo')
uguale('tre lati a 120°: contava un cubo', V.giuntiPrima(stella(aMano, [0, 120, 240]), aMano, [aMano])[0], 'cubo')
uguale('cinque lati in piano: contava un cubo', V.giuntiPrima(stella(aMano, [0, 72, 144, 216, 288]), aMano, [aMano])[0], 'cubo')

titolo('2. Stessi casi adesso, con il tipo fatto a mano (solo cubo e angolo a 90°)')
for (const g of [45, 60, 100, 120, 135]) {
  const s = stella(aMano, [0, g])
  const r = conta(s, [aMano])
  prova(`${g}°: manca, e nella lista non c’è niente di sbagliato`, codice(giunto(s, aMano)) === 'manca' && !r.ang && !r.cub && A.dettaglioStruttura(s, [aMano]).avvisi.some((a) => a.startsWith(`Manca un angolo a 2 vie da ${g}°`)), JSON.stringify(r))
}
uguale('90°: l’angolo a 2 vie', conta(stella(aMano, [0, 90]), [aMano]).ang, 1)
for (const [n, g] of [['3 vie a 120°', [0, 120, 240]], ['5 vie in piano', [0, 72, 144, 216, 288]]]) uguale(`${n}: manca`, codice(giunto(stella(aMano, g), aMano)), 'manca')

titolo('3. Quadrata F34: il pezzo giusto per ogni nodo')
for (const [g, voglio, k] of [[45, 'F34C19', 0.64994], [60, 'F34C20', 0.74885], [90, 'F34C21', 0.355], [120, 'F34C22', 0.41628], [135, 'F34C23', 0.43994]]) {
  const x = giunto(stella(quadra, [0, g]), quadra)
  uguale(`2 vie a ${g}°`, codice(x), voglio)
  prova(`2 vie a ${g}°: ingombro del suo pezzo`, x.lati.every((l) => Math.abs(l.ingombro - k) < MM), JSON.stringify(x.lati))
}
{
  const s = stella(quadra, [0, 100])
  const d = A.dettaglioStruttura(s, [quadra])
  uguale('2 vie a 100°', codice(giunto(s, quadra)), 'manca')
  uguale('2 vie a 100°: cosa dice', d.avvisi.find((a) => a.startsWith('Manca')), 'Manca un angolo a 2 vie da 100° (punto 1). I più vicini: 90° e 120°')
  prova('2 vie a 100°: solo dritti nella lista', d.righe.every((r) => /Dritto/.test(r.articolo.nome)), JSON.stringify(d.righe))
}
uguale('3 vie a T', codice(giunto(stella(quadra, [0, 90, 180]), quadra)), 'F34T35')
uguale('3 vie a 120°', codice(giunto(stella(quadra, [0, 120, 240]), quadra)), 'manca')
uguale('4 vie a croce', codice(giunto(stella(quadra, [0, 90, 180, 270]), quadra)), 'F34C41')
uguale('3 vie con una torre sotto', codice(giunto(conTorre(stella(quadra, [0, 90])), quadra)), 'F34C30')
uguale('4 vie a T con una torre sotto', codice(giunto(conTorre(stella(quadra, [0, 90, 180])), quadra)), 'F34T40')
uguale('5 vie con una torre sotto', codice(giunto(conTorre(stella(quadra, [0, 90, 180, 270])), quadra)), 'F34C55')
uguale('con i cubi preferiti: cubo a 90°', codice(giunto(stella(quadraCubi, [0, 90]), quadraCubi)), 'F34MULTIBOX')
uguale('con i cubi preferiti: a 120° il cubo non va, angolo', codice(giunto(stella(quadraCubi, [0, 120]), quadraCubi)), 'F34C22')

// salite e vie oltre quelle che la pianta sa disegnare: direttamente sul motore
const via = (g, giro = 0) => {
  const d = [Math.cos(rad(g)), Math.sin(rad(g)), 0]
  return { d, su: giro ? S.attorno(S.SU, d, giro) : S.SU }
}
const su = { d: S.SU, su: null }
const giu = { d: S.GIU, su: null }
const trova = (serie, vie) => G.incastri(C.serieVoce(serie), vie).map((i) => i.pezzo.codice)
uguale('3 vie ad angolo con salita', trova(F34, [via(0), via(90), su]), ['F34C30', 'F34MULTIBOX'])
uguale('6 vie', trova(F34, [via(0), via(90), via(180), via(270), su, giu]), ['F34MULTIBOX'])
uguale('7 vie: niente', trova(F34, [via(0), via(45), via(90), via(180), via(270), su, giu]), [])
{
  const s = { ...C.serieVoce(F34), id: 'con-cerniera', pezzi: [{ id: 'cern', tipo: 'cerniera', codice: 'CERN', nome: 'Cerniera', peso: null, apertura: { da: 70, a: 180, braccio: 0.4 } }] }
  uguale('cerniera: 100° sì, 50° no', [G.incastri(s, [via(0), via(100)]).length, G.incastri(s, [via(0), via(50)]).length], [1, 0])
}

titolo('4. Triangolare F33: conta dove guarda l’apice')
for (const [n, vie, voglio] of [
  ['apice su', [via(0), via(90)], ['F33C21']],
  ['apice giù', [via(0, 180), via(90, 180)], ['F33C21']],
  ['apice dentro', [via(0, -90), via(90, 90)], ['F33C25']],
  ['apice fuori', [via(0, 90), via(90, -90)], ['F33C24']],
  ['uno su e uno giù: nessuno', [via(0), via(90, 180)], []],
  ['angolo con salita, destro e sinistro', [via(0), via(90), su], ['F33C33', 'F33C34']],
  ['angolo con discesa, destro e sinistro', [via(0), via(90), giu], ['F33C31', 'F33C32']],
]) uguale(n, trova(F33, vie), voglio)
{
  // anello quadrato: la sezione girata su tutta la struttura
  const anello = A.nuovaStruttura(vuoto, triangolare, [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 5 }, { x: 0, y: 5 }], true, 5)
  for (const [verso, voglio] of [['su', 'F33C21'], ['giu', 'F33C21'], ['dentro', 'F33C25'], ['fuori', 'F33C24']]) {
    const s = A.giraSezione(anello, verso)
    uguale(`anello con l’apice ${verso}`, [...new Set(A.giunti(s, triangolare, [triangolare]).map(codice))], [voglio])
    uguale(`anello con l’apice ${verso}: si rilegge`, A.versoSezione(s), verso)
    prova(`anello con l’apice ${verso}: attacchi`, erroreAttacchi(s, triangolare, [triangolare]) < MM, String(erroreAttacchi(s, triangolare, [triangolare])))
  }
}

titolo('5. Attacchi entro 1 mm, niente pezzi uno sull’altro')
for (const [nome, voce] of [['F34', quadra], ['F34 cubi', quadraCubi], ['F33', triangolare]])
  for (const gr of [[0, 45], [0, 60], [0, 90], [0, 120], [0, 135], [0, 90, 180], [0, 90, 180, 270], [0, 100], [0, 120, 240], [0, 30]]) {
    const s = stella(voce, gr)
    const e = erroreAttacchi(s, voce, [voce])
    const n = sovrapposti(s, voce, [voce])
    prova(`${nome}, lati a ${gr.join('-')}°`, e < MM && n === 0, `attacchi ${(e * 1000).toFixed(2)} mm, ${n} sovrapposizioni`)
  }

titolo('6. Stessa struttura girata: stesso materiale, stessi ingombri')
const forme = [
  ['anello', [[0, 0], [6, 0], [6, 4], [0, 4]], true],
  ['anello a 120° (esagono)', [0, 60, 120, 180, 240, 300].map((g) => [4 * Math.cos(rad(g)), 4 * Math.sin(rad(g))]), true],
  ['zig-zag a 135°', [[0, 0], [4, 0], [4 + 3 * Math.SQRT1_2, 3 * Math.SQRT1_2], [8 + 3 * Math.SQRT1_2, 3 * Math.SQRT1_2]], false],
]
for (const voce of [quadra, quadraCubi, triangolare])
  for (const [nome, punti, chiusa] of forme) {
    const s0 = M.monta(A.nuovaStruttura(vuoto, voce, punti.map(([x, y]) => ({ x, y })), chiusa, 5), [voce]).struttura
    const foto = (s) => JSON.stringify([conta(s, [voce]), A.ingombri(s, [voce]).a.map((x) => x.toFixed(4)), A.ingombri(s, [voce]).b.map((x) => x.toFixed(4)), A.giunti(s, voce, [voce]).map(codice)])
    for (const g of [30, 90]) prova(`${voce.serie.nome} ${voce.giunto}, ${nome}, girato di ${g}°`, foto(A.ruotaStruttura(s0, g)) === foto(s0), `${foto(s0)} / ${foto(A.ruotaStruttura(s0, g))}`)
    prova(`${voce.serie.nome} ${voce.giunto}, ${nome}: nessun giunto manca e i pezzi tornano`, A.dettaglioStruttura(s0, [voce]).mancanti === 0 && M.eMontata(s0, [voce]), JSON.stringify(A.dettaglioStruttura(s0, [voce]).avvisi))
  }

titolo('7. Scelta: prima i pezzi liberi, poi a mano')
{
  const art = { 'gt-f34-c21': rif('mag-c21', 'Angolo'), 'gt-f34-box': rif('mag-box', 'Cubo') }
  const v = { ...C.conSerie(quadra, C.serieVoce(F34, art)), giunto: 'angolo' }
  const s = stella(v, [0, 90])
  const con = (liberi) => codice(A.giunti(s, v, [v], { liberi: new Map(Object.entries(liberi)) })[0])
  uguale('libero solo il cubo', con({ 'mag-c21': 0, 'mag-box': 4 }), 'F34MULTIBOX')
  uguale('liberi tutti e due: quello preferito', con({ 'mag-c21': 4, 'mag-box': 4 }), 'F34C21')
  const solo = { ...C.conSerie(quadra, C.serieVoce(F34, { 'gt-f34-box': art['gt-f34-box'] })), giunto: 'angolo' }
  uguale('in magazzino c’è solo il cubo', codice(A.giunti(s, solo, [solo])[0]), 'F34MULTIBOX')
  const mano = A.scegliGiunto(s, 0, 'gt-f34-box')
  uguale('scelto a mano', codice(A.giunti(mano, v, [v])[0]), 'F34MULTIBOX')
  uguale('scelto a mano: resta spostando la struttura', codice(A.giunti(A.ruotaStruttura(A.spostaStruttura(mano, 1, 1), 30), v, [v])[0]), 'F34MULTIBOX')
  uguale('scelto a mano ma non va più (120°): quello giusto', codice(A.giunti({ ...mano, nodi: [mano.nodi[0], ...stella(v, [0, 120]).nodi.slice(1)] }, v, [v])[0]), 'F34C22')
  {
    const anello = M.monta(A.nuovaStruttura(vuoto, v, [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 5 }, { x: 0, y: 5 }], true, 5), [v]).struttura
    const r = M.cambiaGiunti(anello, [v], (x) => [0, 1, 2, 3].reduce((q, i) => A.scegliGiunto(q, i, 'gt-f34-box'), x))
    prova('anello passato ai cubi: stessi pezzi dritti, si chiude', r.chiude && M.eMontata(r.struttura, [v]) && JSON.stringify(r.struttura.lati.map((l) => l.pezzi)) === JSON.stringify(anello.lati.map((l) => l.pezzi)), JSON.stringify(r.struttura.lati))
  }
  const riletto = D.leggiDocumento(JSON.parse(JSON.stringify({ versione: 7, voci: [v], elementi: [mano], sfondo: null })))
  uguale('salvato e riaperto', codice(A.giunti(riletto.elementi[0], riletto.voci[0], riletto.voci)[0]), 'F34MULTIBOX')
}

titolo('8. Disegni di prova: prima e dopo la conversione')
{
  const prima = leggi('prima.json')
  leggi('disegni.json').forEach((d, i) => {
    const doc = V.apriDocumento(d.documento)
    let vecchi = 0
    doc.elementi.forEach((s, k) => {
      const p = prima[i].strutture[k]
      const x = A.dettaglioStruttura(s, doc.voci)
      const q = A.misureStruttura(s)
      const righe = x.righe.map((r) => [r.articolo.nome, r.quantita, r.sigla]).sort()
      const stessa = JSON.stringify([s.nodi.map((n) => [n.x, n.y]), s.lati.map((l) => l.curva), [q.larghezza, q.profondita], x.lunghezza, righe]) === JSON.stringify([p.nodi, p.curve, p.misure, p.lunghezza, [...p.righe].sort()])
      const nuovi = x.avvisi.filter((a) => !p.avvisi.includes(a))
      const n = s.nodi.filter((y) => y.giunto && 'vecchio' in y.giunto).length
      vecchi += n
      prova(`${d.nome} · ${p.nome}: forma, misure e lista uguali${n ? `, ${n} giunti segnalati` : ''}`, stessa && p.avvisi.every((a) => x.avvisi.includes(a)) && n > 0 === nuovi.length > 0, JSON.stringify({ righe, prima: p.righe, nuovi }))
      if (n) {
        const r = M.cambiaGiunti(s, doc.voci, V.senzaVecchi)
        const dopo = A.dettaglioStruttura(r.struttura, doc.voci)
        prova(`${d.nome} · ${p.nome}: «Correggi» toglie il pezzo sbagliato`, dopo.mancanti === n && dopo.cubi + dopo.angoli === x.cubi + x.angoli - n, JSON.stringify(dopo.righe.map((y) => [y.articolo.nome, y.quantita])))
      }
      const ancora = V.apriDocumento(JSON.parse(JSON.stringify(doc)))
      if (n) uguale(`${d.nome} · ${p.nome}: salvato e riaperto resta segnalato`, ancora.elementi[k].nodi, s.nodi)
    })
    if (vecchi) console.log(`        (${vecchi} giunti contati male in «${d.nome}»)`)
  })
  // quando i lati cambiano angolo il pezzo di allora non vale più
  const s = { ...stella(aMano, [0, 120]), nodi: stella(aMano, [0, 120]).nodi.map((p, i) => (i ? p : { ...p, giunto: { vecchio: 'angolo', gradi: [120, 240] } })) }
  uguale('vecchio a 120°: si conta ancora', conta(s, [aMano]).ang, 1)
  const mosso = { ...s, nodi: s.nodi.map((p, i) => (i === 2 ? { x: 4 * Math.cos(rad(110)), y: 4 * Math.sin(rad(110)) } : p)) }
  uguale('spostato a 110°: non si conta più', conta(mosso, [aMano]).ang, undefined)
}

titolo('9. Un tipo inventato, aggiunto solo con i dati')
{
  const serie = C.leggiSerie(leggi('inventata.json'))
  prova('si legge', !!serie)
  const v = tipo(serie, { giunto: 'angolo' })
  uguale('72°: il suo angolo', codice(giunto(stella(v, [0, 72]), v)), 'INV-72')
  uguale('90°: non ce l’ha', codice(giunto(stella(v, [0, 90]), v)), 'manca')
  uguale('108°: il suo angolo', codice(giunto(stella(v, [0, 108]), v)), 'INV-108')
  uguale('tre vie a 120°: ce l’ha', codice(giunto(stella(v, [0, 120, 240]), v)), 'INV-Y')
  const penta = M.monta(A.nuovaStruttura(vuoto, v, [0, 72, 144, 216, 288].map((g) => ({ x: 4 * Math.cos(rad(g)), y: 4 * Math.sin(rad(g)) })), true, 5), [v])
  const d = A.dettaglioStruttura(penta.struttura, [v])
  prova('pentagono: 5 angoli suoi, si chiude, attacchi a posto', penta.chiude && d.angoli === 5 && d.mancanti === 0 && erroreAttacchi(penta.struttura, v, [v]) < MM && sovrapposti(penta.struttura, v, [v]) === 0, JSON.stringify([penta.chiude, d.testo, erroreAttacchi(penta.struttura, v, [v])]))
  const riletto = D.leggiDocumento(JSON.parse(JSON.stringify({ versione: 7, voci: [v], elementi: [penta.struttura], sfondo: null })))
  uguale('salvato e riaperto: stesso materiale', conta(riletto.elementi[0], riletto.voci), conta(penta.struttura, [v]))
  uguale('sezione rettangolare: conta anche l’altezza', [riletto.voci[0].larghezza, riletto.voci[0].alto], [0.3, 0.5])
}

titolo('10. Forme pronte e modifiche a caso: i pezzi tornano sempre')
{
  // numeri a caso sempre uguali, così un errore si può rivedere
  let seme = 7
  const caso = () => (seme = (seme * 16807) % 2147483647) / 2147483647
  const voci = [quadra, quadraCubi, triangolare, aMano]
  let provate = 0
  const guai = new Map()
  const guaio = (k) => guai.set(k, (guai.get(k) ?? 0) + 1)
  // un angolo trascinato a mano può restare storto, ma mai più di 1° (a 75 cm dal nodo più mezza sezione: 1,6 cm)
  const controlla = (s, v, tutte, dove, chiude = true, mosso = false) => {
    provate++
    if (chiude && !M.eMontata(s, tutte)) guaio(`${dove}: i pezzi non tornano con le misure`)
    if (A.giunti(s, v, tutte).some((g) => g?.tipo === 'pezzo' && !g.incastro)) guaio(`${dove}: giunto senza pezzo`)
    if (erroreAttacchi(s, v, tutte) > (mosso ? 0.016 : MM)) guaio(`${dove}: attacchi lontani`)
  }
  for (const v of voci)
    for (const forma of Object.keys(A.FORME))
      for (const [L, P] of [[6, 4], [10, 6], [12, 8]]) {
        const info = A.FORME[forma]
        const sostegno = info.sostegni[0] === 'torre' ? torre : null
        const tutte = [v, torre]
        const nome = `${v.serie?.nome ?? 'a mano'} (${v.giunto}) ${forma}`
        const p = A.proposteStruttura({ forma, larghezza: L, profondita: P, quota: 5, americana: v, sostegno, voci: tutte, scorte: null })
        if (!p.length) {
          guaio(`${nome}: nessuna proposta`)
          continue
        }
        let s = p[0].struttura
        let mosso = false
        // con cubi e angoli a mano di misure diverse un traverso può non tornare: era così anche prima
        if (v === aMano && !M.eMontata(s, tutte)) continue
        controlla(s, v, tutte, nome)
        if (A.dettaglioStruttura(s, tutte).mancanti) guaio(`${nome} ${L}×${P}: manca un giunto`)
        if (sovrapposti(s, v, tutte)) guaio(`${nome}: pezzi sovrapposti`)
        for (let k = 0; k < 12; k++) {
          const i = Math.floor(caso() * s.lati.length)
          const q = caso()
          let r
          let cosa
          if (q < 0.3) [cosa, r] = ['cambia pezzo', M.cambiaPezzo(s, tutte, i, 0, { tipo: 'metti', l: [1, 2, 3][Math.floor(caso() * 3)] })]
          else if (q < 0.5) [cosa, r] = ['torre a metà lato', M.aggiungiSostegno(s, tutte, { id: `x${k}`, voce: 'torre', numero: 9, lato: i, t: 0.5 })]
          else if (q < 0.7) [cosa, r] = ['trascina un angolo', M.trascinaNodo(s, tutte, Math.floor(caso() * s.nodi.length), { x: caso() * 12 - 6, y: caso() * 8 - 4 })]
          else if (q < 0.85) [cosa, r] = ['traverso', M.mettiTraverso(s, tutte, { lato: i, t: 0.5 }, { lato: (i + 2) % s.lati.length, t: 0.5 })]
          else [cosa, r] = ['ruota', { struttura: A.ruotaStruttura(s, 30), chiude: true }]
          if ('errore' in r) continue
          mosso ||= cosa === 'trascina un angolo'
          controlla(r.struttura, v, tutte, `${nome}, ${cosa}`, r.chiude, mosso)
          if (r.chiude) s = r.struttura
          // tolta la torre appena messa, l’anello si chiude ancora
          if (cosa === 'torre a metà lato' && r.chiude) {
            const via = M.togliSostegni(s, tutte, new Set([`x${k}`]))
            if (!via.chiude || !M.eMontata(via.struttura, tutte)) guaio(`${nome}, tolta la torre a metà lato: non si chiude`)
          }
          if (cosa === 'torre a metà lato' && !r.chiude) guaio(`${nome}, torre a metà lato: non si chiude`)
        }
      }
  prova(`${provate} strutture controllate`, guai.size === 0, [...guai].map(([k, n]) => `${k} ×${n}`).join('\n           '))
}

titolo('11. Nomi del magazzino: solo suggerimenti')
{
  uguale('«76x50 cm»: due misure, non si indovina', A.sezioneDaNome('Americana 76x50 cm 2 m'), null)
  uguale('«Prolyte H30V 2 m»: la sezione non si sa', A.sezioneDaNome('Prolyte H30V 2 m'), null)
  const art = [rif('F34300', 'Americana quadra 29 cm – 3 m'), rif('F34050', 'Americana quadra 29 cm – 0,5 m'), rif('F34C21', 'Angolo 2 vie 90°'), rif('X1', 'Cubo quadra 29 cm'), rif('T1', 'Americana triangolare 29 cm – 3 m'), rif('F34C210', 'Altro')]
  uguale('F34', Object.fromEntries(Object.entries(N.suggerisci(F34, art)).map(([k, a]) => [k, a.id]).sort()), { 'gt-f34-050': 'F34050', 'gt-f34-300': 'F34300', 'gt-f34-box': 'X1', 'gt-f34-c21': 'F34C21' })
  uguale('F33', Object.fromEntries(Object.entries(N.suggerisci(F33, art)).map(([k, a]) => [k, a.id])), { 'gt-f33-300': 'T1' })
  uguale('il codice del produttore sta nel modello', N.suggerisci(F34, [{ id: 'u1', nome: 'Angolo 2 vie 90°', codice: 'STR-0007', modello: 'F34C21' }]), { 'gt-f34-c21': { id: 'u1', nome: 'Angolo 2 vie 90°', codice: 'STR-0007' } })
  // dal tipo fatto a mano al catalogo e ritorno: le curve che il catalogo non ha restano
  const curvo = { ...aMano, pezzi: [...aMano.pezzi, { articolo: rif('cur', 'Curva R 5 m 45°'), lunghezza: 3.927, raggio: 5 }] }
  const nel = T.usaSerie(curvo, F34, {})
  prova('la curva fuori catalogo resta, con la sua misura', nel.pezzi.some((p) => p.articolo.id === 'cur' && p.raggio === 5 && Math.abs(p.lunghezza - 3.927) < MM))
  uguale('pezzi, cubo e angolo già scelti restano collegati', ['gt-f34-300', 'gt-f34-050', 'gt-f34-box', 'gt-f34-c21'].map((k) => nel.serie.articoli[k]?.id), ['p3', 'p0.5', 'cub', 'ang'])
  uguale('con una triangolare si riparte da capo', Object.keys(T.usaSerie(curvo, F33, {}).serie.articoli), [])
  {
    const piu = T.usaSenza(nel, 'gt-f34-400', true)
    const letto = C.leggiSerieVoce(JSON.parse(JSON.stringify(piu.serie)))
    const len = (v) => v.pezzi.filter((p) => !p.raggio).map((p) => p.lunghezza)
    uguale('un 4 m che non ho si aggiunge ai miei', len(piu), [4, 3, 2, 1, 0.5])
    uguale('salvato e riaperto lo ricorda', letto.scelti, ['gt-f34-400'])
    uguale('resta collegando un altro pezzo', len(T.collega(piu, 'gt-f34-250', rif('p25', 'Dritto 2,5 m'))), [4, 3, 2.5, 2, 1, 0.5])
    uguale('collegato: non è più tra quelli che non ho', T.collega(piu, 'gt-f34-400', rif('p4', 'Dritto 4 m')).serie.scelti, undefined)
    uguale('tolto: torna come prima', len(T.usaSenza(piu, 'gt-f34-400', false)), len(nel))
    const s = M.monta(A.nuovaStruttura(vuoto, piu, [{ x: 0, y: 0 }, { x: 4, y: 0 }], false, 5), [piu]).struttura
    uguale('si conta con il codice del catalogo', A.dettaglioStruttura(s, [piu]).righe.map((r) => [r.articolo.id, r.quantita]), [['catalogo:gt-f34-400', 1]])
  }
  const tolto = T.senzaSerie(nel)
  prova('tornando indietro i pezzi del magazzino ci sono ancora', curvo.pezzi.every((p) => tolto.pezzi.some((q) => q.articolo.id === p.articolo.id)) && !tolto.serie, JSON.stringify(tolto.pezzi))
}

titolo('12. Catalogo: i dati sono scritti bene')
for (const s of C.SERIE) {
  uguale(`${C.nomeSerie(s)}: codici senza doppioni`, new Set(s.pezzi.map((p) => p.id)).size, s.pezzi.length)
  prova(`${C.nomeSerie(s)}: ogni pezzo senza misure è segnato da completare`, s.pezzi.every((p) => !['angolo', 'cubo'].includes(p.tipo) || p.attacchi || p.stato === 'da completare'))
  prova(`${C.nomeSerie(s)}: i tubi stanno dentro le misure`, s.sezione.correnti.every((c) => Math.abs(c.x) + c.diametro / 2 <= s.sezione.larghezza / 2 + MM))
}

titolo('13. 3D: i pezzi combaciano')
/** Ogni estremità deve toccare quella del pezzo dopo, corrente su corrente. Restituisce lo scarto massimo e quante restano libere */
function combacia(r) {
  const tutti = [...r.pezzi, ...r.torri.flatMap((t) => t.pezzi)]
  const capi = tutti.flatMap((p, i) => p.capi.map((c) => ({ ...c, i, sez: p.sezione, punti: p.sezione.correnti.map((q) => F.nella(c, q)) })))
  let scarto = 0
  const libere = []
  for (const c of capi) {
    const vicino = capi.filter((x) => x.i !== c.i && S.scalare(x.d, c.d) < -0.999 && Math.hypot(...S.meno(x.p, c.p)) < 0.03)[0]
    if (!vicino) libere.push({ cosa: tutti[c.i].cosa, p: c.p, d: c.d })
    else for (const q of c.punti) scarto = Math.max(scarto, Math.min(...vicino.punti.map((w) => Math.hypot(...S.meno(w, q)))))
  }
  return { scarto, libere, tutti }
}
/** I correnti disegnati davvero arrivano dove dicono gli attacchi */
function scartoForma(p) {
  const f = p.forma()
  const punte = f.tubi.filter((t) => t.parte === 'corrente').flatMap((t) => [t.punti[0], t.punti[t.punti.length - 1]]).map((q) => S.piu(p.p, S.applica(p.giro, [q[0] * p.scala, q[1], q[2]])))
  return Math.max(...p.capi.flatMap((c) => p.sezione.correnti.map((q) => Math.min(...punte.map((w) => Math.hypot(...S.meno(w, F.nella(c, q))))))))
}
const tornano = (s, voci) => {
  const r = combacia(P.posaStruttura(s, voci))
  return { ...r, forma: Math.max(...r.tutti.map(scartoForma)) }
}
for (const voce of [quadra, triangolare])
  for (const [nome, g] of [['45°', [0, 45]], ['60°', [0, 60]], ['90°', [0, 90]], ['120°', [0, 120]], ['135°', [0, 135]], ['T', [0, 90, 180]], ['croce', [0, 90, 180, 270]], ['3 vie a 120° (manca)', [0, 120, 240]], ['2 vie a 100° (manca)', [0, 100]]]) {
    const s = stella(voce, g)
    const r = tornano(s, [voce])
    prova(`${voce === quadra ? 'F34' : 'F33'} ${nome}: correnti in fila entro 1 mm, libere solo le punte`, r.scarto < MM && r.forma < MM && r.libere.length === g.length, JSON.stringify({ scarto: r.scarto, forma: r.forma, libere: r.libere.length }))
  }
for (const verso of ['su', 'giu', 'dentro', 'fuori']) {
  const s = A.giraSezione(M.monta(A.nuovaStruttura(vuoto, triangolare, [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 0, y: 3 }], true, 5), [triangolare]).struttura, verso)
  const r = tornano(s, [triangolare])
  prova(`F33 ad anello, apice ${verso}: tutto chiuso entro 1 mm`, r.scarto < MM && r.forma < MM && !r.libere.length, JSON.stringify({ scarto: r.scarto, forma: r.forma, libere: r.libere.length }))
}
{
  // la stessa struttura girata: gli stessi pezzi, solo girati
  const s = conTorre(stella(quadra, [0, 90, 180]))
  const chiavi = (g) => P.posaStruttura(A.ruotaStruttura(s, g), [quadra, torre]).pezzi.map((p) => p.chiave)
  const asse = (g) => P.posaStruttura(A.ruotaStruttura(s, g), [quadra, torre]).pezzi.map((p) => S.attorno(p.giro[0], S.SU, g).map((x) => Math.round(x * 1e3) + 0))
  for (const g of [30, 90]) prova(`girata di ${g}°: stessi pezzi, girati con lei`, JSON.stringify(chiavi(g)) === JSON.stringify(chiavi(0)) && JSON.stringify(asse(g)) === JSON.stringify(asse(0)), JSON.stringify([asse(g), asse(0)]))
  const t = P.posaStruttura(A.ruotaStruttura(s, 30), [quadra, torre]).torri[0]
  prova('anche la torre gira con la struttura', Math.abs(Math.abs(S.scalare(t.su, S.attorno([1, 0, 0], S.SU, -30))) - 1) < 1e-6 || Math.abs(S.scalare(t.su, S.attorno([1, 0, 0], S.SU, -30))) < 1e-6, JSON.stringify(t.su))
}
{
  // un lato curvo: i correnti seguono l'arco e continuano dritti nel pezzo dopo
  for (const [verso, curva] of [['da una parte', 1], ['dall’altra', -1]]) {
    const s = { ...A.nuovaStruttura(vuoto, quadra, [{ x: 0, y: 0 }, { x: 6, y: 1 }], false, 5) }
    s.lati = [{ ...s.lati[0], curva }]
    const voce = { ...quadra, pezzi: [...quadra.pezzi, { articolo: rif('c', 'Curvo'), lunghezza: D.lunghezzaLato(s.nodi[0], s.nodi[1], curva) / 3, raggio: 37 / 8 / Math.abs(curva) + Math.abs(curva) / 2 }] }
    const r = combacia(P.posaStruttura(s, [voce]))
    const fine = r.tutti.at(-1).capi[1]
    prova(`curvo ${verso}: ${r.tutti.length} pezzi che combaciano e finiscono sul nodo`, r.tutti.every((p) => p.chiave.startsWith('c|')) && r.tutti.length >= 3 && r.scarto < MM && Math.max(...r.tutti.map(scartoForma)) < MM && Math.hypot(fine.p[0] - 6, fine.p[1] + 1) < MM, JSON.stringify({ n: r.tutti.length, scarto: r.scarto, fine: fine.p }))
  }
}
{
  const guai = []
  let pezzi = 0
  for (const d of leggi('disegni.json')) {
    const doc = V.apriDocumento ? V.apriDocumento(D.leggiDocumento ? D.leggiDocumento(d.doc ?? d.documento ?? d) : d) : d
    for (const s of doc.elementi.filter((e) => e.tipo === 'struttura' && e.lati.length)) {
      const r = P.posaStruttura(s, doc.voci)
      for (const p of [...r.pezzi, ...r.torri.flatMap((t) => t.pezzi)]) {
        pezzi++
        const f = p.forma()
        if (!f.tubi.length || f.tubi.some((t) => t.punti.flat().some((x) => !Number.isFinite(x)))) guai.push(`${s.nome}: ${p.chiave}`)
        if (scartoForma(p) > MM) guai.push(`${s.nome}: ${p.cosa} ${scartoForma(p)}`)
      }
    }
  }
  prova(`disegni di prova: ${pezzi} pezzi con una forma vera`, pezzi > 100 && !guai.length, [...new Set(guai)].slice(0, 8).join('; '))
}
for (const s of C.SERIE)
  for (const p of s.pezzi.filter((x) => x.attacchi)) {
    const f = F.formaGiunto(s.sezione, p.attacchi)
    const [a, b] = F.riquadroForma(f)
    // dal primo tubo si arriva a tutti gli altri: niente pezzi per aria
    const tubi = f.tubi.filter((t) => t.parte !== 'giunzione')
    const tocca = (t, o) => t.punti.some((q) => o.punti.slice(1).some((w, i) => distanzaSegmento(q, o.punti[i], w) < (t.d + o.d) / 2))
    const uniti = new Set([tubi[0]])
    for (const t of uniti) for (const o of tubi) if (!uniti.has(o) && (tocca(t, o) || tocca(o, t))) uniti.add(o)
    const staccati = tubi.filter((t) => !uniti.has(t))
    prova(`${p.codice}: ${a.map((x, i) => Math.round((b[i] - x) * 1000)).join(' × ')} mm, tutto unito`, !staccati.length && b.every((x, i) => Number.isFinite(x - a[i])), `${staccati.length} tubi staccati`)
  }
{
  // la quota è il filo di sotto: l'asse sta dove dice la sezione
  const asse = (v, verso) => Math.round(P.altezze(verso ? A.giraSezione(stella(v, [0]), verso) : stella(v, [0]), v).asse * 1e4) / 1e4
  uguale('altezza dell’asse a quota 5 m: F34, F33 con l’apice su e giù', [asse(quadra), asse(triangolare), asse(triangolare, 'giu')], [5.145, 5.0943, 5.1636])
}
{
  const misure = (codice) => {
    const [a, b] = F.riquadroForma(F.formaGiunto(F34.sezione, F34.pezzi.find((p) => p.codice === codice).attacchi))
    return a.map((x, i) => Math.round((b[i] - x) * 1000))
  }
  uguale('C21: 500 × 500 × 290 mm come sul listino', misure('F34C21'), [500, 500, 290])
  prova('C19: lungo 1 m come sul listino', Math.abs(misure('F34C19')[0] - 1000) <= 5, JSON.stringify(misure('F34C19')))
  uguale('cubo: 290 mm per lato', misure('F34MULTIBOX'), [290, 290, 290])
}
function distanzaSegmento(p, a, b) {
  const v = S.meno(b, a)
  const t = Math.max(0, Math.min(1, S.scalare(S.meno(p, a), v) / S.scalare(v, v)))
  return Math.hypot(...S.meno(p, S.piu(a, S.per(v, t))))
}

await app.chiudi()
console.log(`\n${bene} prove a posto, ${male.length} no`)
if (male.length) console.log(male.map((x) => ` - ${x}`).join('\n'))
console.log('Non provati qui: archi in alto e in basso, cerchio verticale (tappa 3).')
process.exit(male.length ? 1 : 0)
