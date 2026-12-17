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
const Q = await app.modulo('americane/quote.ts')
const X = await app.modulo('americane/scontri.ts')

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
  const asse = (v, verso) => Math.round(Q.profilo(verso ? A.giraSezione(stella(v, [0]), verso) : stella(v, [0]), v).base * 1e4) / 1e4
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

titolo('14. In altezza: montanti, pendenze, archi')
const H = await app.modulo('inAltezza.ts')
const Z = await app.modulo('americane/sezioni.ts')
const tuttiIPezzi = (serie, extra) => ({ ...C.conSerie(A.nuovaVoce(vuoto, 'struttura', 'americana'), C.serieVoce(serie, {}, serie.pezzi.map((p) => p.id))), id: `tutto-${serie.id}`, giunto: 'angolo', ...extra })
const F34c = tuttiIPezzi(F34)
const F33c = tuttiIPezzi(F33)
const forma = (voce, nodi, lati, quota = 0) => ({ ...A.nuovaStruttura(vuoto, voce, [{ x: 0, y: 0 }, { x: 1, y: 0 }], false, quota), nodi, lati: lati.map(([a, b, curva = 0, piano = 0, giro = 0]) => ({ a, b, curva, ...(piano ? { piano } : {}), ...(giro ? { giro } : {}) })) })
const codici = (s, voce) => A.giunti(s, voce, [voce, torre]).map(codice)
/** tutto quello che deve tornare in una struttura montata, in una riga */
const controllaAlta = (nome, s, voce, libere, altro = () => '') => {
  const voci = [voce, torre]
  const r = tornano(s, voci)
  const z = r.tutti.flatMap((p) => p.forma().tubi.flatMap((t) => t.punti.map((q) => p.p[2] + S.applica(p.giro, [q[0] * p.scala, q[1], q[2]])[2])))
  const extra = altro(s)
  prova(nome, r.scarto < MM && r.forma < MM && r.libere.length === libere && erroreAttacchi(s, voce, voci) < MM && M.eMontata(s, voci) && Math.min(...z) > -0.002 && !extra, JSON.stringify({ scarto: r.scarto, forma: r.forma, libere: r.libere, attacchi: erroreAttacchi(s, voce, voci), montata: M.eMontata(s, voci), minimo: Math.min(...z), extra }))
}
const inPiedi = (voce, altezza = 4, largo = 6) => M.monta(forma(voce, [{ x: 0, y: 0 }, { x: 0, y: 0, z: altezza }, { x: largo, y: 0, z: altezza }, { x: largo, y: 0 }], [[0, 1], [1, 2], [2, 3]]), [voce]).struttura
{
  const p = inPiedi(F34c)
  controllaAlta('F34 portale in piedi: due angoli da 90°, appoggiato a terra', p, F34c, 2, (s) => (codici(s, F34c).join() === 'niente,F34C21,F34C21,niente' && s.quota === 0 ? '' : codici(s, F34c).join()))
  const t = inPiedi(F33c)
  controllaAlta('F33 portale con l’apice in fuori', t, F33c, 2, (s) => (codici(s, F33c).includes('manca') ? codici(s, F33c).join() : ''))
  const a = inPiedi(aMano)
  controllaAlta('tipo fatto a mano: portale con i suoi angoli', a, aMano, 2)
  // 3 vie ad angolo con salita: un cubo di quattro montanti e due anelli
  const q = [[0, 0], [4, 0], [4, 3], [0, 3]]
  const gabbia = M.monta(forma(F34c, [...q.map(([x, y]) => ({ x, y })), ...q.map(([x, y]) => ({ x, y, z: 3 }))], [...[0, 1, 2, 3].flatMap((i) => [[i, (i + 1) % 4], [i + 4, ((i + 1) % 4) + 4]]), ...[0, 1, 2, 3].map((i) => [i, i + 4])]), [F34c])
  prova('gabbia: si chiude', gabbia.chiude)
  controllaAlta('gabbia: 8 angoli a 3 vie con salita o discesa, tutto chiuso', gabbia.struttura, F34c, 0, (s) => (new Set(codici(s, F34c)).size === 1 && codici(s, F34c)[0] !== 'manca' ? '' : codici(s, F34c).join()))
  for (const [voce, s, n] of [[F34c, p, 'portale'], [F34c, gabbia.struttura, 'gabbia'], [F33c, t, 'portale F33']])
    for (const g of [30, 90]) {
      const r = A.ruotaStruttura(s, g)
      const chiavi = (x) => P.posaStruttura(x, [voce]).pezzi.map((k) => k.chiave).sort().join()
      prova(`${n} girato di ${g}°: stesso materiale, stessi pezzi nel 3D`, JSON.stringify(conta(r, [voce])) === JSON.stringify(conta(s, [voce])) && chiavi(r) === chiavi(s) && combacia(P.posaStruttura(r, [voce])).scarto < MM)
    }
}
{
  // archi: mezzo cerchio sui montanti, ribassato appeso, in basso, inclinato; con i curvi veri
  const R = 3.855
  const tondo = forma(F34c, [{ x: 0, y: 0 }, { x: 0, y: 0, z: 3 }, { x: 2 * R, y: 0, z: 3 }, { x: 2 * R, y: 0 }], [[0, 1], [1, 2, R, 90], [2, 3]])
  tondo.lati = tondo.lati.map((l) => (l.curva ? l : { ...l, pezzi: [3] }))
  controllaAlta('arco in alto sui montanti: 4 curvi da 45°, senza giunti in mezzo', tondo, F34c, 2, (s) => (conta(s, [F34c])['F34R40-45'] === 4 && codici(s, F34c).every((x) => x === 'niente') ? '' : JSON.stringify(conta(s, [F34c]))))
  const r = 5.855
  const [c, f] = [r, r * (1 - Math.cos(Math.PI / 6))]
  for (const [nome, piano, segno] of [['in alto', 90, 1], ['in basso', -90, -1], ['inclinato di 40°', 40, 0], ['in piano', 0, 0]]) {
    const s = forma(F34c, [{ x: 0, y: 0 }, { x: c, y: 0 }], [[0, 1, f, piano]], 5)
    const asse = A.latiStruttura(s)[0]
    const colmo = asse.p(0.5)
    const atteso = [0, Math.cos(rad(piano)) * -f, Math.sin(rad(piano)) * f]
    controllaAlta(`arco ${nome}: 2 curvi da 30°, il colmo dove deve stare`, s, F34c, 2, () => (Math.hypot(colmo[0] - c / 2, colmo[1] - atteso[1], colmo[2] - atteso[2]) < MM && conta(s, [F34c])['F34R60-30'] === 2 ? '' : JSON.stringify([colmo, conta(s, [F34c])])))
    if (segno) {
      const t = P.posaStruttura(s, [F34c])
      const z = t.pezzi.flatMap((p) => p.forma().tubi.filter((x) => x.parte === 'corrente').flatMap((x) => x.punti.map((q) => p.p[2] + S.applica(p.giro, q)[2])))
      const q = Q.profilo(s, F34c)
      prova(`arco ${nome}: l’altezza scritta è quella dei tubi`, Math.abs((segno > 0 ? Math.max(...z) + 0.025 - q.cima : Math.min(...z) - 0.025 - q.fondo)) < 0.004, JSON.stringify([Math.min(...z), Math.max(...z), q.cima, q.fondo]))
    }
  }
  // cerchio in piedi: quattro quarti
  const k = [0, 1, 2, 3].map((q) => ({ x: 5 + 2.855 * Math.sin((q * Math.PI) / 2), y: 0, z: 2.855 - 2.855 * Math.cos((q * Math.PI) / 2) }))
  const cerchio = D.leggiDocumento({ versione: 7, voci: [F34c], elementi: [forma(F34c, k, [[0, 1, 2.855 * (1 - Math.SQRT1_2), -90], [1, 2, 2.855 * (1 - Math.SQRT1_2), 90], [2, 3, 2.855 * (1 - Math.SQRT1_2), 90], [3, 0, 2.855 * (1 - Math.SQRT1_2), -90]])], sfondo: null }).elementi[0]
  controllaAlta('cerchio in piedi: 8 curvi da 45°, chiuso, tocca terra', cerchio, F34c, 0, (s) => (conta(s, [F34c])['F34R30-45'] === 8 ? '' : JSON.stringify(conta(s, [F34c]))))
  uguale('cerchio in piedi: visto da sopra è una linea', [A.misureStruttura(cerchio).larghezza.toFixed(2), A.misureStruttura(cerchio).profondita.toFixed(2)], ['5.71', '0.00'])
  for (const g of [30, 90]) uguale(`cerchio girato di ${g}°: stessi pezzi`, P.posaStruttura(A.ruotaStruttura(cerchio, g), [F34c]).pezzi.map((p) => p.chiave), P.posaStruttura(cerchio, [F34c]).pezzi.map((p) => p.chiave))
  // un arco diviso in due resta lo stesso arco
  const meta = A.spezzaLato(tondo, 1).struttura
  const voci = [F34c]
  prova('arco diviso a metà: stessi pezzi e stessa forma', JSON.stringify(conta(meta, voci)) === JSON.stringify(conta(tondo, voci)) && combacia(P.posaStruttura(meta, voci)).scarto < MM && Math.abs(Q.profilo(meta, F34c).cima - Q.profilo(tondo, F34c).cima) < MM, JSON.stringify(conta(meta, voci)))
  // il raggio che non esiste
  const strano = forma(F34c, [{ x: 0, y: 0 }, { x: 8, y: 0 }], [[0, 1, 1.5, 90]], 5)
  prova('raggio che non esiste: nessun curvo inventato nella lista', !Object.keys(conta(strano, voci)).length && !H.arcoEsatto(strano, voci, 0))
  const pr = H.proposteArco(strano, voci, 0)
  prova('raggio che non esiste: propone i più vicini e i dritti con gli angoli, dicendo cosa cambia', pr.filter((x) => x.tipo === 'curvi').length >= 2 && pr.some((x) => x.tipo === 'dritti') && pr.every((x) => x.cambia.length), JSON.stringify(pr.map((x) => [x.titolo, x.cambia])))
  for (const x of pr) controllaAlta(`proposta «${x.titolo}»: si monta davvero`, x.struttura, F34c, 2, (s) => (x.tipo === 'curvi' && !H.arcoEsatto(s, voci, 0) ? 'non esatto' : codici(s, F34c).includes('manca') ? 'manca' : ''))
  const suGambe = H.proposteArco({ ...tondo, nodi: tondo.nodi.map((p, i) => (i > 1 ? { ...p, x: 8 } : p)), lati: tondo.lati.map((l) => (l.curva ? { ...l, curva: 4 } : l)) }, voci, 1)
  for (const x of suGambe) controllaAlta(`arco largo 8 m sui montanti, «${x.titolo}»: i montanti restano dritti`, x.struttura, F34c, 2, (s) => (s.quota === 0 && codici(s, F34c).every((c) => c !== 'manca') ? '' : 'manca'))
  // un curvo solo non si ha: si dice quale manca al tipo
  const senza = { ...C.conSerie(A.nuovaVoce(vuoto, 'struttura', 'americana'), C.serieVoce(F34, Object.fromEntries(F34.pezzi.filter((p) => p.tipo === 'dritto').map((p) => [p.id, rif(p.id, p.nome)])))), id: 'senza-curvi', giunto: 'angolo' }
  const p2 = H.proposteArco({ ...strano, voce: senza.id }, [senza], 0).filter((x) => x.tipo === 'curvi')
  prova('curvi che in magazzino non ci sono: lo dice', p2.length > 0 && p2.every((x) => x.daAggiungere.length), JSON.stringify(p2.map((x) => x.daAggiungere)))
}
{
  // pendenze
  const ring = M.monta(forma(F34c, [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 4 }, { x: 0, y: 4 }], [[0, 1], [1, 2], [2, 3], [3, 0]], 5), [F34c]).struttura
  const prima = conta(ring, [F34c])
  for (const g of [5, 15, 40]) {
    const s = H.conPendenza(A.ruotaStruttura(ring, 20), [F34c], g, { x: Math.cos(rad(20)), y: Math.sin(rad(20)) })
    controllaAlta(`anello inclinato di ${g}°: stessi pezzi, angoli a posto`, s, F34c, 0, () => (JSON.stringify(conta(s, [F34c])) === JSON.stringify(prima) && Math.abs(Z.pendenza(s).gradi - g) < 0.01 && Math.abs(Q.profilo(s, F34c).fondo - 5) < 0.02 ? '' : JSON.stringify([conta(s, [F34c]), Z.pendenza(s)])))
  }
  const giu = H.conPendenza(H.conPendenza(ring, [F34c], 25, { x: 0, y: 1 }), [F34c], 0, { x: 0, y: 1 })
  prova('rimesso in piano: torna com’era', A.ePiatta(giu) && JSON.stringify(conta(giu, [F34c])) === JSON.stringify(prima) && giu.lati.every((l) => !l.giro && !l.piano))
  const falda = H.alzaNodi(ring, [F34c], [1, 2], 6.5)
  controllaAlta('anello alzato da una parte: una falda, con i pezzi veri', falda.struttura, F34c, 0, (s) => (falda.chiude && codici(s, F34c).every((c) => c === 'F34C21') && Math.abs(H.altezzaNodo(s, [F34c], 1) - 6.5) < 0.1 && H.altezzaNodo(s, [F34c], 0) === 5 ? '' : JSON.stringify([codici(s, F34c), H.altezzaNodo(s, [F34c], 1)])))
  const storto = H.alzaNodi(ring, [F34c], [1], 6.5).struttura
  prova('alzato un angolo solo: non c’è pezzo che vada, lo dice', codici(storto, F34c).includes('manca') && !Object.keys(conta(storto, [F34c])).some((k) => k.startsWith('F34C') && conta(storto, [F34c])[k] > codici(storto, F34c).filter((c) => c === k).length))
  // due tratti in linea con la sezione girata diversamente non si attaccano
  const t2 = forma(F33c, [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 6, y: 0 }], [[0, 1], [1, 2, 0, 0, 180]], 5)
  uguale('in linea ma con l’apice girato: manca', codici(t2, F33c)[1], 'manca')
}
{
  // quello che è appeso segue l'altezza del punto
  const luce = { ...A.nuovaVoce(vuoto, 'luci'), id: 'luce' }
  const motore = { ...A.nuovaVoce(vuoto, 'struttura', 'motore'), id: 'mot' }
  const R = 5.855
  const arco = { ...forma(F34c, [{ x: 0, y: 0 }, { x: R, y: 0 }], [[0, 1, R * (1 - Math.cos(Math.PI / 6)), 90]], 4), sostegni: [0, 0.5, 1].map((t, i) => ({ id: `m${i}`, voce: 'mot', numero: i + 1, lato: 0, t })) }
  let doc = { voci: [F34c, luce, motore, torre], elementi: [arco], sfondo: null }
  const app = [0.1, 1.2, 2.9, 4.4, 5.7].map((x, i) => A.posaApparecchio(doc, A.nuovoApparecchio(luce, { x, y: 0.3 }, i + 1, 0), { x, y: 0.3 }, arco))
  const giusta = (d, s) => A.appesiA(d, s).every((a) => {
    const q = A.puntoPiuVicino(s, a)
    return Math.abs(a.quota + a.alto - Q.profilo(s, F34c).sotto(q.lato, q.t)) < 0.012
  })
  doc = { ...doc, elementi: [arco, ...app] }
  prova('luci appese a un arco: ognuna all’altezza del suo punto', A.appesiA(doc, arco).length === 5 && giusta(doc, arco) && app[2].quota > app[0].quota + 0.5, JSON.stringify(app.map((a) => a.quota)))
  const alto = { ...arco, quota: 6 }
  const d2 = A.trasforma(doc, arco, alto)
  prova('alzando l’arco salgono con lui', A.appesiA(d2, alto).length === 5 && giusta(d2, alto))
  const girato = A.ruotaStruttura(arco, 35)
  const d3 = A.trasforma(doc, arco, girato)
  prova('girandolo restano appese', A.appesiA(d3, girato).length === 5 && giusta(d3, girato))
  const incl = H.conPendenza({ ...forma(F34c, [{ x: 0, y: 0 }, { x: 6, y: 0 }], [[0, 1]], 5) }, [F34c], 12, { x: 1, y: 0 })
  const due = { ...doc, elementi: [incl, A.posaApparecchio({ ...doc, elementi: [incl] }, app[0], { x: 1, y: 0 }, incl), A.posaApparecchio({ ...doc, elementi: [incl] }, { ...app[1], id: 'b' }, { x: 5, y: 0 }, incl)] }
  prova('su un’americana in pendenza: quella più su è più alta', A.appesiA(due, incl).length === 2 && due.elementi[2].quota - due.elementi[1].quota > 0.7, JSON.stringify(due.elementi.slice(1).map((a) => a.quota)))
  // torri: ognuna alta quanto il suo punto, fatta dei suoi pezzi
  const torreP = { ...torre, pezzi: [3, 2, 1, 0.5].map((l) => ({ articolo: rif(`t${l}`, `Torre ${l} m`), lunghezza: l, raggio: 0 })) }
  const base = M.monta({ ...forma(F34c, [{ x: 0, y: 0 }, { x: 5, y: 0 }], [[0, 1]], 4), sostegni: [{ id: 't1', voce: 'torre', numero: 1, lato: 0, t: 0 }, { id: 't2', voce: 'torre', numero: 2, lato: 0, t: 1 }] }, [F34c, torreP]).struttura
  const cime = (s) => s.sostegni.map((x) => A.cimaTorre(s, [F34c, torreP], x))
  const posata = P.posaStruttura(base, [F34c, torreP])
  prova('sotto un angolo con la gamba la torre arriva dove comincia la gamba', cime(base).every((c) => Math.abs(c - posata.torri[0].cima) < MM) && posata.torri.every((t) => t.pezzi.length > 0) && cime(base)[0] <= 4.0001, JSON.stringify(cime(base)))
  const giuste = A.conTorri(base, 'torre', [3, 1], cime(base)[0])
  prova('scelti i pezzi della torre, l’americana ci poggia sopra', combacia(P.posaStruttura(giuste, [F34c, torreP])).scarto < MM && Math.abs(cime(giuste)[0] - 4) < MM, JSON.stringify([giuste.quota, cime(giuste)]))
  const storta = H.alzaNodi(base, [F34c, torreP], [1], 5).struttura
  uguale('torri sotto un’americana in pendenza: due altezze, e il giunto che manca', [A.dettaglioStruttura(storta, [F34c, torreP]).sostegni.map((x) => Math.round(x.cima)), codici({ ...storta }, F34c).every((c) => c !== 'niente')], [[4, 5], true])
}
{
  // il tipo inventato va anche in altezza, senza toccare il codice
  const v = tipo(C.leggiSerie(leggi('inventata.json')), { giunto: 'angolo' })
  const [c, s1] = [Math.cos(rad(72)), Math.sin(rad(72))]
  const s = M.monta(forma(v, [{ x: 0, y: 0 }, { x: 4 * c, y: 0, z: 4 * s1 }, { x: 4 * c + 4 * Math.cos(rad(-36)), y: 0, z: 4 * s1 + 4 * Math.sin(rad(-36)) }], [[0, 1, 0, 0, 90], [1, 2, 0, 0, 90]]), [v]).struttura
  const g = A.giunti(s, v, [v])[1]
  prova('tipo inventato in piedi: usa il suo angolo', ['INV-72', 'INV-108'].includes(codice(g)) && erroreAttacchi(s, v, [v]) < MM, codice(g) + ' ' + g?.testo + ' ' + g?.vicini)
  const incl = H.conPendenza(M.monta(A.nuovaStruttura(vuoto, v, [0, 72, 144, 216, 288].map((q) => ({ x: 4 * Math.cos(rad(q)), y: 4 * Math.sin(rad(q)) })), true, 5), [v]).struttura, [v], 20, { x: 0, y: -1 })
  prova('tipo inventato: il pentagono inclinato tiene i suoi 5 angoli', A.dettaglioStruttura(incl, [v]).angoli === 5 && combacia(P.posaStruttura(incl, [v])).scarto < MM)
}
{
  // salvato e riaperto: le altezze e gli archi restano
  const s = forma(F34c, [{ x: 0, y: 0 }, { x: 0, y: 0, z: 3 }, { x: 7.71, y: 0, z: 3 }], [[0, 1], [1, 2, 3.855, 90]])
  const r = D.leggiDocumento(JSON.parse(JSON.stringify({ versione: 7, voci: [F34c], elementi: [s], sfondo: null }))).elementi[0]
  uguale('salvato e riaperto: altezze e archi restano', [r.nodi, r.lati], [s.nodi, s.lati])
  const piano = D.leggiDocumento({ versione: 6, voci: [quadra], elementi: [forma(quadra, [{ x: 0, y: 0 }, { x: 3, y: 0 }], [[0, 1]], 5)], sfondo: null }).elementi[0]
  prova('i disegni di prima restano in piano', A.ePiatta(piano) && !('z' in piano.nodi[0]) && !('piano' in piano.lati[0]))
}
{
  // trascinamenti a caso nella vista di lato: i pezzi tornano sempre e niente finisce sotto terra
  let seme = 11
  const caso = () => (seme = (seme * 16807) % 2147483647) / 2147483647
  const guai = new Map()
  const guaio = (k) => guai.set(k, (guai.get(k) ?? 0) + 1)
  let provate = 0
  for (const v of [F34c, F33c, aMano])
    for (let giro = 0; giro < 40; giro++) {
      let s = giro % 2 ? inPiedi(v, 2 + Math.floor(caso() * 5), 3 + Math.floor(caso() * 8)) : M.monta(forma(v, [{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 4 }, { x: 0, y: 4 }], [[0, 1], [1, 2], [2, 3], [3, 0]], 5), [v]).struttura
      for (let k = 0; k < 4; k++) {
        const n = Math.floor(caso() * s.nodi.length)
        const r = M.muoviNodi(s, [v], [n], { x: (caso() - 0.5) * 3, y: 0, z: (caso() - 0.5) * 3 }, caso() < 0.3)
        provate++
        s = r.struttura
        if (r.chiude && !M.eMontata(s, [v])) guaio('i pezzi non tornano')
        if (!(s.quota >= 0) || s.nodi.some((p) => !Number.isFinite(p.x + p.y + (p.z ?? 0)) || (p.z ?? 0) < -1e-9)) guaio('altezze sbagliate')
        if (Math.min(...s.nodi.map((p) => p.z ?? 0)) !== 0) guaio('il più basso non è a zero')
        const d = A.dettaglioStruttura(s, [v])
        if (A.giunti(s, v, [v]).some((g) => g?.tipo === 'pezzo' && !g.incastro)) guaio('giunto senza pezzo')
        if (!d.testo || erroreAttacchi(s, v, [v]) > 0.016) guaio('attacchi lontani')
        if (P.posaStruttura(s, [v]).pezzi.some((p) => p.p.some((x) => !Number.isFinite(x)))) guaio('3D senza posto')
      }
    }
  prova(`${provate} trascinamenti a caso in altezza`, !guai.size, JSON.stringify([...guai]))
}

titolo('15. Vista di lato: si scrive, si trascina, si aggancia')
const W = await app.modulo('vistaDiLato.ts')
const K = await app.modulo('inAltezza.ts')
const anello = (quota = 5) => M.monta(forma(F34c, [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 4 }, { x: 0, y: 4 }], [[0, 1], [1, 2], [2, 3], [3, 0]], quota), [F34c]).struttura
{
  // altezze scritte: precise, con gli stessi pezzi
  const dritta = M.monta(forma(F34c, [{ x: 0, y: 0 }, { x: 8, y: 0 }], [[0, 1]], 5), [F34c]).struttura
  for (const h of [5.5, 7, 9]) {
    const s = K.alzaNodi(dritta, [F34c], [1], h).struttura
    prova(`americana da 8 m con un capo a ${h} m: altezza precisa, stessi pezzi`, Math.abs(K.altezzaNodo(s, [F34c], 1) - h) < MM && K.altezzaNodo(s, [F34c], 0) === 5 && JSON.stringify(conta(s, [F34c])) === JSON.stringify(conta(dritta, [F34c])), JSON.stringify([s.quota, s.nodi, conta(s, [F34c])]))
  }
  const r = K.alzaNodi(anello(), [F34c], K.saleCon(K.alzaNodi(anello(), [F34c], [1, 2], 6).struttura, 1), 7)
  prova('anello con un lato a 7 m: altezza precisa, stessi pezzi, si chiude', r.chiude && Math.abs(K.altezzaNodo(r.struttura, [F34c], 1) - 7) < MM && Math.abs(K.altezzaNodo(r.struttura, [F34c], 2) - 7) < MM && JSON.stringify(conta(r.struttura, [F34c])) === JSON.stringify(conta(anello(), [F34c])), JSON.stringify([r.chiude, r.struttura.nodi]))
  uguale('anello in piano: un angolo da solo non sale; inclinato sale il suo lato', [K.saleCon(anello(), 1), K.saleCon(r.struttura, 1), K.nomePunti([1, 2])], [null, [1, 2], 'punti 2 e 3'])
  uguale('portale: la traversa resta in piano, i piedi da soli', [K.saleCon(inPiedi(F34c), 1), K.saleCon(inPiedi(F34c), 0)], [[1, 2], [0]])
  // la quota scritta non cambia di qualche millimetro quando si alza un altro punto
  const colmo = A.spezzaLato(dritta, 0).struttura
  uguale('alzando il colmo la quota scritta resta 5', M.muoviNodi(colmo, [F34c], [2], { x: 0, y: 0, z: 1.7 }).struttura.quota, 5)
}
{
  // portale e arco sui montanti: tirando un angolo restano a squadra, con i piedi a terra
  const p = inPiedi(F34c)
  const largo = M.muoviNodi(p, [F34c], [2], { x: 1, y: 0, z: 0 }).struttura
  const alto = M.muoviNodi(p, [F34c], [2], { x: 0, y: 0, z: 1 }).struttura
  const aTerra = (s) => s.quota === 0 && (s.nodi[0].z ?? 0) === 0 && (s.nodi[3].z ?? 0) === 0
  controllaAlta('portale tirato di lato: il montante segue', largo, F34c, 2, (s) => (aTerra(s) && Math.abs(s.nodi[2].x - s.nodi[3].x) < MM && s.nodi[2].x > p.nodi[2].x + 0.7 ? '' : JSON.stringify(s.nodi)))
  controllaAlta('portale tirato in su: sale tutta la traversa', alto, F34c, 2, (s) => (aTerra(s) && Math.abs(s.nodi[1].z - s.nodi[2].z) < MM && s.nodi[2].z > p.nodi[2].z + 0.7 ? '' : JSON.stringify(s.nodi)))
  const libero = M.muoviNodi(p, [F34c], [2], { x: 1, y: 0, z: 0 }, true).struttura
  prova('con Maiusc si muove solo quel punto', Math.abs(libero.nodi[2].x - libero.nodi[3].x) > 0.3, JSON.stringify(libero.nodi))
  // dall'alto i capi di un montante sono un punto solo
  const pianta = M.trascinaNodo(p, [F34c], 2, { x: p.nodi[2].x + 1, y: 0 }).struttura
  prova('portale allargato dalla pianta: il montante resta dritto', aTerra(pianta) && Math.abs(pianta.nodi[2].x - pianta.nodi[3].x) < MM && pianta.nodi[2].x > p.nodi[2].x + 0.7, JSON.stringify(pianta.nodi))
  const gira = M.trascinaNodo(p, [F34c], 2, { x: p.nodi[2].x, y: 2 }).struttura
  prova('tirato di traverso dalla pianta: gira da quel capo, e resta in piedi', aTerra(gira) && gira.nodi[2].y > 1 && Math.abs(gira.nodi[1].y) < 0.02 && Math.hypot(gira.nodi[2].x - gira.nodi[3].x, gira.nodi[2].y - gira.nodi[3].y) < MM, JSON.stringify(gira.nodi))
  // un piede che con i pezzi veri non arriva a terra si vede
  const corto = { ...p, nodi: p.nodi.map((n, i) => (i === 0 ? { ...n, z: 0.2 } : n)) }
  prova('piede che non tocca terra: lo dice', A.dettaglioStruttura(corto, [F34c]).avvisi.some((x) => /punto 1 non tocca terra/.test(x)) && !A.dettaglioStruttura(p, [F34c]).avvisi.some((x) => /non tocca/.test(x)), A.dettaglioStruttura(corto, [F34c]).avvisi.join(' / '))
}
{
  // da che parte si guarda, e cosa si vede
  const s = A.ruotaStruttura(anello(), 30)
  const [u, w] = [W.asseVista(s, 'davanti'), W.asseVista(s, 'fianco')]
  const [m, n] = [W.misureVista(s, F34c, u), W.misureVista(s, F34c, w)]
  prova('davanti il lato lungo, di fianco quello corto, anche se è girata', Math.abs(m.maxU - m.minU - 6) < 0.01 && Math.abs(n.maxU - n.minU - 4) < 0.01 && Math.abs(S.scalare(u, w)) < 1e-9, JSON.stringify([m, n]))
  const base = Q.profilo(s, F34c).base
  uguale('i punti uno dietro l’altro sono una maniglia sola', W.gruppiNodi(s, w, base).map((g) => g.nodi.length), [2, 2])
  // agganci: a piombo, in piano, gli angoli che ci sono
  const p = inPiedi(F34c)
  const v = W.asseVista(p, 'davanti')
  const b = Q.profilo(p, F34c).base
  const era = W.proietta(v, [p.nodi[2].x, 0, b + p.nodi[2].z])
  const guide = W.guide(p, F34c, v, b, [2])
  const o = { da: era, sotto: K.altezzaNodo(p, [F34c], 2), vicino: 0.15, libero: false }
  const testi = (q) => W.aggancia(guide, q, o).guide.map((g) => g.testo).sort()
  uguale('vicino a dov’era: in piano e a piombo', testi({ u: era.u + 0.05, z: era.z - 0.06 }), ['a piombo', 'in piano'])
  const R = 5
  const [da, g] = [W.proietta(v, [0, 0, b + p.nodi[1].z]), rad(120 - 90)]
  const a = W.aggancia(guide, { u: da.u + R * Math.cos(g), z: da.z + R * Math.sin(g) + 0.04 }, o)
  prova('si ferma sui 120° con il montante', a.guide.some((x) => x.testo === '120°') && Math.abs(Math.atan2(a.z - da.z, a.u - da.u) - g) < 1e-9, JSON.stringify(a))
  const q = W.aggancia(guide, { u: 7.333, z: 6.121 }, { ...o, vicino: 0.001 })
  prova('lontano dalle linee: altezza da terra ai 5 cm', Math.abs(((q.z - era.z + o.sotto) / 0.05) % 1) < 1e-6 || Math.abs((((q.z - era.z + o.sotto) / 0.05) % 1) - 1) < 1e-6, JSON.stringify(q))
  uguale('con Maiusc non si aggancia', W.aggancia(guide, { u: 7.333, z: 6.121 }, { ...o, libero: true }), { u: 7.333, z: 6.121, guide: [] })
}
{
  // alzando un capo con il dito l'americana tiene i suoi pezzi
  const s = M.monta(forma(F34c, [{ x: 0, y: 0 }, { x: 8, y: 0 }], [[0, 1]], 5), [F34c]).struttura
  const u = W.asseVista(s, 'davanti')
  const b = Q.profilo(s, F34c).base
  const t = W.tenuta(s, u, b, [1])
  const x = W.tieni({ u: 8, z: b + 2, guide: [] }, t, 2)
  prova('tiene gli 8 m e l’altezza a cui lo si porta', Math.abs(Math.hypot(x.u - t.u, x.z - t.z) - 8) < 1e-9 && x.z === b + 2)
  prova('tirato via apposta si allunga', W.tieni({ u: 9, z: b, guide: [] }, t, 0).u === 9)
  prova('un colmo tra due falde non ha una lunghezza da tenere', W.tenuta(A.spezzaLato(s, 0).struttura, u, b, [2]) === null)
}
{
  // gli archi tirati si fermano sui raggi che esistono
  const s = forma(F34c, [{ x: 0, y: 0 }, { x: 7.71, y: 0 }], [[0, 1, 1, 90]], 5)
  const u = W.asseVista(s, 'davanti')
  const b = Q.profilo(s, F34c).base
  const presa = W.tiraArco(A.latiStruttura(s)[0], u, b)
  const raggi = K.raggiCurvi(F34c)
  const tira = (z, libero) => W.arcoTirato(s, 0, presa, { u: 3.855, z: b + z }, raggi, 0.1, libero)
  prova('tirato fin quasi a mezzo cerchio: mezzo cerchio, con i curvi veri', Math.abs(tira(3.8).freccia - 3.855) < 1e-9 && K.arcoEsatto(K.impostaArco(s, [F34c], 0, tira(3.8).freccia, tira(3.8).piano).struttura, [F34c], 0), JSON.stringify(tira(3.8)))
  prova('tirato sotto la corda: arco in basso', tira(-1.2).piano === 270 && K.formaArco({ ...s.lati[0], curva: 1.2, piano: -90 }) === 'basso' && K.formaArco(K.conArco(s, 0, tira(-1.2).freccia, tira(-1.2).piano).lati[0]) === 'basso')
  uguale('riportato sulla corda: dritto', K.conArco(s, 0, tira(0.05).freccia, 90).lati[0], { a: 0, b: 1, curva: 0 })
  prova('in un cerchio orizzontale visto di lato non c’è niente da tirare', W.tiraArco(A.latiStruttura(forma(F34c, [{ x: 0, y: 0 }, { x: 5, y: 0 }], [[0, 1, 1]], 5))[0], u, b) === null)
  // la proposta scelta si può montare, anche se i curvi nel tipo non c'erano
  const senza = { ...C.conSerie(A.nuovaVoce(vuoto, 'struttura', 'americana'), C.serieVoce(F34, Object.fromEntries(F34.pezzi.filter((p) => p.tipo === 'dritto').map((p) => [p.id, rif(p.id, p.nome)])))), id: 'senza-curvi', giunto: 'angolo' }
  const strano = { ...forma(F34c, [{ x: 0, y: 0 }, { x: 8, y: 0 }], [[0, 1, 1.5, 90]], 5), voce: senza.id }
  const doc = { voci: [senza], elementi: [strano], sfondo: null }
  for (const pr of K.proposteArco(strano, [senza], 0)) {
    const d = K.usaProposta(doc, strano.id, pr)
    const x = d.elementi[0]
    prova(`scelta «${pr.titolo}»: nel disegno si monta, e nella lista ci sono solo pezzi veri`, M.eMontata(x, d.voci) && (pr.tipo === 'dritti' || K.arcoEsatto(x, d.voci, 0)) && A.dettaglioStruttura(x, d.voci).righe.length > 0 && !A.dettaglioStruttura(x, d.voci).approssimata, JSON.stringify(A.dettaglioStruttura(x, d.voci).righe.map((r) => [r.articolo.nome, r.quantita])))
  }
}
{
  // torri sotto un anello inclinato: la stessa altezza da qualunque lato le si guardi
  const torreP = { ...torre, pezzi: [3, 2, 1, 0.5].map((l) => ({ articolo: rif(`t${l}`, `Torre ${l} m`), lunghezza: l, raggio: 0 })) }
  const s = K.conPendenza(anello(3), [F34c, torreP], 15, { x: 1, y: 0 })
  const cime = s.nodi.map((_, n) => s.lati.flatMap((l, i) => (l.a === n || l.b === n ? [A.cimaTorre(s, [F34c, torreP], { id: 't', voce: 'torre', numero: 1, lato: i, t: l.a === n ? 0 : 1 })] : [])))
  prova('torre su un angolo in pendenza: una altezza sola', cime.every((c) => c.length === 2 && Math.abs(c[0] - c[1]) < 1e-9), JSON.stringify(cime))
  const con = { ...s, sostegni: s.nodi.map((_, n) => ({ id: `t${n}`, voce: 'torre', numero: n + 1, lato: s.lati.findIndex((l) => l.a === n), t: 0 })) }
  const d = A.dettaglioStruttura(con, [F34c, torreP])
  prova('avvisi: ognuno una volta sola', new Set(d.avvisi).size === d.avvisi.length && d.avvisi.length > 0)
  uguale('torri contate per altezza', d.sostegni.map((x) => x.numeri.length).sort(), [2, 2])
}

// ---------------------------------------------------------------------
titolo('Un’americana non passa dentro un’altra')
{
  const voci = [quadra, quadraCubi, triangolare, torre]
  const am = (id, punti, quota = 5, voce = quadra, chiusa = false) => ({ ...A.nuovaStruttura(vuoto, voce, punti, chiusa, quota), id, nome: id })
  const doc = (...elementi) => ({ voci, elementi, sfondo: null })
  const P2 = (x, y, z) => (z ? { x, y, z } : { x, y })
  const base = am('A', [P2(0, 0), P2(8, 0)])
  const passa = (b, a = base) => X.scontroNuovo(doc(a), doc(a, b)) !== null
  prova('incrociate alla stessa altezza: no', passa(am('B', [P2(4, -3), P2(4, 3)])))
  prova('incrociate, una 2 m più su: sì', !passa(am('B', [P2(4, -3), P2(4, 3)], 7)))
  prova('una appoggiata sopra l’altra: sì', !passa(am('B', [P2(4, -3), P2(4, 3)], 5.29)))
  prova('sopra ma per metà dentro: no', passa(am('B', [P2(4, -3), P2(4, 3)], 5.15)))
  prova('una accanto all’altra, a contatto: sì', !passa(am('B', [P2(0, 0.29), P2(8, 0.29)])))
  prova('accanto ma 10 cm dentro: no', passa(am('B', [P2(0, 0.19), P2(8, 0.19)])))
  prova('testa contro testa: sì', !passa(am('B', [P2(8, 0), P2(14, 0)])))
  prova('due copie nello stesso posto: no', passa({ ...base, id: 'B' }))
  prova('in pendenza che attraversa quella in piano: no', passa(am('B', [P2(4, -3), P2(4, 3, 4)], 3)))
  prova('in pendenza che ci passa sotto: sì', !passa(am('B', [P2(4, -3), P2(4, 3, 1)], 2)))
  prova('in diagonale, a 45°: no', passa(am('B', [P2(2, -2), P2(6, 2)])))
  {
    const arco = { ...am('B', [P2(4, -3), P2(4, 3)], 3), lati: [{ a: 0, b: 1, curva: 2.2, piano: 90 }] }
    prova('arco che sale e la attraversa: no', passa(arco))
    prova('arco che ci passa sotto: sì', !passa({ ...arco, lati: [{ a: 0, b: 1, curva: 1, piano: 90 }] }))
    prova('arco con la corda sotto ma il colmo sopra, di lato a tutte e due: sì', !passa({ ...arco, quota: 5.4 }))
  }
  prova('un anello attorno, senza toccarla: sì', !passa(am('R', [P2(-2, -2), P2(10, -2), P2(10, 2), P2(-2, 2)], 5, quadra, true)))
  const conT = { ...am('T', [P2(4, -3), P2(4, 3)], 9), sostegni: [{ id: 't', voce: 'torre', numero: 1, lato: 0, t: 0.5 }] }
  prova('la torre di un’altra struttura la attraversa: no', passa(conT))
  prova('la torre le sta accanto: sì', !passa({ ...conT, sostegni: [{ ...conT.sostegni[0], t: 0 }] }))
  const sola = { ...A.nuovoApparecchio(torre, P2(4, 0), 1, 0), alto: 5 }
  prova('torre in piedi da sola alta fin sotto l’americana: sì', !passa(sola))
  prova('torre in piedi da sola che la trapassa: no', passa({ ...sola, alto: 6 }))
  prova('una luce non c’entra', X.scontroNuovo(doc(base), doc(base, { ...sola, voce: 'luce' })) === null)
  // lati della stessa struttura
  const otto = am('S', [P2(0, 0), P2(6, 6), P2(6, 0), P2(0, 6)])
  prova('una spezzata che si attraversa da sola: no', X.scontroNuovo(doc(), doc(otto))?.b.id === 'S')
  prova('un anello normale: sì', X.scontroNuovo(doc(), doc(am('S', [P2(0, 0), P2(6, 0), P2(6, 6), P2(0, 6)], 5, quadra, true))) === null)
  for (const forma of Object.keys(A.FORME)) {
    const r = A.proposteStruttura({ forma, larghezza: 8, profondita: 6, quota: 5, traversi: 1, inCorto: false, americana: quadraCubi, sostegno: torre, voci: [quadraCubi, torre], scorte: new Map() }) ?? []
    for (const p of r.slice(0, 1)) prova(`«${A.FORME[forma].nome}» già pronta non si attraversa da sola`, X.scontroNuovo(doc(), doc({ ...p.struttura, id: 'F' })) === null)
  }
  // i disegni fatti prima: si possono sistemare, ma non peggiorare
  const dentro = am('B', [P2(4, -3), P2(4, 3)])
  const vecchio = doc(base, dentro)
  uguale('quello che c’era già si vede', X.scontriDi(vecchio, 'A').map((x) => x.id), ['B'])
  prova('e si può spostare', X.scontroNuovo(vecchio, doc(base, A.spostaStruttura(dentro, 1, 0))) === null)
  prova('ma una volta fuori non ci si torna', X.scontroNuovo(doc(base, { ...dentro, quota: 8 }), vecchio) !== null)
  prova('cambiare solo il nome si può sempre', X.scontroNuovo(vecchio, doc(base, { ...dentro, nome: 'x' })) === null)
  // altezza libera più vicina e copia accanto
  const q = X.quotaLibera(doc(base), dentro)
  prova('altezza libera più vicina: appena sopra', q === 5.3, String(q))
  prova('con una torre che trapassa non basta l’altezza', X.quotaLibera(doc(base), conT) === null)
  for (const s of [base, am('R', [P2(0, 0), P2(8, 0), P2(8, 6), P2(0, 6)], 5, quadra, true)]) prova(`la copia di ${s.id} nasce dove non tocca niente`, X.scontroNuovo(doc(s), X.copiaLibera(doc(s), s).doc) === null)
}

await app.chiudi()
console.log(`\n${bene} prove a posto, ${male.length} no`)
if (male.length) console.log(male.map((x) => ` - ${x}`).join('\n'))
process.exit(male.length ? 1 : 0)
