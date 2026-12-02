import {
  ComponentDetailSchema,
  ComponentInputSchema,
  ComponentSchema,
  HomeItemParamsSchema,
  HomeParamsSchema,
  HomeSchema,
  HomeSummarySchema,
  ProjectDetailSchema,
  ProjectInputSchema,
  ProjectListQuerySchema,
  ProjectSummarySchema,
  RoomInputSchema,
  RoomSchema,
  RoomSummarySchema,
  VendorInputSchema,
  VendorSchema,
  VendorSummarySchema,
} from '@app/shared';
import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import type { ComponentsService } from '../components/components.service.ts';
import type { HomesService } from '../homes/homes.service.ts';
import type { ProjectsService } from '../projects/projects.service.ts';
import type { RoomsService } from '../rooms/rooms.service.ts';
import type { SummaryService } from '../summary/summary.service.ts';
import type { VendorsService } from '../vendors/vendors.service.ts';

export interface McpServices {
  homes: HomesService;
  rooms: RoomsService;
  vendors: VendorsService;
  components: ComponentsService;
  projects: ProjectsService;
  summary: SummaryService;
}

/** A tool result carrying structured output (and the same as text, for older clients). */
function result<T extends Record<string, unknown>>(output: T) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(output) }],
    structuredContent: output,
  };
}

const HOME_ID = 'The home’s id, from list_homes.';

/**
 * The tools an MCP client (e.g. Claude) can call, all acting as `userId`. A fresh server is
 * built per request (stateless Streamable HTTP), so the user is fixed for its lifetime.
 * Tool inputs reuse the shared Zod schemas, exactly like the REST API, and the services check
 * the user's access to each home just as they do for the web app.
 */
export function createMcpServer(services: McpServices, userId: string): McpServer {
  const server = new McpServer({ name: 'house-work', version: '1.0.0' });
  const homeParams = HomeParamsSchema.describe(HOME_ID);

  server.registerTool(
    'list_homes',
    {
      title: 'List homes',
      description: 'List the homes the user belongs to, with their role in each. Start here.',
      outputSchema: z.object({ homes: HomeSchema.array() }),
      annotations: { readOnlyHint: true },
    },
    async () => result({ homes: await services.homes.list(userId) }),
  );

  server.registerTool(
    'get_home_summary',
    {
      title: 'Home summary',
      description:
        'Totals for a home: money spent, spending per year, recent work, components nearing the end of their expected life and warranties ending within a year.',
      inputSchema: homeParams,
      outputSchema: HomeSummarySchema,
      annotations: { readOnlyHint: true },
    },
    async ({ homeId }) => result(await services.summary.get(userId, homeId)),
  );

  server.registerTool(
    'list_projects',
    {
      title: 'List work done',
      description:
        'The timeline of work done on a home (repairs, replacements, upgrades), newest first. Optionally filter by category, room, vendor or component.',
      inputSchema: homeParams.extend(ProjectListQuerySchema.shape),
      outputSchema: z.object({ projects: ProjectSummarySchema.array() }),
      annotations: { readOnlyHint: true },
    },
    async ({ homeId, ...query }) =>
      result({ projects: await services.projects.list(userId, homeId, query) }),
  );

  server.registerTool(
    'get_project',
    {
      title: 'Get a project',
      description: 'One project with its notes and invoice line items.',
      inputSchema: HomeItemParamsSchema,
      outputSchema: ProjectDetailSchema,
      annotations: { readOnlyHint: true },
    },
    async ({ homeId, id }) => result(await services.projects.get(userId, homeId, id)),
  );

  server.registerTool(
    'log_project',
    {
      title: 'Log work',
      description:
        'Record work done on a home, often from an invoice or receipt the user shares. From an invoice, fill in the vendor, the date the work was done (completedOn), the total (costCents), the invoice number, any warranty, and each line as a line item (a credit, rebate or discount is a line with a negative amount, such as "-600.00"); summarise the job in the title. Amounts are in cents (or a dollar string such as "1,250.00"). Look up room, vendor and component ids first with list_rooms, list_vendors and list_components, and add missing ones with add_room, add_vendor and add_component. Name the components the work replaced, installed, repaired or serviced: a replacement moves the component\'s install date. Before logging an invoice, check list_projects for one with the same invoice number so it isn\'t logged twice, and confirm anything you couldn\'t read with the user.',
      inputSchema: homeParams.extend(ProjectInputSchema.shape),
      outputSchema: ProjectDetailSchema,
    },
    async ({ homeId, ...input }) => result(await services.projects.create(userId, homeId, input)),
  );

  server.registerTool(
    'update_project',
    {
      title: 'Correct logged work',
      description:
        'Correct a project that was logged wrongly. This REPLACES the whole project: call get_project first and send back every field, changing only what needs fixing. Lists are replaced too: send all of its components and line items, or they are removed. A field you leave out is cleared. Amounts follow log_project (a credit is a negative line item). Tell the user what you changed.',
      inputSchema: HomeItemParamsSchema.extend(ProjectInputSchema.shape),
      outputSchema: ProjectDetailSchema,
      annotations: { idempotentHint: true },
    },
    async ({ homeId, id, ...input }) =>
      result(await services.projects.update(userId, homeId, id, input)),
  );

  server.registerTool(
    'delete_project',
    {
      title: 'Delete logged work',
      description:
        'Delete a project (for example one logged twice). It cannot be undone: confirm with the user first. Components it touched stay, without this entry in their history.',
      inputSchema: HomeItemParamsSchema,
      annotations: { destructiveHint: true },
    },
    async ({ homeId, id }) => {
      await services.projects.remove(userId, homeId, id);
      return { content: [{ type: 'text', text: `Deleted project ${id}` }] };
    },
  );

  server.registerTool(
    'list_components',
    {
      title: 'List components',
      description:
        'The components of a home (water heater, roof, furnace…) with what is installed now and when it was last worked on.',
      inputSchema: homeParams,
      outputSchema: z.object({ components: ComponentSchema.array() }),
      annotations: { readOnlyHint: true },
    },
    async ({ homeId }) => result({ components: await services.components.list(userId, homeId) }),
  );

  server.registerTool(
    'get_component',
    {
      title: 'Get a component',
      description: 'One component with its full history of replacements, repairs and service.',
      inputSchema: HomeItemParamsSchema,
      outputSchema: ComponentDetailSchema,
      annotations: { readOnlyHint: true },
    },
    async ({ homeId, id }) => result(await services.components.get(userId, homeId, id)),
  );

  server.registerTool(
    'add_component',
    {
      title: 'Add a component',
      description: 'Add a component to track, such as "Water heater" or "Roof".',
      inputSchema: homeParams.extend(ComponentInputSchema.shape),
      outputSchema: ComponentDetailSchema,
    },
    async ({ homeId, ...input }) => result(await services.components.create(userId, homeId, input)),
  );

  server.registerTool(
    'update_component',
    {
      title: 'Update a component',
      description:
        'Update what is installed for a component (make, model, serial number, install date, expected life, warranty, room, notes). This REPLACES its details: call get_component first and send back every field, changing only what is new. A field you leave out is cleared.',
      inputSchema: HomeItemParamsSchema.extend(ComponentInputSchema.shape),
      outputSchema: ComponentDetailSchema,
      annotations: { idempotentHint: true },
    },
    async ({ homeId, id, ...input }) =>
      result(await services.components.update(userId, homeId, id, input)),
  );

  server.registerTool(
    'list_rooms',
    {
      title: 'List rooms',
      description: 'The rooms of a home with their spending and components.',
      inputSchema: homeParams,
      outputSchema: z.object({ rooms: RoomSummarySchema.array() }),
      annotations: { readOnlyHint: true },
    },
    async ({ homeId }) => result({ rooms: await services.rooms.list(userId, homeId) }),
  );

  server.registerTool(
    'add_room',
    {
      title: 'Add a room',
      description: 'Add a room, such as "Kitchen", "Basement" or "Outside".',
      inputSchema: homeParams.extend(RoomInputSchema.shape),
      outputSchema: RoomSchema,
    },
    async ({ homeId, ...input }) => result(await services.rooms.create(userId, homeId, input)),
  );

  server.registerTool(
    'list_vendors',
    {
      title: 'List vendors',
      description: 'The vendors who have worked on a home, with how often and how much.',
      inputSchema: homeParams,
      outputSchema: z.object({ vendors: VendorSummarySchema.array() }),
      annotations: { readOnlyHint: true },
    },
    async ({ homeId }) => result({ vendors: await services.vendors.list(userId, homeId) }),
  );

  server.registerTool(
    'add_vendor',
    {
      title: 'Add a vendor',
      description: 'Add a vendor (a company or person who does work on the home).',
      inputSchema: homeParams.extend(VendorInputSchema.shape),
      outputSchema: VendorSchema,
    },
    async ({ homeId, ...input }) => result(await services.vendors.create(userId, homeId, input)),
  );

  return server;
}
