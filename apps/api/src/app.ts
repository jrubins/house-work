import * as Sentry from '@sentry/node';
import { waitUntil } from '@vercel/functions';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { Logger } from 'pino';
import type { Db } from '@app/db';
import { requireUser } from './auth/middleware.ts';
import { createTokenVerifier, type TokenVerifier } from './auth/tokens.ts';
import { createWebSessions } from './auth/web-sessions.ts';
import { createWorkosSessions, type WorkosSessions } from './auth/workos-sessions.ts';
import type { Config } from './config.ts';
import { devAuthRouter } from './features/auth/dev-auth.routes.ts';
import { sessionRouter } from './features/auth/session.routes.ts';
import { healthRouter } from './features/health/health.routes.ts';
import { createHealthService } from './features/health/health.service.ts';
import { componentsRouter } from './features/components/components.routes.ts';
import { createComponentsService } from './features/components/components.service.ts';
import { findRouter } from './features/find/find.routes.ts';
import { createFindService } from './features/find/find.service.ts';
import { createAccess } from './features/homes/access.ts';
import { homesRouter, invitesRouter } from './features/homes/homes.routes.ts';
import { createHomesService } from './features/homes/homes.service.ts';
import { projectsRouter } from './features/projects/projects.routes.ts';
import { createProjectsService } from './features/projects/projects.service.ts';
import { roomsRouter } from './features/rooms/rooms.routes.ts';
import { createRoomsService } from './features/rooms/rooms.service.ts';
import { summaryRouter } from './features/summary/summary.routes.ts';
import { createSummaryService } from './features/summary/summary.service.ts';
import { todosRouter } from './features/todos/todos.routes.ts';
import { createTodosService } from './features/todos/todos.service.ts';
import { vendorsRouter } from './features/vendors/vendors.routes.ts';
import { createVendorsService } from './features/vendors/vendors.service.ts';
import { maintenanceRouter } from './features/maintenance/maintenance.routes.ts';
import { createMaintenanceService } from './features/maintenance/maintenance.service.ts';
import { attachmentsRouter } from './features/attachments/attachments.routes.ts';
import { createAttachmentsService } from './features/attachments/attachments.service.ts';
import { documentsRouter } from './features/documents/documents.routes.ts';
import { createDocumentsService } from './features/documents/documents.service.ts';
import { circuitsRouter, panelCircuitsRouter } from './features/circuits/circuits.routes.ts';
import { createCircuitsService } from './features/circuits/circuits.service.ts';
import { photosRouter, roomPhotosRouter } from './features/photos/photos.routes.ts';
import { createPhotosService } from './features/photos/photos.service.ts';
import { checklistRouter } from './features/checklist/checklist.routes.ts';
import { createChecklistService } from './features/checklist/checklist.service.ts';
import { paymentsRouter } from './features/payments/payments.routes.ts';
import { createLeasesService } from './features/rentals/leases.service.ts';
import {
  leasesRouter,
  periodsRouter,
  rentalSummaryRouter,
  requestsRouter,
} from './features/rentals/rentals.routes.ts';
import { createRequestsService } from './features/rentals/requests.service.ts';
import { createRentalSummaryService } from './features/rentals/summary.service.ts';
import { plansRouter } from './features/plans/plans.routes.ts';
import { createPlansService } from './features/plans/plans.service.ts';
import { createPaymentsService } from './features/payments/payments.service.ts';
import { mcpHandlers, mcpMetadataRouter } from './features/mcp/mcp.routes.ts';
import { errorHandler, notFoundHandler } from './middleware/error-handler.ts';

export interface AppDeps {
  config: Config;
  db: Db;
  logger: Logger;
  /** Defaults to one built from config; tests may pass their own. */
  verifier?: TokenVerifier;
  /** WorkOS web sign-in. Defaults to one built from config (when configured); tests pass a fake. */
  workos?: WorkosSessions;
}

/**
 * Builds the Express app from its dependencies. This is the composition root: the only place
 * that creates services from the database and mounts their routers. No side effects, so tests
 * can create one freely.
 *
 * Every route requires a signed-in user except the public ones mounted before `requireUser`.
 */
export function createApp({
  config,
  db,
  logger,
  verifier: injected,
  workos: injectedWorkos,
}: AppDeps): Express {
  const app = express();
  const verifier =
    injected ??
    createTokenVerifier({
      workosClientId: config.WORKOS_CLIENT_ID,
      authkitDomain: config.AUTHKIT_DOMAIN,
      mcpResourceUrl: config.MCP_RESOURCE_URL,
      testSecret: config.AUTH_TEST_SECRET,
    });
  const workos =
    injectedWorkos ??
    (config.WORKOS_API_KEY && config.WORKOS_CLIENT_ID && config.WORKOS_COOKIE_PASSWORD
      ? createWorkosSessions({
          apiKey: config.WORKOS_API_KEY,
          clientId: config.WORKOS_CLIENT_ID,
          cookiePassword: config.WORKOS_COOKIE_PASSWORD,
          redirectUri: `${config.WEB_URL}/api/auth/callback`,
          returnTo: config.WEB_URL,
        })
      : undefined);
  const webSessions = createWebSessions({
    verifier,
    workos,
    devSignIn: Boolean(config.AUTH_TEST_SECRET),
    secure: config.WEB_URL.startsWith('https://'),
  });
  // The web app's own origin, plus any configured for cross-origin API clients.
  const trustedOrigins = [...new Set([new URL(config.WEB_URL).origin, ...config.CORS_ORIGINS])];
  const requireAccess = createAccess(db);
  const projects = createProjectsService(db, requireAccess);
  const components = createComponentsService(db, requireAccess);
  const maintenance = createMaintenanceService(db, requireAccess);
  const payments = createPaymentsService(db, requireAccess);
  const plans = createPlansService(db, requireAccess);
  const leases = createLeasesService(db, requireAccess);
  const requests = createRequestsService(db, requireAccess);
  const documents = createDocumentsService(db, requireAccess);
  const circuits = createCircuitsService(db, requireAccess);
  const services = {
    homes: createHomesService(db, requireAccess, config.WEB_URL),
    rooms: createRoomsService(db, requireAccess),
    vendors: createVendorsService(db, requireAccess),
    components,
    projects,
    summary: createSummaryService(db, projects),
    maintenance,
    payments,
    plans,
    attachments: createAttachmentsService(db, requireAccess),
    leases,
    requests,
    documents,
    checklist: createChecklistService(db, requireAccess),
    circuits,
    photos: createPhotosService(db, requireAccess),
    rentalSummary: createRentalSummaryService(db, requireAccess, leases),
    todos: createTodosService(components, projects, maintenance, payments, plans, {
      leases,
      requests,
      documents,
      circuits,
    }),
    find: createFindService(db, requireAccess),
  };

  app.disable('x-powered-by');
  app.set('trust proxy', true);
  app.use(helmet());
  app.use(cors({ origin: config.CORS_ORIGINS }));
  app.use(express.json({ limit: '100kb' }));
  let coldStart = true;
  app.use(
    pinoHttp({
      logger,
      // One short line per request: no headers (they carry Vercel's tokens) or query strings.
      serializers: {
        req: (req: { id: unknown; method: string; url: string }) => ({
          id: req.id,
          method: req.method,
          path: req.url.split('?')[0],
        }),
        res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
      },
      // Marks the first request an instance serves, to see what cold starts cost.
      customProps: () => {
        if (!coldStart) return {};
        coldStart = false;
        return { coldStart: true };
      },
    }),
  );

  // On Vercel, keep the function alive until Sentry has sent this request's events.
  if (config.VERCEL && config.SENTRY_DSN) {
    app.use((req, res, next) => {
      res.on('finish', () => waitUntil(Sentry.flush(2000)));
      next();
    });
  }

  // --- Public ------------------------------------------------------------------------------
  app.use('/health', healthRouter(createHealthService(db, config.VERCEL_GIT_COMMIT_SHA ?? 'dev')));
  if (config.AUTHKIT_DOMAIN) {
    app.use(mcpMetadataRouter(config.MCP_RESOURCE_URL, config.AUTHKIT_DOMAIN));
  }
  app.use('/auth', sessionRouter({ webSessions, workos, webUrl: config.WEB_URL, trustedOrigins }));
  if (config.AUTH_TEST_SECRET) {
    app.use('/auth', devAuthRouter(config.AUTH_TEST_SECRET, webSessions));
  }

  // --- MCP (its own OAuth bearer auth) --------------------------------------------------
  app.post(
    '/mcp',
    ...mcpHandlers({
      verifier,
      services,
      allowedUserIds: config.ALLOWED_USER_IDS,
      resourceUrl: config.MCP_RESOURCE_URL,
      logger,
    }),
  );
  // Stateless server: no server-initiated stream (GET) or session to end (DELETE).
  app.all('/mcp', (req, res) => {
    res
      .set('Allow', 'POST')
      .status(405)
      .json({
        error: { code: 'method_not_allowed', message: 'Use POST for MCP requests' },
      });
  });

  // --- Everything below requires a signed-in user -----------------------------------------
  app.use(
    requireUser({
      verifier,
      webSessions,
      allowedUserIds: config.ALLOWED_USER_IDS,
      trustedOrigins,
    }),
  );
  app.use('/homes', homesRouter(services.homes));
  app.use('/homes/:homeId/rooms/:id/photos', roomPhotosRouter(services.photos));
  app.use('/homes/:homeId/rooms', roomsRouter(services.rooms));
  app.use('/homes/:homeId/photos', photosRouter(services.photos));
  app.use('/homes/:homeId/vendors', vendorsRouter(services.vendors));
  app.use('/homes/:homeId/components/:id/circuits', panelCircuitsRouter(services.circuits));
  app.use('/homes/:homeId/components', componentsRouter(services.components));
  app.use('/homes/:homeId/circuits', circuitsRouter(services.circuits));
  app.use('/homes/:homeId/projects', projectsRouter(services.projects));
  app.use('/homes/:homeId/summary', summaryRouter(services.summary));
  app.use('/homes/:homeId/todos', todosRouter(services.todos));
  app.use('/homes/:homeId/find', findRouter(services.find));
  app.use('/homes/:homeId/maintenance', maintenanceRouter(services.maintenance));
  app.use('/homes/:homeId/payments', paymentsRouter(services.payments));
  app.use(
    '/homes/:homeId/projects/:projectId/attachments',
    attachmentsRouter(services.attachments),
  );
  app.use('/homes/:homeId/plans', plansRouter(services.plans));
  app.use('/homes/:homeId/periods', periodsRouter(services.leases));
  app.use('/homes/:homeId/leases', leasesRouter(services.leases));
  app.use('/homes/:homeId/requests', requestsRouter(services.requests));
  app.use('/homes/:homeId/rental-summary', rentalSummaryRouter(services.rentalSummary));
  app.use('/homes/:homeId/documents', documentsRouter(services.documents));
  app.use('/homes/:homeId/checklist', checklistRouter(services.checklist));
  app.use('/invites', invitesRouter(services.homes));

  app.use(notFoundHandler);
  // Reports 5xx errors to Sentry (no-op while Sentry is disabled), then our JSON error handler.
  Sentry.setupExpressErrorHandler(app);
  app.use(errorHandler);

  return app;
}
