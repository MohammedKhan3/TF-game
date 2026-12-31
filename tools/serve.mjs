// Static development server: node tools/serve.mjs [port] [root]
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.md': 'text/plain; charset=utf-8' }
export function serve(port = 0, root = fileURLToPath(new URL('..', import.meta.url))) {
  const base = resolve(root)
  const server = createServer(async (req, res) => {
    let path
    try { path = join(base, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname))) } catch { res.writeHead(400).end(); return }
    if (path !== base && !path.startsWith(`${base}/`)) { res.writeHead(403).end(); return }
    try {
      if ((await stat(path)).isDirectory()) path = join(path, 'index.html')
      const body = await readFile(path)
      res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body)
    } catch { res.writeHead(404, { 'content-type': 'text/plain' }).end('not found') }
  })
  return new Promise(ok => server.listen(port, '127.0.0.1', () => ok({ server, port: server.address().port, url: `http://127.0.0.1:${server.address().port}/` })))
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const { url } = await serve(Number(process.argv[2] ?? 8080), process.argv[3]); console.log(`Playing at ${url}`) }
