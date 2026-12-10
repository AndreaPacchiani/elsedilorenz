# Frasi di prova dell'assistente

Batteria per misurare il riconoscimento (docs/PROPOSTA_AI_INVENTARIO.md,
sezione 12). Un JSON per riga in `frasi.jsonl`:

| Campo | Significato |
|---|---|
| `id` | identificativo (`es-…` esempi, `vero-…` frasi vere) |
| `origine` | `esempio` (scritta per provare) o `vera` (detta o scritta in magazzino) |
| `canale` | `testo` o `vocale` (per i vocali `frase` è ciò che è stato detto) |
| `frase` | il messaggio così com'è, errori compresi |
| `righe` | il risultato atteso, riga per riga |

Ogni riga attesa: `quantita` (null = non detta: l'assistente deve chiederla),
`marca` e `modello` corretti (null = non ricavabili), `esistente` (già nel
magazzino di prova `magazzino_prova.sql`), `tipo`, `categoria`, `intento`
(`aggiungi` o `totale`, se la frase lo dice), `domanda` (cosa deve chiedere,
o null).

Gli esempi si riferiscono al **magazzino di prova**. Servono almeno 200
frasi **vere**: elenchi, errori di battitura, nomi detti a voce, modelli
ambigui, quantità a parole, il caso «ho 12» con il materiale già presente.
Regola che non ammette eccezioni: quantità giuste e **nessun dato inventato**.
