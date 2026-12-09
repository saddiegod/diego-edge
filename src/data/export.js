function download(name, type, content) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

export function exportJson(data, day) {
  download('diego-' + day + '.json', 'application/json', JSON.stringify(data, null, 2))
}

export function legacyCsv(sessions) {
  const keys = ['id', 'date', 'type', 'amount', 'note', 'rating', 'duration', 'pre_note', 'buyin', 'archived']
  const cell = (value) => {
    let text = String(value ?? '')
    if (typeof value === 'string' && /^[\s]*[=+@-]|^[\t\r\n]/.test(text)) text = "'" + text
    return '"' + text.replaceAll('"', '""') + '"'
  }
  return [keys.join(','), ...sessions.map((row) => keys.map((key) => cell(row[key])).join(','))].join('\r\n')
}

export function exportLegacyCsv(sessions, day) {
  download('diego-historial-' + day + '.csv', 'text/csv;charset=utf-8', '\uFEFF' + legacyCsv(sessions))
}
