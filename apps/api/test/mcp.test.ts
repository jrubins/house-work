import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import {
  ChecklistSchema,
  CircuitSchema,
  PanelDirectorySchema,
  ApiErrorSchema,
  ComponentDetailSchema,
  HomeSchema,
  ProjectDetailSchema,
  FindResultSchema,
  ProjectSummarySchema,
  RoomSchema,
  TodosSchema,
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
        'add_home',
        'update_home',
        'get_home_summary',
        'get_checklist',
        'answer_checklist',
        'add_component_photos',
        'delete_component_photo',
        'list_projects',
        'log_project',
        'list_components',
        'add_component',
        'list_rooms',
        'list_vendors',
        'update_project',
        'delete_project',
        'update_component',
        'list_todos',
        'set_project_invoice',
        'set_component_model',
        'add_rooms',
        'update_room',
        'delete_room',
        'find_by_name',
        'update_vendor',
        'delete_vendor',
        'list_maintenance',
        'add_maintenance',
        'mark_maintenance_done',
        'replace_component_unit',
        'list_payments',
        'add_payments',
        'update_payment',
        'delete_payment',
        'list_plans',
        'add_plan',
        'update_plan',
        'add_attachments',
        'delete_attachment',
        'set_home_periods',
        'add_lease',
        'add_rent_payments',
        'add_request',
        'update_request',
        'get_rental_summary',
        'add_documents',
        'set_tax_treatment',
        'get_panel_directory',
        'list_circuits',
        'add_circuits',
        'update_circuit',
        'delete_circuit',
        'add_component_checks',
        'update_component_check',
        'delete_component_check',
        'set_component_room_notes',
        'add_room_photos',
        'update_photo',
        'delete_photo',
      ]),
    );
    await client.close();
  });

  it('updates only the component fields it is given', async () => {
    const userId = uniqueUserId();
    const house = houseApi(app, await bearer(userId));
    const home = await house.home(unique('Patch'));
    const furnace = await house.component(home.id, {
      name: 'Furnace',
      category: 'hvac',
      model: 'GR9S800803BN',
      manufacturedOn: '2019-04-01',
    });
    const client = await connect(userId);
    const update = (args: object) =>
      client
        .callTool({
          name: 'update_component',
          arguments: { homeId: home.id, id: furnace.id, ...args },
        })
        .then((r) => ComponentDetailSchema.parse(r.structuredContent));

    const noted = await update({ notes: 'Filter is 16x25x4' });
    expect(noted).toMatchObject({
      name: 'Furnace',
      model: 'GR9S800803BN',
      manufacturedOn: '2019-04-01',
      notes: 'Filter is 16x25x4',
    });
    expect((await update({ manufacturedOn: null })).manufacturedOn).toBeNull();
    await client.close();
  });

  it('copies a panel directory, then marks breakers tested one field at a time', async () => {
    const userId = uniqueUserId();
    const house = houseApi(app, await bearer(userId));
    const home = await house.home(unique('Panel'));
    const panel = await house.component(home.id, { name: 'Main panel', category: 'electrical' });
    const garage = await house.room(home.id, 'Garage');
    const client = await connect(userId);

    const added = PanelDirectorySchema.parse(
      (
        await client.callTool({
          name: 'add_circuits',
          arguments: {
            homeId: home.id,
            id: panel.id,
            circuits: [
              { slot: 1, poles: 2, amps: 40, label: 'Range' },
              { slot: 6, amps: 20, label: 'Garage', roomIds: [garage.id], breakerType: 'gfci' },
            ],
          },
        })
      ).structuredContent,
    );
    expect(added.untested).toBe(2);
    const garageBreaker = added.circuits.find((c) => c.label === 'Garage');
    if (!garageBreaker) throw new Error('No garage breaker');

    const tested = CircuitSchema.parse(
      (
        await client.callTool({
          name: 'update_circuit',
          arguments: { homeId: home.id, id: garageBreaker.id, testedOn: '2026-12-03' },
        })
      ).structuredContent,
    );
    // Everything not sent stays as it was.
    expect(tested).toMatchObject({
      position: '6',
      amps: 20,
      breakerType: 'gfci',
      label: 'Garage',
      testedOn: '2026-12-03',
      rooms: [{ id: garage.id, name: 'Garage' }],
    });

    const found = await client.callTool({
      name: 'list_circuits',
      arguments: { homeId: home.id, roomId: garage.id },
    });
    expect(
      z.object({ circuits: CircuitSchema.array() }).parse(found.structuredContent).circuits,
    ).toEqual([tested]);
    await client.close();
  });

  it('adds a component with only a name and category, and notes things to check', async () => {
    const userId = uniqueUserId();
    const home = await houseApi(app, await bearer(userId)).home(unique('Walkthrough'));
    const client = await connect(userId);
    const fan = ComponentDetailSchema.parse(
      (
        await client.callTool({
          name: 'add_component',
          arguments: {
            homeId: home.id,
            name: 'Hall bath exhaust fan',
            category: 'electrical',
            condition: 'not_working',
          },
        })
      ).structuredContent,
    );
    expect(fan).toMatchObject({ condition: 'not_working', manufacturedOn: null, notes: null });

    const checked = ComponentDetailSchema.parse(
      (
        await client.callTool({
          name: 'add_component_checks',
          arguments: { homeId: home.id, id: fan.id, checks: [{ text: 'Is the motor seized?' }] },
        })
      ).structuredContent,
    );
    const [check] = checked.checks;
    if (!check) throw new Error('No check');
    expect(checked.openChecks).toBe(1);

    const todos = TodosSchema.parse(
      (await client.callTool({ name: 'list_todos', arguments: { homeId: home.id } }))
        .structuredContent,
    );
    expect(todos.componentsNeedingRepair.map((c) => c.id)).toEqual([fan.id]);
    expect(todos.openChecks).toEqual([{ check, component: { id: fan.id, name: fan.name } }]);

    await client.callTool({
      name: 'update_component_check',
      arguments: {
        homeId: home.id,
        id: fan.id,
        checkId: check.id,
        doneOn: '2026-12-03',
        answer: 'Yes, seized',
      },
    });
    const after = ComponentDetailSchema.parse(
      (await client.callTool({ name: 'get_component', arguments: { homeId: home.id, id: fan.id } }))
        .structuredContent,
    );
    expect(after.checks).toEqual([
      { id: check.id, text: 'Is the motor seized?', doneOn: '2026-12-03', answer: 'Yes, seized' },
    ]);
    expect(after.openChecks).toBe(0);
    await client.close();
  });

  it('counts one device for two checklist items', async () => {
    const userId = uniqueUserId();
    const home = await houseApi(app, await bearer(userId)).home(unique('Nest'));
    const client = await connect(userId);
    const nest = ComponentDetailSchema.parse(
      (
        await client.callTool({
          name: 'add_component',
          arguments: {
            homeId: home.id,
            name: 'Nest Protect',
            category: 'electrical',
            catalogKey: 'smoke_detectors',
          },
        })
      ).structuredContent,
    );
    await client.callTool({
      name: 'update_component',
      arguments: { homeId: home.id, id: nest.id, alsoCatalogKeys: ['co_detectors'] },
    });
    const checklist = ChecklistSchema.parse(
      (await client.callTool({ name: 'get_checklist', arguments: { homeId: home.id } }))
        .structuredContent,
    );
    for (const key of ['smoke_detectors', 'co_detectors']) {
      expect(checklist.items.find((i) => i.key === key)).toMatchObject({
        status: 'have',
        components: [expect.objectContaining({ id: nest.id })],
      });
    }
    // A later change that doesn't mention the other items keeps them.
    const renamed = ComponentDetailSchema.parse(
      (
        await client.callTool({
          name: 'update_component',
          arguments: { homeId: home.id, id: nest.id, condition: 'needs_repair' },
        })
      ).structuredContent,
    );
    expect(renamed).toMatchObject({
      alsoCatalogKeys: ['co_detectors'],
      catalogKey: 'smoke_detectors',
      condition: 'needs_repair',
    });
    await client.close();
  });

  it('walks the home checklist, adding components to the rooms named', async () => {
    const userId = uniqueUserId();
    const home = await houseApi(app, await bearer(userId)).home(unique('Checklist'));
    const client = await connect(userId);
    const answer = (answers: object[]) =>
      client
        .callTool({ name: 'answer_checklist', arguments: { homeId: home.id, answers } })
        .then((r) => ChecklistSchema.parse(r.structuredContent));

    const first = await answer([
      { key: 'furnace', has: true, rooms: ['Basement', 'Attic'] },
      { key: 'boiler', has: false },
      { key: 'dishwasher', has: true, rooms: ['Kitchen'] },
    ]);
    const furnace = first.items.find((i) => i.key === 'furnace');
    expect(furnace?.components.map((c) => [c.name, c.room?.name])).toEqual([
      ['Furnace (Attic)', 'Attic'],
      ['Furnace (Basement)', 'Basement'],
    ]);
    expect(first.items.find((i) => i.key === 'boiler')?.status).toBe('missing');
    expect(first.answered).toBe(3);

    // Answering again doesn't add the same component twice.
    const again = await answer([{ key: 'dishwasher', has: true, rooms: ['kitchen'] }]);
    expect(again.items.find((i) => i.key === 'dishwasher')?.components).toHaveLength(1);
    await client.close();
  });

  it('adds a home for the user, named as in their other homes', async () => {
    const userId = uniqueUserId();
    const auth = await bearer(userId);
    await houseApi(app, auth).home(unique('Ridgeway'));
    const client = await connect(userId);
    const name = unique('621 W Barry Ave, Apt 201');

    const added = HomeSchema.parse(
      (
        await client.callTool({
          name: 'add_home',
          arguments: { name, address: '621 W Barry Ave, Apt 201, Chicago, IL' },
        })
      ).structuredContent,
    );
    expect(added).toMatchObject({ name, role: 'owner', currentUse: null, hasRental: false });

    const members = await request(app)
      .get(`/homes/${added.id}/members`)
      .set('Authorization', auth)
      .expect(200);
    expect(members.body).toEqual([expect.objectContaining({ displayName: 'Owner', isYou: true })]);

    const renamed = await client.callTool({
      name: 'update_home',
      arguments: { homeId: added.id, name: `${name} (rental)`, address: null, yearBuilt: 1924 },
    });
    expect(HomeSchema.parse(renamed.structuredContent)).toMatchObject({ yearBuilt: 1924 });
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

  it('corrects and deletes logged work, in the user’s own homes only', async () => {
    const ownerId = uniqueUserId();
    const house = houseApi(app, await bearer(ownerId));
    const home = await house.home();
    const attic = await house.component(home.id, { name: 'Attic insulation' });
    const project = await house.project(home.id, {
      title: 'Attic insulation',
      costCents: '4,677.00',
      invoiceNumber: unique('INV'),
      components: [{ componentId: attic.id, action: 'installed' }],
      lineItems: [
        { description: 'Blown-in insulation', amountCents: '5,277.00' },
        { description: 'Utility rebate (-$600.00)', amountCents: 0 },
      ],
    });
    const owner = await connect(ownerId);
    const stranger = await connect(uniqueUserId());

    // The stranger can't change it.
    const denied = await stranger.callTool({
      name: 'delete_project',
      arguments: { homeId: home.id, id: project.id },
    });
    expect(denied.isError).toBe(true);

    // Correct the $0 placeholder into a real credit, keeping everything else.
    const corrected = await owner.callTool({
      name: 'update_project',
      arguments: {
        homeId: home.id,
        id: project.id,
        title: project.title,
        category: project.category,
        completedOn: project.completedOn,
        costCents: project.costCents,
        invoiceNumber: project.invoiceNumber,
        components: project.components.map((c) => ({ componentId: c.id, action: c.action })),
        lineItems: [
          { description: 'Blown-in insulation', amountCents: 527700 },
          { description: 'Utility rebate', amountCents: '-600.00' },
        ],
      },
    });
    expect(ProjectDetailSchema.parse(corrected.structuredContent)).toMatchObject({
      costCents: 467700,
      components: [{ id: attic.id, action: 'installed' }],
      lineItems: [{ amountCents: 527700 }, { description: 'Utility rebate', amountCents: -60000 }],
    });

    const updated = await owner.callTool({
      name: 'update_component',
      arguments: {
        homeId: home.id,
        id: attic.id,
        name: 'Attic insulation',
        category: 'other',
        expectedLifeYears: 30,
      },
    });
    expect(ComponentDetailSchema.parse(updated.structuredContent).expectedLifeYears).toBe(30);

    const deleted = await owner.callTool({
      name: 'delete_project',
      arguments: { homeId: home.id, id: project.id },
    });
    expect(deleted.isError).toBeFalsy();
    const ProjectList = z.object({ projects: ProjectSummarySchema.array() });
    const timeline = await owner.callTool({
      name: 'list_projects',
      arguments: { homeId: home.id },
    });
    expect(ProjectList.parse(timeline.structuredContent).projects.map((p) => p.id)).not.toContain(
      project.id,
    );

    await owner.close();
    await stranger.close();
  });

  it('lists and fills in what is missing', async () => {
    const userId = uniqueUserId();
    const house = houseApi(app, await bearer(userId));
    const home = await house.home();
    const heater = await house.component(home.id, { name: unique('Water heater') });
    const project = await house.project(home.id);
    const client = await connect(userId);

    const before = TodosSchema.parse(
      (await client.callTool({ name: 'list_todos', arguments: { homeId: home.id } }))
        .structuredContent,
    );
    expect(before.componentsWithoutModel.map((c) => c.id)).toEqual([heater.id]);
    expect(before.projectsWithoutInvoice.map((p) => p.id)).toEqual([project.id]);

    await client.callTool({
      name: 'set_component_model',
      arguments: { homeId: home.id, id: heater.id, model: 'XE50T10H45U0' },
    });
    const linked = await client.callTool({
      name: 'set_project_invoice',
      arguments: {
        homeId: home.id,
        id: project.id,
        invoiceUrl: 'https://drive.google.com/file/d/1x/view',
      },
    });
    expect(ProjectDetailSchema.parse(linked.structuredContent).invoiceUrl).toBe(
      'https://drive.google.com/file/d/1x/view',
    );

    const after = TodosSchema.parse(
      (await client.callTool({ name: 'list_todos', arguments: { homeId: home.id } }))
        .structuredContent,
    );
    expect(after).toEqual({
      componentsWithoutModel: [],
      projectsWithoutInvoice: [],
      projectsWithMismatchedTotals: [],
      projectsWithBalance: [],
      maintenanceDue: [],
      projectsToConfirm: [],
      unmatchedPayments: [],
      plansRenewing: [],
      plansWithUnusedVisits: [],
      leasesEnding: [],
      openRequests: [],
      documentsExpiring: [],
      jobsToClassify: [],
      rentShortfalls: [],
      panelsWithoutDirectory: [],
      panelsWithUntestedCircuits: [],
      componentsNeedingRepair: [],
      openChecks: [],
      // The water heater now has its model number, but no nameplate photo yet.
      componentsWithoutNameplate: [expect.objectContaining({ id: heater.id })],
    });
    await client.close();
  });

  it('logs an invoice in one call, by name, and tidies up duplicates', async () => {
    const userId = uniqueUserId();
    const home = await houseApi(app, await bearer(userId)).home();
    const client = await connect(userId);

    const rooms = await client.callTool({
      name: 'add_rooms',
      arguments: { homeId: home.id, rooms: [{ name: 'Office' }, { name: 'Main Office' }] },
    });
    const [office, mainOffice] = z
      .object({ rooms: RoomSchema.array() })
      .parse(rooms.structuredContent).rooms;
    if (!office || !mainOffice) throw new Error('rooms not created');

    const logged = await client.callTool({
      name: 'log_project',
      arguments: {
        homeId: home.id,
        title: 'Desk lamp circuit',
        category: 'electrical',
        completedOn: '2025-01-15',
        roomName: 'Main Office',
        vendorName: 'Volt Brothers Electric LLC',
        invoiceNumber: '#77',
        newComponents: [{ name: 'Office circuit', action: 'repaired' }],
      },
    });
    const project = ProjectDetailSchema.parse(logged.structuredContent);
    expect(project.room?.id).toBe(mainOffice.id);

    const again = await client.callTool({
      name: 'log_project',
      arguments: {
        homeId: home.id,
        title: 'Same invoice',
        category: 'electrical',
        completedOn: '2025-01-15',
        vendorName: 'volt brothers electric',
        invoiceNumber: '77',
      },
    });
    expect(again.isError).toBe(true);

    const found = FindResultSchema.parse(
      (
        await client.callTool({
          name: 'find_by_name',
          arguments: { homeId: home.id, kind: 'room', name: 'office' },
        })
      ).structuredContent,
    );
    expect(found.matches.map((m) => m.id)).toEqual([office.id, mainOffice.id]);

    const deleted = await client.callTool({
      name: 'delete_room',
      arguments: { homeId: home.id, id: office.id },
    });
    expect(deleted.isError).toBeFalsy();
    await client.close();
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
