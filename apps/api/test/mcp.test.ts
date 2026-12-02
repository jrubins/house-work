import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import {
  ApiErrorSchema,
  ComponentDetailSchema,
  HomeSchema,
  ProjectDetailSchema,
  ProjectSummarySchema,
} from '@app/shared';
import express from 'express';
import { pino } from 'pino';
import { pinoHttp } from 'pino-http';
import request from 'supertest';
import { z } from 'zod';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mcpMetadataRouter } from '../src/features/mcp/mcp.routes.ts';
import { errorHandler } from '../src/middleware/error-handler.ts';
import { bearer, createTestApp, unique, uniqueUserId } from './helpers.ts';
import { houseApi } from './house.ts';

const AUTHKIT = 'https://example.authkit.app';
const { app, db } = createTestApp({ AUTHKIT_DOMAIN: AUTHKIT });
let server: Server;
let mcpUrl: URL;

beforeAll(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  mcpUrl = new URL(`http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp`);
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  await db.close();
});

/** An MCP client signed in as `userId`, like Claude after the OAuth flow. */
async function connect(userId: string): Promise<Client> {
  const client = new Client({ name: 'test-client', version: '1.0.0' });
  const transport = new StreamableHTTPClientTransport(mcpUrl, {
    requestInit: { headers: { Authorization: await bearer(userId) } },
  });
  await client.connect(transport);
  return client;
}

describe('MCP endpoint', () => {
  it('lists the tools', async () => {
    const client = await connect(uniqueUserId());
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name)).toEqual(
      expect.arrayContaining([
        'list_homes',
        'get_home_summary',
        'list_projects',
        'log_project',
        'list_components',
        'add_component',
        'list_rooms',
        'list_vendors',
      ]),
    );
    await client.close();
  });

  it("acts as the signed-in user, on that user's homes only", async () => {
    const aliceId = uniqueUserId();
    const home = await houseApi(app, await bearer(aliceId)).home(unique('Linden Lane'));
    const alice = await connect(aliceId);
    const bob = await connect(uniqueUserId());

    const HomeList = z.object({ homes: HomeSchema.array() });
    const homes = await alice.callTool({ name: 'list_homes', arguments: {} });
    expect(HomeList.parse(homes.structuredContent).homes).toContainEqual(home);

    const heater = ComponentDetailSchema.parse(
      (
        await alice.callTool({
          name: 'add_component',
          arguments: { homeId: home.id, name: 'Water heater', category: 'plumbing' },
        })
      ).structuredContent,
    );
    const logged = await alice.callTool({
      name: 'log_project',
      arguments: {
        homeId: home.id,
        title: 'Anode rod replaced',
        category: 'plumbing',
        completedOn: '2025-02-01',
        costCents: '285.00',
        components: [{ componentId: heater.id, action: 'serviced' }],
      },
    });
    const project = ProjectDetailSchema.parse(logged.structuredContent);
    expect(project).toMatchObject({ costCents: 28500, components: [{ id: heater.id }] });

    const ProjectList = z.object({ projects: ProjectSummarySchema.array() });
    const timeline = await alice.callTool({
      name: 'list_projects',
      arguments: { homeId: home.id },
    });
    expect(ProjectList.parse(timeline.structuredContent).projects.map((p) => p.id)).toContain(
      project.id,
    );

    // Bob doesn't belong to Alice's home: it doesn't exist for him.
    const bobHomes = await bob.callTool({ name: 'list_homes', arguments: {} });
    expect(HomeList.parse(bobHomes.structuredContent).homes.map((h) => h.id)).not.toContain(
      home.id,
    );
    const denied = await bob.callTool({ name: 'list_projects', arguments: { homeId: home.id } });
    expect(denied.isError).toBe(true);

    await alice.close();
    await bob.close();
  });

  it('reports invalid tool input as an error result', async () => {
    const client = await connect(uniqueUserId());
    const result = await client.callTool({ name: 'add_room', arguments: { homeId: 1, name: '' } });
    expect(result.isError).toBe(true);
    await client.close();
  });
});

describe('MCP authorization', () => {
  it('challenges unauthenticated requests with the resource metadata URL', async () => {
    const res = await request(app).post('/mcp').send({}).expect(401);
    expect(res.headers['www-authenticate']).toContain(
      'resource_metadata="http://localhost:3000/.well-known/oauth-protected-resource/mcp"',
    );
  });

  it('rejects a token it cannot verify with an invalid_token challenge', async () => {
    const res = await request(app)
      .post('/mcp')
      .set('Authorization', 'Bearer not-a-real-token')
      .send({})
      .expect(401);
    expect(res.headers['www-authenticate']).toContain('error="invalid_token"');
  });

  it('publishes protected resource metadata naming AuthKit', async () => {
    const res = await request(app).get('/.well-known/oauth-protected-resource/mcp').expect(200);
    expect(res.body).toMatchObject({
      resource: 'http://localhost:3000/mcp',
      authorization_servers: [AUTHKIT],
    });
  });

  it('only accepts POST', async () => {
    await request(app).get('/mcp').expect(405);
  });
});

describe('authorization server metadata (for older MCP clients)', () => {
  const upstream = {
    issuer: AUTHKIT,
    authorization_endpoint: `${AUTHKIT}/oauth2/authorize`,
    token_endpoint: `${AUTHKIT}/oauth2/token`,
  };

  function appWith(fetchMetadata: (url: string) => Promise<Response>) {
    const metadataApp = express();
    metadataApp.use(pinoHttp({ logger: pino({ level: 'silent' }) }));
    metadataApp.use(mcpMetadataRouter('http://localhost:3000/mcp', AUTHKIT, fetchMetadata));
    metadataApp.use(errorHandler);
    return metadataApp;
  }

  it("passes AuthKit's own metadata through, unchanged and cached", async () => {
    const requested: string[] = [];
    const metadataApp = appWith((url) => {
      requested.push(url);
      return Promise.resolve(Response.json(upstream));
    });

    await request(metadataApp).get('/.well-known/oauth-authorization-server').expect(200, upstream);
    await request(metadataApp).get('/.well-known/oauth-authorization-server').expect(200, upstream);

    expect(requested).toEqual([`${AUTHKIT}/.well-known/oauth-authorization-server`]);
  });

  it('reports a 502 when AuthKit is unavailable', async () => {
    const metadataApp = appWith(() => Promise.resolve(new Response('down', { status: 503 })));
    const res = await request(metadataApp)
      .get('/.well-known/oauth-authorization-server')
      .expect(502);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('bad_gateway');
  });

  it('reports a 502 when AuthKit is unreachable', async () => {
    const metadataApp = appWith(() => Promise.reject(new TypeError('fetch failed')));
    const res = await request(metadataApp)
      .get('/.well-known/oauth-authorization-server')
      .expect(502);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('bad_gateway');
  });
});
