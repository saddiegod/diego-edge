import { strToU8, unzipSync, zipSync } from 'fflate'
import { DEMO_HEADER, readSyntheticSummaries } from '../domain/tournamentImport.js'

const MAX_FILES = 100
const MAX_TEXT = 64 * 1024
const MAX_BATCH = 4 * 1024 * 1024
const decoder = new TextDecoder('utf-8', { fatal: true })

export async function inspectImportFiles(files) {
  if (files.length > MAX_FILES || files.reduce((sum, file) => sum + file.size, 0) > MAX_BATCH) {
    throw new Error('Selecciona hasta 100 archivos y 4 MB por lote.')
  }
  const rows = []
  const warnings = []
  let entries = 0
  let decodedBytes = 0
  const decode = (name, bytes) => {
    decodedBytes += bytes.length
    entries += 1
    if (entries > MAX_FILES || decodedBytes > MAX_BATCH) throw new Error('El contenido supera el límite del lote.')
    try {
      if (bytes.length > MAX_TEXT) throw new Error('El TXT supera 64 KB.')
      const results = readSyntheticSummaries(decoder.decode(bytes))
      if (rows.length + results.length > MAX_FILES) throw new Error('El lote supera 100 torneos.')
      rows.push(...results.map((row) => ({ name, row })))
    } catch (error) {
      warnings.push(name + ' · ' + error.message)
    }
  }
  for (const file of files) {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      if (/\.txt$/i.test(file.name)) decode(file.name, bytes)
      else if (/\.zip$/i.test(file.name)) {
        let count = 0
        let size = 0
        const names = new Set()
        const extracted = unzipSync(bytes, { filter: (entry) => {
          if (!/\.txt$/i.test(entry.name) || /(?:^|\/)__MACOSX\//i.test(entry.name)) return false
          if (names.has(entry.name)) throw new Error('El ZIP contiene nombres TXT repetidos.')
          names.add(entry.name)
          size += entry.originalSize
          if (++count + entries > MAX_FILES || size + decodedBytes > MAX_BATCH || entry.originalSize > MAX_TEXT) {
            throw new Error('El ZIP excede los límites para resúmenes TXT.')
          }
          return true
        } })
        if (!Object.keys(extracted).length) throw new Error('El ZIP no contiene archivos TXT.')
        for (const [name, content] of Object.entries(extracted)) decode(file.name + ' / ' + name, content)
      } else throw new Error('Elige archivos TXT o ZIP.')
    } catch (error) {
      warnings.push(file.name + ' · ' + error.message)
    }
  }
  return { rows, warnings }
}

export function syntheticFiles(day) {
  const stamp = day.replaceAll('-', '/')
  const examples = [
    ['907000001', 'Ejemplo Daily Turbo', "Hold’em No Limit", '$0.92+$0.08', '494 Players', '80', '1', '$0'],
    ['907000002', 'Ejemplo Bounty Hunters', 'Pot Limit Omaha', '$1.80+$0.20', '200 Entries', '9', '0', '$7.50'],
    ['907000003', 'Ejemplo Short Deck Classic', 'Short Deck', '$0.50+$0.05', '100 Players', '2', '0', 'T$3.50'],
    ['907000004', 'Ejemplo Satellite', "Hold’em No Limit", '$1+$0.10', '100 Entries', '1', '0', 'Ticket $10'],
  ]
  return examples.map(([id, title, game, cost, field, place, reentries, prize]) => new File([[
    DEMO_HEADER, 'Tournament #' + id + ', ' + title + ', ' + game,
    'Buy-in: ' + cost, field, 'Total Prize Pool: $1234.56', 'Tournament started ' + stamp + ' 10:15:30',
    'You finished the tournament in ' + place + ' place.',
    'You made ' + reentries + ' re-entries and received a total of ' + prize + '.',
  ].join('\n')], 'Ejemplo-' + id + '.txt', { type: 'text/plain' }))
}

export async function syntheticZip(day) {
  const parts = await Promise.all(syntheticFiles(day).map(async (file) => [file.name, strToU8(await file.text())]))
  return new Blob([zipSync(Object.fromEntries(parts))], { type: 'application/zip' })
}
