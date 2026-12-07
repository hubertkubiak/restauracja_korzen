import type { Request, Response } from 'express';

const openStreams = new Set<Response>();

/** Prepares an SSE response with heartbeats; returns a `send` function and registers cleanup. */
export function openSse(req: Request, res: Response, onClose: () => void) {
  res.status(200).set({
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  res.write('retry: 3000\n\n');
  openStreams.add(res);
  const heartbeat = setInterval(() => res.write(': ping\n\n'), 20_000);
  const cleanup = () => {
    clearInterval(heartbeat);
    openStreams.delete(res);
    onClose();
  };
  req.on('close', cleanup);
  return {
    send(event: string, data: unknown) {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    },
  };
}

/** Graceful shutdown: end all SSE responses so the server can close. */
export function closeAllStreams(): void {
  for (const res of openStreams) res.end();
  openStreams.clear();
}
