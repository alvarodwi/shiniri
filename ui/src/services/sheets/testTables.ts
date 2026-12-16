// Test helper: a table (columns by name) from rows in header order, e.g.
// table('date pulls', [[45992, 10], [45993, 1]]).
export const table = (headers: string, rows: unknown[][]): Record<string, unknown[]> =>
  Object.fromEntries(headers.split(' ').map((h, i) => [h, rows.map((r) => r[i])]))
