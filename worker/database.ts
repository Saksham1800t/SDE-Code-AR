/** The parts of Cloudflare's database binding that are used here. */
export interface Statement {
  first<Row>(): Promise<Row | null>
  all<Row>(): Promise<{ results: Row[] }>
  run(): Promise<{ meta: { changes: number } }>
}

export interface Database {
  prepare(sql: string): {
    bind(...values: unknown[]): Statement
  }
  /** Runs the statements as one transaction: all take effect, or none. */
  batch(statements: Statement[]): Promise<unknown>
}

export interface ClientRow {
  design: string
  logo: string | null
  picture: string | null
  share: string | null
  code: string
  name: string
  website_url: string
  view: 'desktop' | 'mobile'
  status: 'active' | 'paused'
}
