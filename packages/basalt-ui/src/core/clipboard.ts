/** Writes `text` to the clipboard; outside a secure context (plain http) through a hidden textarea. */
export async function writeClipboard(text: string): Promise<boolean> {
  if (window.isSecureContext && navigator.clipboard !== undefined) {
    return navigator.clipboard.writeText(text).then(
      () => true,
      () => false,
    )
  }
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.append(area)
  area.select()
  try {
    // execCommand is deprecated but is the one clipboard write an insecure context still has.
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    area.remove()
  }
}
