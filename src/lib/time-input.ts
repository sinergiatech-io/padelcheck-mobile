/**
 * Auto-format for free-text `HH:mm` fields (e.g. the club schedule slots).
 *
 * Call it from `onChange` with the raw value of the input (`next`) and the value the field had before
 * the keystroke (`prev`). It keeps only digits and the `:` separator, inserts the colon while typing
 * (`1900` -> `19:00`), and never re-inserts it while deleting, so Backspace from `19:00` goes
 * `19:0` -> `19:` -> `19` -> `1` -> ``.
 *
 * It only formats: it does not validate ranges (`25:00` stays as typed so the schedule validation
 * can report it) and `24:00` is left untouched because closing may be end of day.
 */
export function formatTimeInput(next: string, prev = ''): string {
  const deleting = next.length < prev.length
  const colon = next.indexOf(':')

  if (colon > 0) {
    let hours = next.slice(0, colon).replace(/\D/g, '').slice(0, 2)
    const minutes = next.slice(colon + 1).replace(/\D/g, '').slice(0, 2)
    if (hours.length === 1 && !deleting) hours = '0' + hours // 9:30 -> 09:30
    if (hours) return hours + ':' + minutes
  }

  const digits = next.replace(/\D/g, '').slice(0, 4)
  if (!digits) return ''
  // A first digit of 3-9 can only be a one-digit hour: 9 -> 09:, 930 -> 09:30.
  if (Number(digits[0]) >= 3 && digits.length <= 3 && !deleting) return '0' + digits[0] + ':' + digits.slice(1)
  if (digits.length === 1) return digits
  if (digits.length === 2) return deleting ? digits : digits + ':'
  return digits.slice(0, 2) + ':' + digits.slice(2)
}
