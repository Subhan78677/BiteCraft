/* Live push to the admin dashboard using Server-Sent Events (one-way stream over plain HTTP). */
const clients = new Set();

function addClient(res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive', 'X-Accel-Buffering': 'no'
  });
  res.write('retry: 3000\n\n');
  const ping = setInterval(() => res.write(': ping\n\n'), 20000);   // keeps proxies from closing the stream
  const client = { res, ping };
  clients.add(client);
  res.on('close', () => { clearInterval(ping); clients.delete(client); });
}

function broadcast(event, data) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const c of clients) { try { c.res.write(msg); } catch (e) { /* closed; cleaned up on 'close' */ } }
}

module.exports = { addClient, broadcast, count: () => clients.size };
