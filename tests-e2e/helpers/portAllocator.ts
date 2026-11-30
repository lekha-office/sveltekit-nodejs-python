import net from 'node:net';

export async function getAvailablePort(preferredPort = 0): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', () => {
      if (preferredPort !== 0) {
        getAvailablePort(0).then(resolve, reject);
      } else {
        reject(new Error('No available port found'));
      }
    });
    server.listen(preferredPort, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      server.close(() => resolve(port));
    });
  });
}
