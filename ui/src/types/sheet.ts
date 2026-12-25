export type Cell = string | number | boolean
// A cell as the Sheets API reads it back; one past the end of its row or column is missing.
export type ReadCell = Cell | null | undefined

export type AuditEntry = { savedAt: string; form: string; ranges: string; rows: string }
