// A deliberate offender: a part that writes a second `data-slot` its module does not list.
export function StraySlot() {
  return (
    <span data-slot="stray-slot">
      <i data-slot="stray" />
    </span>
  )
}
