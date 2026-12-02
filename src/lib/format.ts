const dateFmt = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})

/** "26/11, 18:30" */
export function formatDateTime(iso: string): string {
  return dateFmt.format(new Date(iso))
}

/** ISO (UTC) → valor para <input type="datetime-local"> no fuso local. */
export function toLocalInput(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Valor do <input type="datetime-local"> → ISO (UTC). */
export function fromLocalInput(value: string): string {
  return new Date(value).toISOString()
}
