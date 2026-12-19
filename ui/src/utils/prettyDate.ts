// "8 Nov 2026" for an ISO date; the sheet and the axis keep ISO.
export const prettyDate = (iso: string) =>
  iso
    ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : ''
