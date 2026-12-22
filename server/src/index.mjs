import { createApp } from './app.mjs';

const app = await createApp();
const port = await app.listen();
app.log.info('server.started', { port, schema: app.schemaVersion, version: app.cfg.version });
for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, async () => {
    app.log.info('server.stopping', { sig });
    await app.close();
    process.exit(0);
  });
}
