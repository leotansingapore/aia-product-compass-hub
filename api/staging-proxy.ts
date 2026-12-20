// academy.finternship.com/staging/* serves the `staging` branch build (Leo, 2026-12-20:
// "call it academy.finternship/staging"). That branch builds with VITE_BASE_PATH=/staging/
// and is deployed to its own branch domain, which Vercel Authentication keeps private.
// vercel.json sends /staging here, and this fetches the same path from the branch domain
// with the project's automation bypass key (STAGING_PROXY_BYPASS, production env only, so
// the key never reaches the browser or this public repo).

const UPSTREAM = 'https://academy-staging.cmfas-exams-prep.com'
const PASS_HEADERS = ['content-type', 'cache-control', 'etag', 'last-modified', 'content-language']

interface Req {
  headers: Record<string, string | string[] | undefined>
  url?: string
}
interface Res {
  status: (code: number) => Res
  setHeader: (k: string, v: string) => void
  send: (body: string | Buffer) => void
}

export function upstreamUrl(reqUrl: string, bypass: string): string | null {
  const u = new URL(reqUrl || '/', 'http://local')
  const path = (u.searchParams.get('path') || '').replace(/^\/+/, '')
  u.searchParams.delete('path')
  if (path.split('/').some((s) => s === '..' || s === '.')) return null
  u.searchParams.set('x-vercel-protection-bypass', bypass)
  return `${UPSTREAM}/${path}?${u.searchParams.toString()}`
}

export default async function handler(req: Req, res: Res) {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow')
  const bypass = process.env.STAGING_PROXY_BYPASS
  if (!bypass) return res.status(503).send('Staging is not set up yet.')
  const target = upstreamUrl(req.url || '/', bypass)
  if (!target) return res.status(400).send('Bad path')
  const accept = req.headers.accept
  const r = await fetch(target, {
    headers: {
      'x-vercel-protection-bypass': bypass,
      ...(typeof accept === 'string' ? { accept } : {}),
    },
    redirect: 'manual',
  })
  res.status(r.status)
  for (const k of PASS_HEADERS) {
    const v = r.headers.get(k)
    if (v) res.setHeader(k, v)
  }
  const loc = r.headers.get('location')
  if (loc && loc.startsWith('/') && !loc.includes(bypass)) res.setHeader('location', `/staging${loc}`)
  res.send(Buffer.from(await r.arrayBuffer()))
}
