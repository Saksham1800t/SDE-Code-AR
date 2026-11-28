import { clientApiPath, readClientReply, type ClientReply } from '../shared/clients'

export type ClientResult =
  | { kind: 'found'; reply: ClientReply }
  | { kind: 'missing' }
  /** The server could not be reached, or answered with nonsense. */
  | { kind: 'failed' }

/** Asks the server about the client link `code`. */
export async function loadClient(code: string, signal?: AbortSignal): Promise<ClientResult> {
  try {
    const response = await fetch(clientApiPath(code), { signal })
    if (response.status === 404) return { kind: 'missing' }
    if (!response.ok) return { kind: 'failed' }
    const reply = readClientReply(await response.json())
    return reply ? { kind: 'found', reply } : { kind: 'failed' }
  } catch {
    return { kind: 'failed' }
  }
}
