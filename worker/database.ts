/** The parts of Cloudflare's database binding that are used here. */
export interface Database {
  prepare(sql: string): {
    bind(...values: unknown[]): {
      first<Row>(): Promise<Row | null>
      all<Row>(): Promise<{ results: Row[] }>
      run(): Promise<{ meta: { changes: number } }>
    }
  }
}

export interface ClientRow {
  code: string
  name: string
  website_url: string
  view: 'desktop' | 'mobile'
  status: 'active' | 'paused'
}
