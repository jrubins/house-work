import {
  AddRoomPhotosInputSchema,
  ComponentPhotoSchema,
  ComponentRoomNotesInputSchema,
  PhotoPatchSchema,
  AddComponentChecksInputSchema,
  ComponentCheckInputSchema,
  ComponentCheckParamsSchema,
  ComponentCheckSchema,
  AddCircuitsInputSchema,
  CircuitListQuerySchema,
  CircuitPatchSchema,
  CircuitSchema,
  PanelDirectorySchema,
  AddComponentPhotosInputSchema,
  AddComponentPhotosResultSchema,
  ComponentPhotoParamsSchema,
  ChecklistSchema,
  CatalogKeySchema,
  AddHomeInputSchema,
  UpdateHomeSchema,
  TaxTreatmentInputSchema,
  AddDocumentsInputSchema,
  AddRentPaymentsInputSchema,
  HomeDocumentInputSchema,
  HomeDocumentSchema,
  HomePeriodSchema,
  HomePeriodsInputSchema,
  LeaseDetailSchema,
  LeaseInputSchema,
  LeaseSchema,
  RentalYearSummarySchema,
  TenantRequestInputSchema,
  TenantRequestSchema,
  AddAttachmentsInputSchema,
  AttachmentInputSchema,
  AttachmentParamsSchema,
  AttachmentSchema,
  IdSchema,
  PlanDetailSchema,
  PlanInputSchema,
  PlanSchema,
  AddPaymentsInputSchema,
  AddPaymentsResultSchema,
  PaymentInputSchema,
  PaymentSchema,
  ComponentDetailSchema,
  ComponentInputSchema,
  ComponentModelInputSchema,
  ComponentReplaceInputSchema,
  ComponentSchema,
  FindQuerySchema,
  FindResultSchema,
  HomeItemParamsSchema,
  HomeParamsSchema,
  HomeSchema,
  HomeSummarySchema,
  LogProjectInputSchema,
  MaintenanceDoneSchema,
  MaintenanceInputSchema,
  MaintenanceTaskSchema,
  ProjectDetailSchema,
  ProjectInputSchema,
  ProjectInvoiceInputSchema,
  ProjectListQuerySchema,
  ProjectSummarySchema,
  RoomInputSchema,
  RoomSchema,
  RoomSummarySchema,
  RoomsInputSchema,
  TodosSchema,
  VendorInputSchema,
  VendorSchema,
  VendorSummarySchema,
} from '@app/shared';
import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import type { AttachmentsService } from '../attachments/attachments.service.ts';
import type { PhotosService } from '../photos/photos.service.ts';
import type { CircuitsService } from '../circuits/circuits.service.ts';
import type { ChecklistService } from '../checklist/checklist.service.ts';
import type { ComponentsService } from '../components/components.service.ts';
import type { DocumentsService } from '../documents/documents.service.ts';
import type { LeasesService } from '../rentals/leases.service.ts';
import type { RequestsService } from '../rentals/requests.service.ts';
import type { RentalSummaryService } from '../rentals/summary.service.ts';
import type { FindService } from '../find/find.service.ts';
import type { HomesService } from '../homes/homes.service.ts';
import type { MaintenanceService } from '../maintenance/maintenance.service.ts';
import type { PaymentsService } from '../payments/payments.service.ts';
import type { PlansService } from '../plans/plans.service.ts';
import type { ProjectsService } from '../projects/projects.service.ts';
import type { RoomsService } from '../rooms/rooms.service.ts';
import type { SummaryService } from '../summary/summary.service.ts';
import type { TodosService } from '../todos/todos.service.ts';
import type { VendorsService } from '../vendors/vendors.service.ts';

export interface McpServices {
  homes: HomesService;
  rooms: RoomsService;
  vendors: VendorsService;
  components: ComponentsService;
  projects: ProjectsService;
  summary: SummaryService;
  todos: TodosService;
  find: FindService;
  maintenance: MaintenanceService;
  payments: PaymentsService;
  plans: PlansService;
  attachments: AttachmentsService;
  leases: LeasesService;
  requests: RequestsService;
  rentalSummary: RentalSummaryService;
  documents: DocumentsService;
  checklist: ChecklistService;
  circuits: CircuitsService;
  photos: PhotosService;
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
    'add_home',
    {
      title: 'Add a home',
      description:
        'Add a home to the user\'s account (e.g. a house they used to live in and now rent out, or a new one): its name (often the address, "621 W Barry Ave, Apt 201"), address and year built. The user becomes its owner; displayName is how they appear to its household and defaults to the name they use in their other homes. Then record its history with set_home_periods (when they lived there, when it was rented) and its leases with add_lease. Check list_homes first so the same home isn\'t added twice.',
      inputSchema: AddHomeInputSchema,
      outputSchema: HomeSchema,
    },
    async ({ displayName, ...home }) =>
      result(
        await services.homes.create(userId, {
          ...home,
          displayName: displayName ?? (await services.homes.displayNameFor(userId)) ?? 'Owner',
        }),
      ),
  );

  server.registerTool(
    'update_home',
    {
      title: 'Update a home',
      description: "Change a home's name, address or year built (send all three; owners only).",
      inputSchema: homeParams.extend(UpdateHomeSchema.shape),
      outputSchema: HomeSchema,
      annotations: { idempotentHint: true },
    },
    async ({ homeId, ...input }) => result(await services.homes.update(userId, homeId, input)),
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
        "Record work done on a home, often from an invoice or receipt the user shares. From an invoice, fill in the vendor, the date the work was done (completedOn), the total (costCents), the invoice number, where the invoice is kept (invoiceUrl, e.g. its Google Drive link, if the user gives one; set noInvoice when the contractor gave none), any other files the user shares for the job in attachments (quotes, receipts, photos, warranty documents, further invoices, each with a kind and a name), any warranty, and each line as a line item with its kind (item, tax, fee, discount or credit; discounts and credits are stored as negative amounts); summarise the job in the title. Amounts are in cents (or a dollar string such as \"1,250.00\"). Give the room and vendor by name (roomName, vendorName) and the components by name in newComponents (with what was done, and any make, model, serial number and location on the invoice): each is matched to an existing record, ignoring case and words like \"LLC\", or created, all in one step that leaves nothing behind if it fails. Use roomId, vendorId and components only for ids you already have. List each warranty separately (kind: parts, labor, workmanship, manufacturer or other; an end date or lifetime; componentName for the component it covers). Record each payment the invoice or the user shows in payments (date, amount, method such as zelle or check, account, reference); use amountPaidCents and paymentMethod only for a total with no dates. Leaving both payments and amountPaidCents empty means the job was paid in full: for an invoice that is unpaid or partly paid, set amountPaidCents to what has been paid so far (0 if nothing), so the rest shows under To do as a balance owed. Set costEstimated when the total is the user’s recollection rather than from an invoice. Set completedOn to when the work was done, invoiceDate to the date printed on the invoice if different, and dateApproximate when the date is a guess. The same vendor’s invoice number is refused as a duplicate unless allowDuplicate is set. Name the components the work replaced, installed, repaired or serviced. A component is a slot (“Furnace – 2nd floor”) filled by one unit at a time: when the action is replaced, the outgoing unit's make, model, serial number and install date are archived as a previous unit (so earlier work stays with it) and the component takes the new unit's make, model and serial number from newComponents, installed on completedOn. Logging an older replacement after a newer one changes nothing about the current unit. For a home that was rented out when the work was done, set taxTreatment: repair (fixing or maintaining) or improvement (adding value or extending life; capitalized). A job by the vendor of an active service plan is linked to the plan automatically (or give servicePlanId); set planVisit when it used one of the plan's included visits (a tune-up). Before logging an invoice, check list_projects for one with the same invoice number so it isn't logged twice, and confirm anything you couldn't read with the user. If the result has warnings (such as line items that don't add up to the total), tell the user.",
      inputSchema: homeParams.extend(LogProjectInputSchema.shape),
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
    'list_todos',
    {
      title: 'List what is missing',
      description:
        'Records that are not complete or need attention: components without a model number (needed to look up manuals and parts), projects with no invoice link and no note that there is no invoice, projects whose line items don’t add up, balances still owed, maintenance due within 30 days, major equipment with no nameplate photo, projects with an estimated total or approximate date to confirm, payments not matched to a job, service plans renewing within 30 days, plans with included visits still unused in a term ending within 90 days, leases ending within 60 days, open tenant requests, home documents expiring within 30 days, and jobs done while rented that aren’t yet marked repair or improvement. Fix them with set_component_model, set_project_invoice, update_project, mark_maintenance_done and update_payment.',
      inputSchema: homeParams,
      outputSchema: TodosSchema,
      annotations: { readOnlyHint: true },
    },
    async ({ homeId }) => result(await services.todos.list(userId, homeId)),
  );

  server.registerTool(
    'set_project_invoice',
    {
      title: 'Record where the invoice is',
      description:
        'Set where a project’s invoice is kept (invoiceUrl, a full https link such as its Google Drive file), or mark that there is no invoice (noInvoice: true) when the contractor gave none. Leaves the rest of the project as it is.',
      inputSchema: HomeItemParamsSchema.extend(ProjectInvoiceInputSchema.in.shape),
      outputSchema: ProjectDetailSchema,
      annotations: { idempotentHint: true },
    },
    async ({ homeId, id, ...input }) =>
      result(
        await services.projects.setInvoice(
          userId,
          homeId,
          id,
          ProjectInvoiceInputSchema.parse(input),
        ),
      ),
  );

  server.registerTool(
    'set_tax_treatment',
    {
      title: 'Mark a rental job repair or improvement',
      description:
        'For a job done while the home was rented, mark it a repair (fixing or maintaining: expensed that year) or an improvement (adding value, extending life or adapting to a new use: capitalized), leaving the rest of the job as it is. Ask the user when it isn’t clear.',
      inputSchema: HomeItemParamsSchema.extend(TaxTreatmentInputSchema.shape),
      outputSchema: ProjectDetailSchema,
      annotations: { idempotentHint: true },
    },
    async ({ homeId, id, ...input }) =>
      result(await services.projects.setTaxTreatment(userId, homeId, id, input)),
  );

  server.registerTool(
    'set_component_model',
    {
      title: 'Set a model number',
      description:
        'Fill in a component’s model number (from its label, manual or invoice), leaving the rest as it is.',
      inputSchema: HomeItemParamsSchema.extend(ComponentModelInputSchema.shape),
      outputSchema: ComponentDetailSchema,
      annotations: { idempotentHint: true },
    },
    async ({ homeId, id, ...input }) =>
      result(await services.components.setModel(userId, homeId, id, input)),
  );

  server.registerTool(
    'replace_component_unit',
    {
      title: 'Record a replacement unit',
      description:
        'A new unit took a component’s place (a new furnace in the same slot) without logging a job for it: archives the current make, model, serial number and install date as a previous unit and records the new one, installed on replacedOn. Prefer log_project with action replaced when there is an invoice or job to record.',
      inputSchema: HomeItemParamsSchema.extend(ComponentReplaceInputSchema.shape),
      outputSchema: ComponentDetailSchema,
    },
    async ({ homeId, id, ...input }) =>
      result(await services.components.replace(userId, homeId, id, input)),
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
      description:
        'One component with its full history of replacements, repairs and service, and the previous units it replaced (each history entry has the unitId it was done on, or null for the current unit).',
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
      description:
        'Add a component to track, such as "Water heater" or "Roof". Only name and category are required: leave out anything not known yet. Set catalogKey to its home checklist item, and alsoCatalogKeys for other items the same device is (a Nest Protect is smoke_detectors and also co_detectors). condition is working (the default), needs_repair or not_working.',
      inputSchema: homeParams.extend(
        ComponentInputSchema.partial().required({ name: true, category: true }).shape,
      ),
      outputSchema: ComponentDetailSchema,
    },
    async ({ homeId, ...input }) =>
      result(await services.components.create(userId, homeId, ComponentInputSchema.parse(input))),
  );

  server.registerTool(
    'update_component',
    {
      title: 'Update a component',
      description:
        'Change a component’s details (name, category, room, location, checklist items, condition, make, model, serial number, manufacture date, install date, expected life, warranty end, notes). Mark something broken with condition needs_repair or not_working (and back to working once fixed); alsoCatalogKeys replaces the other checklist items it counts for. Send only the fields that change: those left out keep their values, and null clears one.',
      inputSchema: HomeItemParamsSchema.extend(ComponentInputSchema.partial().shape),
      outputSchema: ComponentDetailSchema,
      annotations: { idempotentHint: true },
    },
    async ({ homeId, id, ...changes }) =>
      result(await services.components.patch(userId, homeId, id, changes)),
  );

  server.registerTool(
    'get_panel_directory',
    {
      title: 'Get a panel’s circuit directory',
      description:
        'The breakers in an electrical panel or subpanel (a component: find it with list_components), in slot order: each with its position ("7", "1/3" for a 2-pole 240 V breaker, "14A" for half of a tandem), amps, breaker type, label, the rooms and components it powers, and testedOn (null while it’s only copied from the panel label). For a subpanel, fedBy is the breaker in another panel that feeds it.',
      inputSchema: HomeItemParamsSchema.describe('id is the panel component’s id.'),
      outputSchema: PanelDirectorySchema,
      annotations: { readOnlyHint: true },
    },
    async ({ homeId, id }) => result(await services.circuits.directory(userId, homeId, id)),
  );

  server.registerTool(
    'list_circuits',
    {
      title: 'Find breakers',
      description:
        'Breakers across all the home’s panels, optionally only those in one panel (panelId), powering a room (roomId) or component (componentId), or whose label, notes, rooms or components contain words (q, e.g. "freezer"). Use it to answer "which breaker is the garage on?". A component’s own breakers are also in get_component (poweredBy).',
      inputSchema: homeParams.extend(CircuitListQuerySchema.shape),
      outputSchema: z.object({ circuits: CircuitSchema.array() }),
      annotations: { readOnlyHint: true },
    },
    async ({ homeId, ...query }) =>
      result({ circuits: await services.circuits.list(userId, homeId, query) }),
  );

  server.registerTool(
    'add_circuits',
    {
      title: 'Add breakers to a panel',
      description:
        'Add breakers to an electrical panel’s directory (id is the panel component; add one with add_component and catalogKey "electrical_panel" if it isn’t there yet). Panels number slots odd down the left and even down the right; slot is the first slot a breaker takes, and a 2-pole (240 V) breaker has poles 2 and also takes slot + 2. A tandem breaker is half a slot: tandem "A" (top) or "B" (bottom). breakerType is standard, gfci, afci or dual. Copying a photo of the panel’s door label: enter each line with the label as written, link the rooms (roomIds from list_rooms) and components (componentIds, e.g. the water heater or a subpanel the breaker feeds) it clearly powers, and leave testedOn empty: only set testedOn (today’s date) when the user switched the breaker off and checked. Breakers that would overlap are refused as a whole; nothing is added.',
      inputSchema: HomeItemParamsSchema.extend(AddCircuitsInputSchema.shape),
      outputSchema: PanelDirectorySchema,
    },
    async ({ homeId, id, ...input }) =>
      result(await services.circuits.add(userId, homeId, id, input)),
  );

  server.registerTool(
    'update_circuit',
    {
      title: 'Update a breaker',
      description:
        'Change a breaker (id from get_panel_directory or list_circuits): its slot, poles, tandem half, amps, breaker type, label, notes, testedOn, or the rooms and components it powers (roomIds and componentIds replace the lists). Send only the fields that change: those left out keep their values, and null clears one. While the user tests breakers, set testedOn to today’s date for each one they confirm, and fix the label and rooms to what they found.',
      inputSchema: HomeItemParamsSchema.extend(CircuitPatchSchema.shape),
      outputSchema: CircuitSchema,
      annotations: { idempotentHint: true },
    },
    async ({ homeId, id, ...changes }) =>
      result(await services.circuits.patch(userId, homeId, id, changes)),
  );

  server.registerTool(
    'delete_circuit',
    {
      title: 'Remove a breaker',
      description: 'Remove a breaker from its panel’s directory. Confirm with the user.',
      inputSchema: HomeItemParamsSchema,
      annotations: { destructiveHint: true },
    },
    async ({ homeId, id }) => {
      await services.circuits.remove(userId, homeId, id);
      return { content: [{ type: 'text' as const, text: `Removed breaker ${id}.` }] };
    },
  );

  server.registerTool(
    'add_component_checks',
    {
      title: 'Add things to check on a component',
      description:
        'Note open questions about a component to look into on the next walkthrough ("test the GFCI", "do the cross handles do anything?", "read the manufacture date"), instead of putting them in its notes. They show on the component and in list_todos until resolved with update_component_check.',
      inputSchema: HomeItemParamsSchema.extend(AddComponentChecksInputSchema.shape),
      outputSchema: ComponentDetailSchema,
    },
    async ({ homeId, id, ...input }) =>
      result(await services.components.addChecks(userId, homeId, id, input)),
  );

  server.registerTool(
    'update_component_check',
    {
      title: 'Resolve or change a check',
      description:
        'Record what was found for a check on a component (id is the component, checkId the check from get_component or list_todos): set doneOn to the date it was checked and answer to what was found, or change its text. Send only the fields that change. If the answer belongs in the component’s details (a model number, a manufacture date) also update the component.',
      inputSchema: ComponentCheckParamsSchema.extend(ComponentCheckInputSchema.partial().shape),
      outputSchema: ComponentCheckSchema,
      annotations: { idempotentHint: true },
    },
    async ({ homeId, id, checkId, ...changes }) =>
      result(await services.components.patchCheck(userId, homeId, id, checkId, changes)),
  );

  server.registerTool(
    'delete_component_check',
    {
      title: 'Remove a check',
      description: 'Remove a check from a component (one no longer worth doing).',
      inputSchema: ComponentCheckParamsSchema,
      annotations: { destructiveHint: true },
    },
    async ({ homeId, id, checkId }) => {
      await services.components.removeCheck(userId, homeId, id, checkId);
      return { content: [{ type: 'text' as const, text: `Removed check ${checkId}.` }] };
    },
  );

  server.registerTool(
    'set_component_room_notes',
    {
      title: 'Set a component’s notes room by room',
      description:
        'For a whole-house component (Windows, Ductwork, Flooring, Light fixtures…), record what it is like in each room as its own note ("Bedroom: 2 double-hung, one painted shut") instead of one long notes field. Each note replaces that room’s note; an empty or null note removes it; rooms left out stay as they are. Rooms by id (list_rooms). The notes show on the component and on each room.',
      inputSchema: HomeItemParamsSchema.extend(ComponentRoomNotesInputSchema.shape),
      outputSchema: ComponentDetailSchema,
      annotations: { idempotentHint: true },
    },
    async ({ homeId, id, ...input }) =>
      result(await services.components.setRoomNotes(userId, homeId, id, input)),
  );

  server.registerTool(
    'add_room_photos',
    {
      title: 'Add photos of a room',
      description:
        'Attach photos of a room itself (not of one component) as links, each with a kind (usually overview or issue), caption and date taken. Give alsoComponentIds for components the photo shows. A link already in the home (a component’s photo) is tagged with the room instead of being added again. The room’s photos are listed in list_rooms.',
      inputSchema: HomeItemParamsSchema.extend(AddRoomPhotosInputSchema.shape).describe(
        'id is the room’s id.',
      ),
      outputSchema: z.object({ photos: ComponentPhotoSchema.array() }),
    },
    async ({ homeId, id, ...input }) =>
      result({ photos: await services.photos.addToRoom(userId, homeId, id, input) }),
  );

  server.registerTool(
    'update_photo',
    {
      title: 'Update a photo',
      description:
        'Change a photo (id from get_component or list_rooms) wherever it’s shown: its kind, caption, date taken, the room it shows (roomId), or the other components it shows (alsoComponentIds replaces them). Send only what changes. To fix a photo attached twice, tag the one with the other component and delete the duplicate with delete_photo.',
      inputSchema: HomeItemParamsSchema.extend(PhotoPatchSchema.shape),
      outputSchema: ComponentPhotoSchema,
      annotations: { idempotentHint: true },
    },
    async ({ homeId, id, ...changes }) =>
      result(await services.photos.patch(userId, homeId, id, changes)),
  );

  server.registerTool(
    'delete_photo',
    {
      title: 'Delete a photo',
      description:
        'Delete a photo everywhere it shows (its component, the components it’s tagged with and its room); the file itself stays where it is. Confirm with the user.',
      inputSchema: HomeItemParamsSchema,
      annotations: { destructiveHint: true },
    },
    async ({ homeId, id }) => {
      await services.photos.remove(userId, homeId, id);
      return { content: [{ type: 'text' as const, text: `Deleted photo ${id}.` }] };
    },
  );

  server.registerTool(
    'list_rooms',
    {
      title: 'List rooms',
      description:
        'The rooms of a home with their spending, components, breakers, whole-house components’ notes for each room, and photos of the room.',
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
    'add_rooms',
    {
      title: 'Add several rooms',
      description:
        'Add several rooms in one step, e.g. when setting up a home. Refuses them all if a name already exists or repeats.',
      inputSchema: homeParams.extend(RoomsInputSchema.shape),
      outputSchema: z.object({ rooms: RoomSchema.array() }),
    },
    async ({ homeId, ...input }) =>
      result({ rooms: await services.rooms.createMany(userId, homeId, input) }),
  );

  server.registerTool(
    'update_room',
    {
      title: 'Rename a room',
      description: 'Rename a room or change its floor or area. Send both name and floor.',
      inputSchema: HomeItemParamsSchema.extend(RoomInputSchema.shape),
      outputSchema: RoomSchema,
      annotations: { idempotentHint: true },
    },
    async ({ homeId, id, ...input }) =>
      result(await services.rooms.update(userId, homeId, id, input)),
  );

  server.registerTool(
    'delete_room',
    {
      title: 'Delete a room',
      description:
        'Delete a room (e.g. a duplicate). Its projects and components stay, without a room: to merge two rooms, move them with update_project and update_component first. Confirm with the user.',
      inputSchema: HomeItemParamsSchema,
      annotations: { destructiveHint: true },
    },
    async ({ homeId, id }) => {
      await services.rooms.remove(userId, homeId, id);
      return { content: [{ type: 'text', text: `Deleted room ${id}` }] };
    },
  );

  server.registerTool(
    'find_by_name',
    {
      title: 'Find by name',
      description:
        'Look up a room, vendor or component by roughly its name: exact matches ignore case, punctuation and words like "LLC"; close matches catch typos and partial names. Use it to match an invoice to existing records.',
      inputSchema: homeParams.extend(FindQuerySchema.shape),
      outputSchema: FindResultSchema,
      annotations: { readOnlyHint: true },
    },
    async ({ homeId, ...query }) => result(await services.find.find(userId, homeId, query)),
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

  server.registerTool(
    'update_vendor',
    {
      title: 'Update a vendor',
      description:
        'Rename a vendor or change its contact details and people (contacts: sales reps, technicians, the office, each with role, phone and email). This replaces them all, contacts included: call list_vendors first and send back every field, changing only what is new.',
      inputSchema: HomeItemParamsSchema.extend(VendorInputSchema.shape),
      outputSchema: VendorSchema,
      annotations: { idempotentHint: true },
    },
    async ({ homeId, id, ...input }) =>
      result(await services.vendors.update(userId, homeId, id, input)),
  );

  server.registerTool(
    'delete_vendor',
    {
      title: 'Delete a vendor',
      description:
        'Delete a vendor (e.g. a duplicate). Its projects stay, without a vendor: move them to the right vendor with update_project first. Confirm with the user.',
      inputSchema: HomeItemParamsSchema,
      annotations: { destructiveHint: true },
    },
    async ({ homeId, id }) => {
      await services.vendors.remove(userId, homeId, id);
      return { content: [{ type: 'text', text: `Deleted vendor ${id}` }] };
    },
  );

  server.registerTool(
    'list_maintenance',
    {
      title: 'List maintenance',
      description:
        'Recurring upkeep for a home ("clean the dryer vent every 12 months"), with when each was last done and is next due. Never-done tasks come first, then the soonest due.',
      inputSchema: homeParams,
      outputSchema: z.object({ tasks: MaintenanceTaskSchema.array() }),
      annotations: { readOnlyHint: true },
    },
    async ({ homeId }) => result({ tasks: await services.maintenance.list(userId, homeId) }),
  );

  server.registerTool(
    'add_maintenance',
    {
      title: 'Add maintenance',
      description:
        'Add recurring upkeep, e.g. from an invoice that says "service the backup pump twice a year" (intervalMonths 6) or "replace the humidifier water panel yearly" (12). Link it to the component it is for, and set lastDoneOn if it was just done.',
      inputSchema: homeParams.extend(MaintenanceInputSchema.shape),
      outputSchema: MaintenanceTaskSchema,
    },
    async ({ homeId, ...input }) =>
      result(await services.maintenance.create(userId, homeId, input)),
  );

  server.registerTool(
    'update_maintenance',
    {
      title: 'Update maintenance',
      description:
        'Change a maintenance task. This replaces it: send every field from list_maintenance, changing only what is new.',
      inputSchema: HomeItemParamsSchema.extend(MaintenanceInputSchema.shape),
      outputSchema: MaintenanceTaskSchema,
      annotations: { idempotentHint: true },
    },
    async ({ homeId, id, ...input }) =>
      result(await services.maintenance.update(userId, homeId, id, input)),
  );

  server.registerTool(
    'mark_maintenance_done',
    {
      title: 'Mark maintenance done',
      description:
        'Record that a maintenance task was done (doneOn, or today), so it is next due one interval later.',
      inputSchema: HomeItemParamsSchema.extend(MaintenanceDoneSchema.shape),
      outputSchema: MaintenanceTaskSchema,
    },
    async ({ homeId, id, ...input }) =>
      result(await services.maintenance.markDone(userId, homeId, id, input)),
  );

  server.registerTool(
    'delete_maintenance',
    {
      title: 'Delete maintenance',
      description: 'Delete a maintenance task that no longer applies. Confirm with the user.',
      inputSchema: HomeItemParamsSchema,
      annotations: { destructiveHint: true },
    },
    async ({ homeId, id }) => {
      await services.maintenance.remove(userId, homeId, id);
      return { content: [{ type: 'text', text: `Deleted maintenance task ${id}` }] };
    },
  );

  server.registerTool(
    'list_payments',
    {
      title: 'List payments',
      description:
        'Payments recorded for a home, oldest first: each with its date, amount, method (and the card or check number), account, reference number, and the project it paid for (null if not matched to one yet). Filter by projectId or vendorId, or set unmatched to see payments not yet matched to a job.',
      inputSchema: homeParams.extend({
        projectId: IdSchema.optional(),
        vendorId: IdSchema.optional(),
        unmatched: z.boolean().optional(),
      }),
      outputSchema: z.object({ payments: PaymentSchema.array() }),
      annotations: { readOnlyHint: true },
    },
    async ({ homeId, ...query }) =>
      result({ payments: await services.payments.list(userId, homeId, query) }),
  );

  server.registerTool(
    'add_payments',
    {
      title: 'Record payments',
      description:
        'Record one or more payments, e.g. each installment of a job or the lines of a bank export (CSV) the user shares. Each has the date paid (paidOn), amount (amountCents, in cents or a dollar string), method (card, check, cash, zelle, venmo, paypal, apple_pay, transfer for a bank ACH transfer or wire, financing or other) with the card or check number in methodDetail ("Amex …1001", "1042"), the account it came from ("Joint checking …7586"), the confirmation or transaction number (reference) and a note. Give projectId when you know the job it paid for, or servicePlanId for a membership or contract fee (kept apart from job costs), or leaseId for a lease’s cost such as a deposit returned; for a rental’s spending that isn’t a job (insurance, property tax, utilities, management) set expenseCategory; otherwise give the vendor (vendorId, or vendorName, matched like log_project or created) and it waits under To do as unmatched. A project\'s amount paid, balance and paid-off date are calculated from its payments. Payments matching one already recorded (same date and amount, and the same reference if both have one) are skipped and listed under duplicates, so re-importing the same export is safe; set allowDuplicate only for a genuine second identical payment. To match imported payments to jobs, compare each vendor\'s unmatched payments with its projects\' totals and balances, and confirm uncertain matches with the user before update_payment.',
      inputSchema: homeParams.extend(AddPaymentsInputSchema.shape),
      outputSchema: AddPaymentsResultSchema,
    },
    async ({ homeId, ...input }) => result(await services.payments.add(userId, homeId, input)),
  );

  server.registerTool(
    'update_payment',
    {
      title: 'Correct or match a payment',
      description:
        "Replace a payment's details (send every field, starting from list_payments). Set projectId to match an unmatched payment to the job it paid for, or null to unmatch it.",
      inputSchema: HomeItemParamsSchema.extend(PaymentInputSchema.shape),
      outputSchema: PaymentSchema,
      annotations: { idempotentHint: true },
    },
    async ({ homeId, id, ...input }) =>
      result(await services.payments.update(userId, homeId, id, input)),
  );

  server.registerTool(
    'delete_payment',
    {
      title: 'Delete a payment',
      description: 'Delete a payment recorded by mistake. Confirm with the user.',
      inputSchema: HomeItemParamsSchema,
      annotations: { destructiveHint: true },
    },
    async ({ homeId, id }) => {
      await services.payments.remove(userId, homeId, id);
      return { content: [{ type: 'text', text: `Deleted payment ${id}` }] };
    },
  );

  server.registerTool(
    'list_plans',
    {
      title: 'List service plans',
      description:
        'Service plans of a home: maintenance memberships (e.g. an HVAC club), service contracts, home warranties, pest control, lawn care, chimney, alarm monitoring and water treatment. Each with its vendor, term, renewal date, price, status, benefits (included visits and how many are used this term, discount, extended labor warranty, priority service, waived trip fee), the components it covers and what has been paid for it.',
      inputSchema: homeParams,
      outputSchema: z.object({ plans: PlanSchema.array() }),
      annotations: { readOnlyHint: true },
    },
    async ({ homeId }) => result({ plans: await services.plans.list(userId, homeId) }),
  );

  server.registerTool(
    'get_plan',
    {
      title: 'Get a service plan',
      description:
        'One service plan with the jobs done under it (and which used an included visit) and its own payments.',
      inputSchema: HomeItemParamsSchema,
      outputSchema: PlanDetailSchema,
      annotations: { readOnlyHint: true },
    },
    async ({ homeId, id }) => result(await services.plans.get(userId, homeId, id)),
  );

  server.registerTool(
    'add_plan',
    {
      title: 'Add a service plan',
      description:
        "Record a membership, service contract or home warranty from its agreement, invoice or payments. Give the vendor (vendorId, or vendorName matched like log_project's), the plan's name, kind, start date, term in months (null if open-ended), whether it auto-renews, price and billing (monthly, quarterly, yearly, per_term or one_time), and its benefits as fields, not notes: includedVisits per term with visitLabel (\"tune-up\"), discountPercent, laborWarrantyMonths (the labor warranty on the vendor's work during the plan), priorityService and waivedTripFee. List the components it covers in componentIds. Included visits become a maintenance task. Jobs logged afterwards by the plan's vendor during the plan are linked to it automatically: its labor warranty is applied and its discount checked against the invoice; set planVisit on log_project for a job that used an included visit. Record the plan's own fees with add_payments and servicePlanId, which keeps them apart from job costs.",
      inputSchema: homeParams.extend(PlanInputSchema.shape),
      outputSchema: PlanDetailSchema,
    },
    async ({ homeId, ...input }) => result(await services.plans.create(userId, homeId, input)),
  );

  server.registerTool(
    'update_plan',
    {
      title: 'Update a service plan',
      description:
        "Replace a plan's details (send every field, starting from get_plan; componentIds is the full list of covered components). Use it to renew, cancel (status cancelled with endedOn) or mark a plan lapsed.",
      inputSchema: HomeItemParamsSchema.extend(PlanInputSchema.shape),
      outputSchema: PlanDetailSchema,
      annotations: { idempotentHint: true },
    },
    async ({ homeId, id, ...input }) =>
      result(await services.plans.update(userId, homeId, id, input)),
  );

  server.registerTool(
    'delete_plan',
    {
      title: 'Delete a service plan',
      description:
        'Delete a plan recorded by mistake; its jobs and payments stay, unlinked. Confirm with the user. To end a real plan, use update_plan with status cancelled instead.',
      inputSchema: HomeItemParamsSchema,
      annotations: { destructiveHint: true },
    },
    async ({ homeId, id }) => {
      await services.plans.remove(userId, homeId, id);
      return { content: [{ type: 'text', text: `Deleted plan ${id}` }] };
    },
  );

  server.registerTool(
    'add_attachments',
    {
      title: 'Attach files to a job',
      description:
        'Attach one or more files to a job as links (https, such as a Google Drive file the user shares): the invoice (or several, e.g. a deposit and a final invoice), quotes, receipts, photos, warranty documents, manuals and contracts. Each has a kind (invoice, quote, receipt, photo, warranty, manual, contract or other), a short name ("Final invoice #4471", "Before photo") and an optional note. An attached invoice counts as the job\'s invoice on file. A link already attached to the job is skipped. Returns all of the job\'s attachments.',
      inputSchema: homeParams
        .extend({ projectId: IdSchema })
        .extend(AddAttachmentsInputSchema.shape),
      outputSchema: z.object({ attachments: AttachmentSchema.array() }),
    },
    async ({ homeId, projectId, ...input }) =>
      result({
        attachments: await services.attachments.add(userId, homeId, projectId, input),
      }),
  );

  server.registerTool(
    'update_attachment',
    {
      title: 'Correct an attachment',
      description: "Replace an attachment's kind, name, link and note (get them from get_project).",
      inputSchema: AttachmentParamsSchema.extend(AttachmentInputSchema.shape),
      outputSchema: AttachmentSchema,
      annotations: { idempotentHint: true },
    },
    async ({ homeId, projectId, id, ...input }) =>
      result(await services.attachments.update(userId, homeId, projectId, id, input)),
  );

  server.registerTool(
    'delete_attachment',
    {
      title: 'Remove an attachment',
      description:
        'Remove a file from a job (only the link here; the file itself stays where it is). Confirm with the user.',
      inputSchema: AttachmentParamsSchema,
      annotations: { destructiveHint: true },
    },
    async ({ homeId, projectId, id }) => {
      await services.attachments.remove(userId, homeId, projectId, id);
      return { content: [{ type: 'text', text: `Removed attachment ${id}` }] };
    },
  );

  server.registerTool(
    'set_home_periods',
    {
      title: 'Record when a home was lived in or rented',
      description:
        "Set the whole history of how a home was used: periods when the household lived there (residence) and when it was rented out (rental), each with a start and, except the current one, an end. Replaces what was recorded. Jobs are then marked as done while lived in or while rented, which matters for a rental's taxes.",
      inputSchema: homeParams.extend(HomePeriodsInputSchema.shape),
      outputSchema: z.object({ periods: HomePeriodSchema.array() }),
      annotations: { idempotentHint: true },
    },
    async ({ homeId, ...input }) =>
      result({ periods: await services.leases.setPeriods(userId, homeId, input) }),
  );

  server.registerTool(
    'list_leases',
    {
      title: 'List leases',
      description:
        "A rental home's leases, newest first: each set of tenants with the lease dates, rent, deposit, the broker who placed them and their fee, the lease's status (upcoming, current or ended), rent received and open requests.",
      inputSchema: homeParams,
      outputSchema: z.object({ leases: LeaseSchema.array() }),
      annotations: { readOnlyHint: true },
    },
    async ({ homeId }) => result({ leases: await services.leases.list(userId, homeId) }),
  );

  server.registerTool(
    'get_lease',
    {
      title: 'Get a lease',
      description:
        "One lease with its terms, what was due and received month by month (schedule), the rent, deposits and fees received, payments made for it and its tenants' requests.",
      inputSchema: HomeItemParamsSchema,
      outputSchema: LeaseDetailSchema,
      annotations: { readOnlyHint: true },
    },
    async ({ homeId, id }) => result(await services.leases.get(userId, homeId, id)),
  );

  server.registerTool(
    'add_lease',
    {
      title: 'Add a lease',
      description:
        "Record a set of tenants' lease, e.g. from the signed lease the user shares. terms holds the original lease first and then each renewal, in order: each with its start and end (empty end for month-to-month), monthly rent, the date it was signed, the broker's fee for it (a renewal fee for a renewal), the signed document (documentId, from add_documents with kind lease), and any recurring charges on top of rent with the months they apply (e.g. Parking, $100, months [6,7,8,9,10] or \"6-10\"; empty months for every month). Rent due each month is worked out from the terms and charges and compared with rent received. Also give the tenants (names, emails, phones), the security deposit and the broker who found them (brokerVendorId, or brokerName matched like log_project's). Set movedOutOn when tenants leave.",
      inputSchema: homeParams.extend(LeaseInputSchema.shape),
      outputSchema: LeaseDetailSchema,
    },
    async ({ homeId, ...input }) =>
      result(await services.leases.create(userId, homeId, LeaseInputSchema.parse(input))),
  );

  server.registerTool(
    'update_lease',
    {
      title: 'Update a lease',
      description:
        "Replace a lease's details (send every field, starting from get_lease; terms and tenants are full lists). To renew, add a term after the last with its new dates, rent, signing date, renewal fee and charges; record a move-out with movedOutOn.",
      inputSchema: HomeItemParamsSchema.extend(LeaseInputSchema.shape),
      outputSchema: LeaseDetailSchema,
      annotations: { idempotentHint: true },
    },
    async ({ homeId, id, ...input }) =>
      result(await services.leases.update(userId, homeId, id, LeaseInputSchema.parse(input))),
  );

  server.registerTool(
    'add_rent_payments',
    {
      title: 'Record rent received',
      description:
        "Record money received from a lease's tenants, one or many (e.g. a year of rent from a bank export): kind (rent, deposit, late_fee or other), date received, amount, the month rent is for (forMonth, its first day), method and reference. Deposits are kept apart from income. A payment matching one already recorded (same kind, date and amount) is skipped, so an export can be re-imported.",
      inputSchema: HomeItemParamsSchema.extend(AddRentPaymentsInputSchema.shape),
      outputSchema: LeaseDetailSchema,
    },
    async ({ homeId, id, ...input }) =>
      result(await services.leases.addRent(userId, homeId, id, input)),
  );

  server.registerTool(
    'list_requests',
    {
      title: 'List tenant requests',
      description:
        'Fixes and upgrades tenants asked for, newest first, each with its lease, status (new, scheduled, done or declined), resolution and the job that dealt with it. Set open to see only those not yet done or declined.',
      inputSchema: homeParams.extend({ open: z.boolean().optional() }),
      outputSchema: z.object({ requests: TenantRequestSchema.array() }),
      annotations: { readOnlyHint: true },
    },
    async ({ homeId, open }) =>
      result({ requests: await services.requests.list(userId, homeId, open ?? false) }),
  );

  server.registerTool(
    'add_request',
    {
      title: 'Log a tenant request',
      description:
        "Log a fix or upgrade a tenant asked for (e.g. from their email or text the user shares): the date asked, kind (repair or upgrade), a short title, details, and the lease it came under (leaseId; the current lease if the user doesn't say). Status starts as new.",
      inputSchema: homeParams.extend(TenantRequestInputSchema.shape),
      outputSchema: TenantRequestSchema,
    },
    async ({ homeId, ...input }) => result(await services.requests.create(userId, homeId, input)),
  );

  server.registerTool(
    'update_request',
    {
      title: 'Update a tenant request',
      description:
        "Replace a request's details (send every field, starting from list_requests): move it to scheduled or done, link the job that dealt with it (projectId, from log_project), or decline it with the reason in resolution. resolvedOn defaults to today when it's done or declined.",
      inputSchema: HomeItemParamsSchema.extend(TenantRequestInputSchema.shape),
      outputSchema: TenantRequestSchema,
      annotations: { idempotentHint: true },
    },
    async ({ homeId, id, ...input }) =>
      result(await services.requests.update(userId, homeId, id, input)),
  );

  server.registerTool(
    'get_rental_summary',
    {
      title: 'Rental year for taxes',
      description:
        "A rental home's year: days rented, rent and fees received (deposits shown apart), expenses by Schedule E category (repair jobs, payments with an expenseCategory, broker fees), improvements made while rented (capitalized, not expensed) and jobs done while rented that aren't yet marked repair or improvement. Mark those with set_tax_treatment, and categorize non-job spending such as insurance with add_payments (expenseCategory). It organizes records for the user's tax preparer; it isn't tax advice.",
      inputSchema: homeParams.extend({ year: z.number().int().min(1900).max(2200) }),
      outputSchema: RentalYearSummarySchema,
      annotations: { readOnlyHint: true },
    },
    async ({ homeId, year }) => result(await services.rentalSummary.year(userId, homeId, year)),
  );

  server.registerTool(
    'list_documents',
    {
      title: 'List home documents',
      description:
        "A home's own paperwork (not a job's files): insurance policies, leases, the deed, permits, inspections, property tax and HOA documents, each with its link, expiry and the lease it belongs to.",
      inputSchema: homeParams,
      outputSchema: z.object({ documents: HomeDocumentSchema.array() }),
      annotations: { readOnlyHint: true },
    },
    async ({ homeId }) => result({ documents: await services.documents.list(userId, homeId) }),
  );

  server.registerTool(
    'add_documents',
    {
      title: 'Add home documents',
      description:
        "List documents about the home itself as links (e.g. Google Drive files the user shares): proof of insurance, a signed lease (with leaseId), the deed, permits, inspection reports, property tax bills, HOA documents, utility accounts. Each has a kind (insurance, lease, deed, permit, inspection, tax, hoa, utility or other), a name and, for anything that lapses such as an insurance policy, its expiresOn so To do warns before it does. A link already listed is skipped. For a job's invoice, quote or photos use add_attachments instead.",
      inputSchema: homeParams.extend(AddDocumentsInputSchema.shape),
      outputSchema: z.object({ documents: HomeDocumentSchema.array() }),
    },
    async ({ homeId, ...input }) =>
      result({ documents: await services.documents.add(userId, homeId, input) }),
  );

  server.registerTool(
    'update_document',
    {
      title: 'Update a home document',
      description: "Replace a document's kind, name, link, expiry, note and lease.",
      inputSchema: HomeItemParamsSchema.extend(HomeDocumentInputSchema.shape),
      outputSchema: HomeDocumentSchema,
      annotations: { idempotentHint: true },
    },
    async ({ homeId, id, ...input }) =>
      result(await services.documents.update(userId, homeId, id, input)),
  );

  server.registerTool(
    'delete_document',
    {
      title: 'Remove a home document',
      description:
        'Remove a document from the home (only the link here; the file stays where it is). Confirm with the user.',
      inputSchema: HomeItemParamsSchema,
      annotations: { destructiveHint: true },
    },
    async ({ homeId, id }) => {
      await services.documents.remove(userId, homeId, id);
      return { content: [{ type: 'text', text: `Removed document ${id}` }] };
    },
  );

  server.registerTool(
    'get_checklist',
    {
      title: 'Home checklist',
      description:
        "The home checklist: about 50 things most houses have (furnace, water heater, sump pump, roof, appliances…), each with its key, category and typical life, and whether this home has it (with its components and rooms), doesn't, or hasn't said yet. Components added before are recognised by name. Use it to fill in a complete picture of the house: walk the user through the unanswered items a category at a time and record the answers with answer_checklist.",
      inputSchema: homeParams,
      outputSchema: ChecklistSchema,
      annotations: { readOnlyHint: true },
    },
    async ({ homeId }) => result(await services.checklist.get(userId, homeId)),
  );

  server.registerTool(
    'answer_checklist',
    {
      title: 'Answer the home checklist',
      description:
        "Record answers on the home checklist, many at once. For an item the home has, give the rooms it's in by name (rooms are matched, or created): one component is added per room, named after the item, with its typical life, unless one is already in that room. For several in one room (e.g. two water heaters), add the second with add_component and its catalogKey. When a device the home already has also covers an item (a combined smoke and CO detector), don't answer it here: add the key to that component's alsoCatalogKeys with update_component. For an item the home doesn't have, set has false. Then fill in makes and models with update_component as the user finds them.",
      inputSchema: homeParams.extend({
        answers: z
          .array(
            z.object({
              key: CatalogKeySchema,
              has: z.boolean(),
              rooms: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
            }),
          )
          .min(1)
          .max(80),
      }),
      outputSchema: ChecklistSchema,
    },
    async ({ homeId, answers }) => result(await services.checklist.answer(userId, homeId, answers)),
  );

  server.registerTool(
    'add_component_photos',
    {
      title: 'Add photos of a component',
      description:
        "Attach photos to a component as links (e.g. Google Drive files the user shares), each marked nameplate (the rating label or data plate), overview (the whole unit), location (where it is) or issue (a problem worth recording), with a short caption and the date taken if known. When a photo shows the nameplate, read it and pass what it says in nameplate: make, model, serialNumber and manufacturedOn (the manufacture date; many serial numbers encode it, so decode it when the maker's format is clear and say how). Only legible values are filled in; leave the rest null. If the reply lists replaced values (a different make, model, serial number or date was already there), tell the user what changed from what to what: the old value is also kept in the component's notes, and update_component can put it back. Don't put descriptions in the model field; they belong in notes. Find the component first (list_components, find_by_name, or get_checklist for the item), or add it with add_component. Photos belong to the unit installed now; when it's replaced they move with it into its history. When a photo also shows other components (a hallway shot with a vent and a thermostat) give their ids in alsoComponentIds, and the room in roomId, rather than attaching it twice: it's kept once and shows on each. A link already in the home is tagged with this component instead of being added again.",
      inputSchema: HomeItemParamsSchema.extend(AddComponentPhotosInputSchema.shape),
      outputSchema: AddComponentPhotosResultSchema,
    },
    async ({ homeId, id, ...input }) =>
      result(await services.components.addPhotos(userId, homeId, id, input)),
  );

  server.registerTool(
    'delete_component_photo',
    {
      title: 'Remove a component photo',
      description:
        'Take a photo off a component (only the link here; the file stays where it is). A photo that belongs to another component and only also shows this one just loses the tag. To delete a photo everywhere use delete_photo. Confirm with the user.',
      inputSchema: ComponentPhotoParamsSchema,
      annotations: { destructiveHint: true },
    },
    async ({ homeId, id, photoId }) => {
      await services.components.removePhoto(userId, homeId, id, photoId);
      return { content: [{ type: 'text', text: `Removed photo ${photoId}` }] };
    },
  );

  return server;
}
