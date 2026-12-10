// =====================================================================
//  FUNZIONE "dipendenti" (Supabase Edge Function)
//  File: supabase/functions/dipendenti/index.ts
//
//  Crea gli accessi dei dipendenti (nome utente + password) e ne cambia
//  la password. Gira sui server di Supabase: la chiave segreta che serve
//  per creare utenti resta lì e non arriva mai nell'app.
//  Solo un RESPONSABILE attivo può usarla.
//
//  Come si pubblica: vedi README, punto 2.6.
//  (Dopo 0010_password.sql le password le cambia il database: qui resta
//  la creazione degli accessi; "password" rimane come riserva.)
//
//  Richieste (POST, corpo JSON):
//    { "azione": "crea", "username": "mario.rossi", "password": "...",
//      "nome": "Mario Rossi", "telefono": "333...", "ruolo": "tecnico" }
//    { "azione": "password", "id": "<id del profilo>", "password": "..." }
//  Risposta: { "id": "..." } oppure { "errore": "messaggio leggibile" }
// =====================================================================

import { createClient } from 'npm:@supabase/supabase-js@2'

// Tutte le intestazioni che l'SDK di Supabase può mandare: se ne manca
// una, il browser blocca la richiesta prima ancora di farla
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-retry-count, x-region, traceparent, tracestate, baggage',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
}
const DOMINIO = 'dipendenti.local'
const USERNAME = /^[a-z0-9][a-z0-9._-]{2,29}$/

function risposta(stato: number, corpo: Record<string, unknown>) {
  return new Response(JSON.stringify(corpo), {
    status: stato,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })
}

// Chiave segreta: le chiavi nuove (sb_secret_...) arrivano come JSON in
// SUPABASE_SECRET_KEYS; quelle vecchie in SUPABASE_SERVICE_ROLE_KEY
function chiaveSegreta(): string {
  try {
    const chiavi = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '')
    if (typeof chiavi?.default === 'string') return chiavi.default
  } catch {
    // nessuna chiave nuova: si usa quella vecchia
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
}

function controllaPassword(password: unknown): string | null {
  if (typeof password !== 'string' || password.length < 8) return 'La password deve avere almeno 8 caratteri'
  if (password.length > 72) return 'La password è troppo lunga (massimo 72 caratteri)'
  return null
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return risposta(405, { errore: 'Metodo non ammesso' })
  // Qualsiasi errore imprevisto torna come messaggio leggibile (con le
  // intestazioni CORS: senza, il browser direbbe solo "non raggiungibile")
  try {
    return await gestisci(req)
  } catch (e) {
    return risposta(500, { errore: 'Errore nella funzione "dipendenti": ' + (e instanceof Error ? e.message : String(e)) })
  }
})

async function gestisci(req: Request): Promise<Response> {
  const url = Deno.env.get('SUPABASE_URL') ?? ''
  const segreta = chiaveSegreta()
  if (!url || !segreta) return risposta(500, { errore: 'Funzione non configurata: manca la chiave segreta' })
  const server = createClient(url, segreta, { auth: { persistSession: false, autoRefreshToken: false } })

  // 1. Chi chiama? Deve essere un responsabile attivo
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: chiamante } = await server.auth.getUser(token)
  if (!chiamante?.user) return risposta(401, { errore: 'Accesso scaduto: esci e rientra nell’app' })
  const { data: profilo } = await server
    .from('profili')
    .select('ruolo, attivo')
    .eq('id', chiamante.user.id)
    .maybeSingle()
  if (!profilo?.attivo || profilo.ruolo !== 'admin') {
    return risposta(403, { errore: 'Solo un responsabile può gestire gli accessi' })
  }

  let corpo: Record<string, unknown>
  try {
    corpo = await req.json()
  } catch {
    return risposta(400, { errore: 'Richiesta non valida' })
  }

  // 2. Nuovo dipendente
  if (corpo.azione === 'crea') {
    const username = String(corpo.username ?? '').trim().toLowerCase()
    const nome = String(corpo.nome ?? '').trim()
    const telefono = String(corpo.telefono ?? '').trim() || null
    const ruolo = corpo.ruolo === 'admin' ? 'admin' : 'tecnico'
    if (!USERNAME.test(username)) {
      return risposta(400, {
        errore: 'Nome utente non valido: 3-30 caratteri, solo lettere minuscole, numeri, punto, trattino',
      })
    }
    if (!nome) return risposta(400, { errore: 'Scrivi il nome' })
    const erroreP = controllaPassword(corpo.password)
    if (erroreP) return risposta(400, { errore: erroreP })

    const { data: esiste } = await server.from('profili').select('id').eq('username', username).maybeSingle()
    if (esiste) return risposta(409, { errore: `Il nome utente "${username}" è già usato` })

    const { data: creato, error } = await server.auth.admin.createUser({
      email: `${username}@${DOMINIO}`,
      password: corpo.password as string,
      email_confirm: true,
      user_metadata: { nome },
    })
    if (error || !creato?.user) {
      const msg = error?.message ?? ''
      if (/already|exists|registered/i.test(msg)) return risposta(409, { errore: `Il nome utente "${username}" è già usato` })
      if (/password/i.test(msg)) return risposta(400, { errore: 'Password troppo debole: usane una più lunga o meno comune' })
      return risposta(500, { errore: 'Non sono riuscito a creare l’accesso: ' + msg })
    }

    // Il profilo lo crea il database; qui si completano telefono e ruolo
    const { error: errProfilo } = await server
      .from('profili')
      .update({ nome, telefono, ruolo })
      .eq('id', creato.user.id)
    if (errProfilo) {
      return risposta(500, { errore: 'Accesso creato, ma non ho salvato tutti i dati: completali dalla scheda' })
    }
    return risposta(200, { id: creato.user.id })
  }

  // 3. Nuova password
  if (corpo.azione === 'password') {
    const id = String(corpo.id ?? '')
    const erroreP = controllaPassword(corpo.password)
    if (erroreP) return risposta(400, { errore: erroreP })
    const { data: esiste } = await server.from('profili').select('id').eq('id', id).maybeSingle()
    if (!esiste) return risposta(404, { errore: 'Persona non trovata' })
    const { error } = await server.auth.admin.updateUserById(id, { password: corpo.password as string })
    if (error) {
      if (/password/i.test(error.message)) return risposta(400, { errore: 'Password troppo debole: usane una più lunga o meno comune' })
      return risposta(500, { errore: 'Non sono riuscito a cambiare la password: ' + error.message })
    }
    return risposta(200, { id })
  }

  return risposta(400, { errore: 'Azione sconosciuta' })
}
