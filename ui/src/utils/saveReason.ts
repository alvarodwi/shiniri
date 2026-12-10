// Why Save is disabled on the Nikke forms (Event, Exchange, Molds, Ordinary, Other, Social).
export const nikkeReason = (store: { nikkes: unknown[] }) =>
  store.nikkes.length ? 'Fill in the rest of the form to save.' : 'Pick a Nikke to save.'
