import { useMemo } from 'react'
import { appesiA, latiStruttura, puntoSostegno } from './allestimento'
import type { Forma } from './americane/forma3d'
import { posaStruttura, type Posato } from './americane/posa'
import { profilo } from './americane/quote'
import { applica as girato, piu, type V3 } from './americane/spazio'
import { altezzaNodo } from './inAltezza'
import { angoliOggetto, formatta, metri, trovaVoce, type Documento, type Punto, type Struttura, type Voce } from './modello'
import { gruppiNodi, proietta, type Gruppo, type Uz } from './vistaDiLato'

/**
 * Come si disegna una struttura vista di lato: tubi, motori, torri, appesi e
 * misure. Lo usano la vista di lato (VistaLato.tsx) e il PDF (creaFile.tsx).
 */

export const ROSSO = '#dc2626'
export const ARANCIO = '#d97706'
export const GRIGIO = '#6b7280'
export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'

/** Altezze ogni tanti metri, palchi e terra */
export function Sfondo({ doc, u, v, righe }: { doc: Documento; u: V3; v: { x: number; y: number; k: number }; righe: number }) {
  const palchi = useMemo(
    () =>
      doc.elementi.flatMap((e) => {
        if (e.tipo !== 'palco') return []
        const us = angoliOggetto(e).map((p) => proietta(u, [p.x, -p.y, 0]).u)
        return [{ id: e.id, da: Math.min(...us), a: Math.max(...us), h: e.altezza }]
      }),
    [doc.elementi, u],
  )
  const terra = v.y
  const passo = v.k >= 28 ? 1 : v.k >= 12 ? 2 : 5
  const quante = Math.max(1, Math.min(60, Math.ceil(righe / v.k / passo)))
  return (
    <g pointerEvents="none" fontFamily={FONT}>
      {Array.from({ length: quante }, (_, i) => (i + 1) * passo).map((z) => (
        <g key={z}>
          <line x1={0} x2="100%" y1={terra - z * v.k} y2={terra - z * v.k} stroke={z % 5 ? '#e8ebef' : '#cdd4dc'} strokeWidth={1} />
          <text x={6} y={terra - z * v.k - 4} fontSize={11} fill={GRIGIO}>
            {z} m
          </text>
        </g>
      ))}
      {palchi.map((p) => (
        <rect key={p.id} x={p.da * v.k + v.x} y={terra - p.h * v.k} width={(p.a - p.da) * v.k} height={p.h * v.k} fill="#e5e7eb" stroke="#9ca3af" strokeWidth={1} />
      ))}
      <rect x={0} y={terra} width="100%" height="100%" fill="#eceff3" />
      <line x1={0} x2="100%" y1={terra} y2={terra} stroke="#475569" strokeWidth={2} />
      <text x={6} y={terra + 15} fontSize={11} fontWeight={600} fill="#475569">
        Terra
      </text>
    </g>
  )
}

/** La struttura vista di lato, ferma, larga l × h unità con k unità per metro (per la stampa) */
export function FiancoFermo({ doc, s, u, l, h, v }: { doc: Documento; s: Struttura; u: V3; l: number; h: number; v: { x: number; y: number; k: number } }) {
  const voce = trovaVoce(doc, s.voce)
  const base = profilo(s, voce).base
  const S = (p: Uz): Punto => ({ x: p.u * v.k + v.x, y: v.y - p.z * v.k })
  const P = (p: V3): Punto => S(proietta(u, [p[0], p[1], p[2] + base]))
  const colore = voce?.colore ?? GRIGIO
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={l} height={h} viewBox={`0 0 ${l} ${h}`}>
      <rect width={l} height={h} fill="#ffffff" />
      <Sfondo doc={doc} u={u} v={v} righe={v.y - 12} />
      <Appesi doc={doc} s={s} u={u} S={S} k={v.k} />
      <g transform={`translate(${v.x} ${v.y}) scale(${v.k})`}>
        <Tubi s={s} voci={doc.voci} colore={colore} u={u} k={v.k} />
      </g>
      <Sostegni s={s} doc={doc} voce={voce} u={u} S={S} k={v.k} terra={v.y} />
      <Misure doc={doc} s={s} voce={voce} u={u} P={P} S={S} k={v.k} colore={colore} verificata={doc.scalaVerificata} nodi={gruppiNodi(s, u, base)} largo={l} />
    </svg>
  )
}

/** Forme dei pezzi già fatte: due dritti da 2 m sono uguali */
const forme = new Map<string, Forma>()
function forma(p: Posato): Forma {
  let f = forme.get(p.chiave)
  if (!f) {
    if (forme.size > 400) forme.clear()
    forme.set(p.chiave, (f = p.forma()))
  }
  return f
}

/** I pezzi veri, tubo per tubo (in metri, già proiettati) */
export function Tubi({ s, voci, colore, u, k }: { s: Struttura; voci: Voce[]; colore: string; u: V3; k: number }) {
  const fatti = useMemo(() => {
    const posata = posaStruttura(s, voci)
    const righe = new Map<string, { colore: string; largo: number; fine: boolean; d: string[] }>()
    const metti = (p: Posato, c: string) => {
      const tinta = p.tinta === 'manca' ? ROSSO : p.tinta === 'vecchio' ? ARANCIO : c
      for (const t of forma(p).tubi) {
        const fine = t.parte === 'diagonale' || t.parte === 'telaio'
        const g = `${tinta}|${t.d.toFixed(3)}|${fine}`
        let r = righe.get(g)
        if (!r) righe.set(g, (r = { colore: tinta, largo: t.d, fine, d: [] }))
        for (const [i, q] of t.punti.entries()) {
          const x = proietta(u, piu(p.p, girato(p.giro, [q[0] * p.scala, q[1], q[2]])))
          r.d.push(`${i ? 'L' : 'M'}${x.u.toFixed(3)} ${(-x.z).toFixed(3)}`)
        }
      }
    }
    for (const t of posata.torri) for (const p of t.pezzi) metti(p, t.voce.colore)
    for (const p of posata.pezzi) metti(p, colore)
    // prima quello che sta sotto: diagonali, poi i correnti
    return { righe: [...righe.entries()].map(([chiave, r]) => ({ ...r, chiave, d: r.d.join('') })).sort((a, b) => Number(b.fine) - Number(a.fine)), piedi: posata.torri.map((t) => ({ id: t.sostegno, u: proietta(u, t.piede).u })) }
  }, [s, voci, colore, u])
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {fatti.piedi.map((p) => (
        <rect key={p.id} x={p.u - 0.4} y={-0.06} width={0.8} height={0.06} fill="#4b5563" />
      ))}
      {fatti.righe.map((r) => (
        <path key={r.chiave} d={r.d} stroke={r.colore} strokeOpacity={r.fine ? 0.6 : 1} strokeWidth={Math.max(r.largo, (r.fine ? 0.7 : 1.5) / k)} />
      ))}
    </g>
  )
}

/** Quello che è appeso: si vede e basta */
export function Appesi({ doc, s, u, S, k }: { doc: Documento; s: Struttura; u: V3; S: (p: Uz) => Punto; k: number }) {
  const appesi = useMemo(() => appesiA(doc, s), [doc, s])
  return (
    <g pointerEvents="none">
      {appesi.map((a) => {
        const t = trovaVoce(doc, a.voce)
        const us = angoliOggetto(a).map((p) => proietta(u, [p.x, -p.y, 0]).u)
        const largo = Math.max(10, (Math.max(...us) - Math.min(...us)) * k)
        const p = S({ u: proietta(u, [a.x, -a.y, 0]).u, z: a.quota + a.alto })
        const h = Math.max(6, a.alto * k)
        return (
          <g key={a.id}>
            <rect x={p.x - largo / 2} y={p.y} width={largo} height={h} rx={2} fill={t?.colore ?? GRIGIO} fillOpacity={0.22} stroke={t?.colore ?? GRIGIO} strokeWidth={1.4} />
            {k > 34 && <Scritta x={p.x} y={p.y + h + 9} testo={`${t?.sigla}.${a.numero}`} colore={t?.colore ?? GRIGIO} dim={10} />}
          </g>
        )
      })}
    </g>
  )
}

/** Motori e torri elevatrici (le torri in americana sono già tra i tubi), con le sigle di tutti */
export function Sostegni({ s, doc, voce, u, S, k, terra }: { s: Struttura; doc: Documento; voce: Voce | null; u: V3; S: (p: Uz) => Punto; k: number; terra: number }) {
  const alto = profilo(s, voce)
  // uno dietro l'altro: una sigla sola, «MO.5 · 6»
  const gruppi: (Uz & { voce: string; primo: string; numeri: number[] })[] = []
  for (const x of s.sostegni) {
    const q = puntoSostegno(s, x)
    const p = { u: proietta(u, [q.x, -q.y, 0]).u, z: trovaVoce(doc, x.voce)?.simbolo === 'torre' ? 0 : alto.sopra(x.lato, x.t) }
    const g = gruppi.find((y) => y.voce === x.voce && Math.hypot(y.u - p.u, y.z - p.z) < 0.1)
    if (g) g.numeri.push(x.numero)
    else gruppi.push({ ...p, voce: x.voce, primo: x.id, numeri: [x.numero] })
  }
  return (
    <g pointerEvents="none">
      {s.sostegni.map((x) => {
        const t = trovaVoce(doc, x.voce)
        if (!t) return null
        const q = puntoSostegno(s, x)
        const uu = proietta(u, [q.x, -q.y, 0]).u
        const sotto = S({ u: uu, z: alto.sotto(x.lato, x.t) })
        const sopra = S({ u: uu, z: alto.sopra(x.lato, x.t) })
        const gruppo = gruppi.find((y) => y.primo === x.id)
        const sigla = gruppo ? `${t.sigla}.${gruppo.numeri.join(' · ')}` : ''
        if (t.simbolo === 'torre') return <Scritta key={x.id} x={sotto.x + 0.2 * k + 5} y={terra - 12} ancora="start" colore={t.colore} testo={sigla} dim={11} />
        return (
          <g key={x.id}>
            {t.simbolo === 'elevatrice' ? (
              <path d={`M${sotto.x} ${sotto.y}V${terra}M${sotto.x - 0.5 * k} ${terra - 3}H${sotto.x + 0.5 * k}M${sotto.x - 0.2 * k} ${sotto.y}H${sotto.x + 0.2 * k}`} stroke={t.colore} strokeWidth={Math.max(3, 0.1 * k)} fill="none" />
            ) : (
              <>
                <line x1={sopra.x} y1={sopra.y} x2={sopra.x} y2={sopra.y - 34} stroke={t.colore} strokeWidth={2} strokeDasharray="3 2" />
                <rect x={sopra.x - 6} y={sopra.y - 20} width={12} height={15} rx={2} fill={t.colore} />
              </>
            )}
            <Scritta x={sopra.x} y={sopra.y - (t.simbolo === 'elevatrice' ? 12 : 41)} colore={t.colore} testo={sigla} dim={11} />
          </g>
        )
      })}
    </g>
  )
}

function Scritta({ x, y, testo, colore, dim = 12, ancora = 'middle', giro = 0 }: { x: number; y: number; testo: string; colore: string; dim?: number; ancora?: 'start' | 'middle'; giro?: number }) {
  return (
    <text x={x} y={y} transform={giro ? `rotate(${giro} ${x} ${y})` : undefined} fontSize={dim} fontWeight={700} fontFamily={FONT} textAnchor={ancora} dominantBaseline="central" fill={colore} stroke="#ffffff" strokeWidth={3.5} paintOrder="stroke">
      {testo}
    </text>
  )
}

/** Lunghezza di ogni lato (dalla parte di fuori) e altezza di ogni punto, dove c'è posto */
export function Misure({ doc, s, voce, u, P, S, k, colore, verificata, nodi, largo: schermo }: { doc: Documento; s: Struttura; voce: Voce | null; u: V3; P: (p: V3) => Punto; S: (p: Uz) => Punto; k: number; colore: string; verificata: boolean; nodi: Gruppo[]; /** px liberi da sinistra */ largo: number }) {
  const motori = s.sostegni.flatMap((x) => {
    if (trovaVoce(doc, x.voce)?.simbolo === 'torre') return []
    const q = puntoSostegno(s, x)
    return [S({ u: proietta(u, [q.x, -q.y, 0]).u, z: profilo(s, voce).sopra(x.lato, x.t) })]
  })
  const occupati = [...nodi.map((n) => ({ ...S(n), l: 18 })), ...motori.flatMap((p) => [12, 28, 41].map((y) => ({ x: p.x, y: p.y - y, l: y === 41 ? 34 : 12 })))]
  const tubi = latiStruttura(s).flatMap((l) => Array.from({ length: 41 }, (_, i) => P(l.p(i / 40))))
  const suiTubi = (x: number, y: number, l: number) => tubi.some((q) => Math.abs(q.x - x) < l / 2 + 0.145 * k && Math.abs(q.y - y) < 7 + 0.145 * k)
  const prendi = (x: number, y: number, l: number) => {
    if (occupati.some((o) => Math.abs(o.x - x) < (o.l + l) / 2 + 2 && Math.abs(o.y - y) < 17)) return false
    occupati.push({ x, y, l })
    return true
  }
  const c = S({ u: nodi.reduce((t, n) => t + n.u, 0) / Math.max(1, nodi.length), z: nodi.reduce((t, n) => t + n.z, 0) / Math.max(1, nodi.length) })
  const scritte: { chiave: string; x: number; y: number; testo: string; colore: string; giro: number }[] = []
  const [sinistra, destra] = [Math.min(...nodi.map((n) => n.u)), Math.max(...nodi.map((n) => n.u))]
  // prima le altezze: sono quelle che qui si cambiano
  for (const n of nodi) {
    const testo = `↑ ${formatta(Math.round(altezzaNodo(s, doc.voci, n.nodi[0]) * 100) / 100)}`
    const p = S(n)
    const l = testo.length * 7
    const verso = p.x < c.x - 1 ? -1 : 1
    const fianco = l / 2 + 16
    // ai lati della struttura di fianco al punto; in mezzo sopra o sotto, fuori dai tubi
    const fuori = n.u - sinistra < 0.05 || destra - n.u < 0.05
    const su = p.y <= c.y
    const posti = fuori ? [[verso * fianco, 0], [0, -25], [0, 27], [-verso * fianco, 0]] : [[0, su ? -25 : 27], [0, su ? 27 : -25], [verso * fianco, 0], [-verso * fianco, 0]]
    const tutti = [...posti, [verso * fianco, -20], [verso * fianco, 20], [-verso * fianco, -20], [-verso * fianco, 20]].filter(([x]) => p.x + x - l / 2 > 1 && p.x + x + l / 2 < schermo - 1)
    const posto = tutti.find(([x, y]) => !suiTubi(p.x + x, p.y + y, l) && prendi(p.x + x, p.y + y, l)) ?? tutti.find(([x, y]) => prendi(p.x + x, p.y + y, l))
    if (posto) scritte.push({ chiave: `n${n.nodi[0]}`, x: p.x + posto[0], y: p.y + posto[1], testo, colore: '#1f2937', giro: 0 })
  }
  const scritti: Punto[] = []
  for (const l of latiStruttura(s)) {
    const [a, b, m] = [P(l.p(0)), P(l.p(1)), P(l.p(0.5))]
    // uno dietro l'altro: si scrive una volta
    if (scritti.some((q) => Math.hypot(q.x - m.x, q.y - m.y) < 3)) continue
    const L = Math.hypot(b.x - a.x, b.y - a.y)
    if (L < 44) continue
    // di scorcio la misura non torna con quello che si vede: si scrive nell'altra vista
    if (!l.curva && L < l.lunghezza * k * 0.98) continue
    const d = { x: (b.x - a.x) / L, y: (b.y - a.y) / L }
    let n = { x: -d.y, y: d.x }
    if ((m.x - c.x) * n.x + (m.y - c.y) * n.y < 0) n = { x: -n.x, y: -n.y }
    scritti.push(m)
    const testo = `${l.curva ? 'arco ' : ''}${metri(l.lunghezza, verificata)}`
    const giro = (Math.atan2(d.y, d.x) * 180) / Math.PI
    const scosta = 0.16 * k + 13
    const largo = testo.length * 7 * Math.abs(d.x) + 14
    // più in fuori se lì c'è già qualcosa, se no dall'altra parte
    const verso = [1, 1.8, 2.6, -1].find((x) => prendi(m.x + n.x * scosta * x, m.y + n.y * scosta * x, largo))
    if (verso) scritte.push({ chiave: `l${l.i}`, x: m.x + n.x * scosta * verso, y: m.y + n.y * scosta * verso, testo, colore, giro: giro > 90 || giro < -90 ? giro + 180 : giro })
  }
  return (
    <g pointerEvents="none">
      {scritte.map(({ chiave, ...x }) => (
        <Scritta key={chiave} {...x} />
      ))}
    </g>
  )
}
