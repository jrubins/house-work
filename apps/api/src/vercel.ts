// Vercel Function entry point. scripts/build-vercel.ts bundles this file (with the workspace
// packages and dependencies) into a Build Output API function that handles every path, and
// Vercel calls the default-exported Express app for each request. Sentry initialises first.
await import('./instrument.ts');
const { bootstrap } = await import('./bootstrap.ts');

const { app, logger } = bootstrap();
// How long this instance took to start (Node's clock starts with the process), for cold starts.
logger.info({ bootMs: Math.round(performance.now()) }, 'API function started');

export default app;
