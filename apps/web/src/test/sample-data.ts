import type {
  Component,
  ComponentDetail,
  Home,
  HomeSummary,
  Member,
  ProjectDetail,
  ProjectSummary,
  Room,
  RoomSummary,
  VendorSummary,
} from '@app/shared';

// Sample records for stories and component tests: one believable house.

export const sampleHome: Home = {
  id: 1,
  name: '12 Linden Lane',
  address: '12 Linden Lane',
  yearBuilt: 1978,
  role: 'owner',
  currentUse: 'residence',
  hasRental: false,
  createdAt: '2026-06-01T12:00:00.000Z',
};

export const sampleMembers: Member[] = [
  {
    id: 1,
    displayName: 'Jo Rivera',
    role: 'owner',
    joinedAt: '2026-06-01T12:00:00.000Z',
    isYou: true,
  },
  {
    id: 2,
    displayName: 'Sam Miller',
    role: 'owner',
    joinedAt: '2026-06-02T12:00:00.000Z',
    isYou: false,
  },
  {
    id: 3,
    displayName: 'Alex',
    role: 'editor',
    joinedAt: '2026-10-12T12:00:00.000Z',
    isYou: false,
  },
];

const basement: Room = { id: 1, name: 'Basement', floor: 'Lower level' };
const kitchen: Room = { id: 2, name: 'Kitchen', floor: 'Main floor' };

export const sampleRooms: Room[] = [
  basement,
  kitchen,
  { id: 3, name: 'Hall bathroom', floor: 'Upstairs' },
];

const furnaceProject: ProjectSummary = {
  id: 1,
  title: 'Furnace replaced – 96% AFUE',
  category: 'hvac',
  completedOn: '2026-11-14',
  dateApproximate: false,
  invoiceDate: null,
  costCents: 685000,
  costEstimated: false,
  amountPaidCents: null,
  paymentMethod: null,
  paymentCount: 0,
  paidOffOn: null,
  servicePlan: null,
  planVisit: false,
  homeUse: 'residence',
  taxTreatment: null,
  invoiceNumber: 'NH-20931',
  invoiceUrl: 'https://drive.google.com/file/d/1AbCdEfGh/view',
  noInvoice: false,
  hasInvoice: true,
  attachmentCount: 0,
  warranty: '10-year parts',
  room: basement,
  vendor: { id: 1, name: 'Northside Heating & Air' },
  components: [
    { id: 1, name: 'Furnace', action: 'replaced' },
    { id: 2, name: 'Thermostat', action: 'installed' },
  ],
};

export const sampleProjects: ProjectSummary[] = [
  furnaceProject,
  {
    id: 2,
    title: 'Kitchen faucet and disposal',
    category: 'plumbing',
    completedOn: '2026-09-03',
    dateApproximate: false,
    invoiceDate: null,
    costCents: 114000,
    costEstimated: false,
    amountPaidCents: null,
    paymentMethod: null,
    paymentCount: 0,
    paidOffOn: null,
    servicePlan: null,
    planVisit: false,
    homeUse: 'residence',
    taxTreatment: null,
    invoiceNumber: '4471',
    invoiceUrl: null,
    noInvoice: false,
    hasInvoice: false,
    attachmentCount: 0,
    warranty: null,
    room: kitchen,
    vendor: { id: 2, name: 'Brightline Plumbing' },
    components: [{ id: 3, name: 'Kitchen faucet', action: 'replaced' }],
  },
  {
    id: 3,
    title: 'Primary bedroom repaint',
    category: 'finishes',
    completedOn: '2025-06-21',
    dateApproximate: false,
    invoiceDate: null,
    costCents: 73000,
    costEstimated: false,
    amountPaidCents: null,
    paymentMethod: null,
    paymentCount: 0,
    paidOffOn: null,
    servicePlan: null,
    planVisit: false,
    homeUse: 'residence',
    taxTreatment: null,
    invoiceNumber: null,
    invoiceUrl: null,
    noInvoice: true,
    hasInvoice: false,
    attachmentCount: 0,
    warranty: null,
    room: null,
    vendor: null,
    components: [],
  },
];

export const sampleProject: ProjectDetail = {
  ...furnaceProject,
  payments: [],
  attachments: [],
  notes: 'Compared three quotes. Filter size is now 16×25×4.',
  lineItems: [
    {
      id: 1,
      kind: 'item',
      description: 'Lennox 96% AFUE furnace',
      quantity: '1',
      amountCents: 438000,
    },
    {
      id: 2,
      kind: 'item',
      description: 'Labor – removal and install',
      quantity: '10 h',
      amountCents: 135000,
    },
  ],
  warranties: [
    { id: 1, kind: 'labor', expiresOn: '2028-11-14', lifetime: false, note: null, component: null },
    {
      id: 2,
      kind: 'parts',
      expiresOn: '2036-11-14',
      lifetime: false,
      note: 'Registered with Lennox',
      component: { id: 1, name: 'Furnace' },
    },
  ],
  warnings: ['The line items add up to $5,730.00, but the total is $6,850.00.'],
  createdAt: '2026-11-14T18:00:00.000Z',
  updatedAt: '2026-11-14T18:00:00.000Z',
};

const waterHeater: Component = {
  id: 4,
  name: 'Water heater',
  category: 'plumbing',
  room: basement,
  location: null,
  catalogKey: null,
  make: 'Rheem',
  model: 'Performance 50 gal',
  serialNumber: 'Q011504812',
  installedOn: '2015-03-12',
  expectedLifeYears: 12,
  warrantyExpiresOn: null,
  notes: null,
  lastWorkOn: '2025-02-01',
};

export const sampleComponents: Component[] = [
  waterHeater,
  {
    id: 1,
    name: 'Furnace',
    category: 'hvac',
    room: basement,
    location: null,
    catalogKey: null,
    make: 'Lennox',
    model: null,
    serialNumber: null,
    installedOn: '2026-11-14',
    expectedLifeYears: 20,
    warrantyExpiresOn: '2036-11-14',
    notes: null,
    lastWorkOn: '2026-11-14',
  },
  {
    id: 5,
    name: 'Roof',
    category: 'roof_exterior',
    room: null,
    location: null,
    catalogKey: null,
    make: null,
    model: null,
    serialNumber: null,
    installedOn: null,
    expectedLifeYears: null,
    warrantyExpiresOn: null,
    notes: null,
    lastWorkOn: null,
  },
];

export const sampleComponent: ComponentDetail = {
  ...waterHeater,
  history: [
    {
      projectId: 9,
      title: 'Anode rod replaced, tank flushed',
      completedOn: '2025-02-01',
      action: 'serviced',
      vendorName: 'Brightline Plumbing',
      costCents: 28500,
      invoiceNumber: '3987',
      unitId: null,
    },
    {
      projectId: 7,
      title: 'Water heater replaced',
      completedOn: '2015-03-12',
      action: 'replaced',
      vendorName: 'Brightline Plumbing',
      costCents: 148000,
      invoiceNumber: null,
      unitId: null,
    },
    {
      projectId: 5,
      title: 'Thermocouple replaced',
      completedOn: '2012-01-20',
      action: 'repaired',
      vendorName: null,
      costCents: 22000,
      invoiceNumber: null,
      unitId: 1,
    },
  ],
  servicePlans: [
    {
      id: 1,
      name: 'Comfort Club',
      vendorName: 'Brightline Plumbing',
      renewsOn: '2027-07-15',
      autoRenew: true,
    },
  ],
  previousUnits: [
    {
      id: 1,
      make: 'A.O. Smith',
      model: 'GCV-40',
      serialNumber: null,
      installedOn: '2004-06-01',
      removedOn: '2015-03-12',
    },
  ],
};

export const sampleRoomSummaries: RoomSummary[] = [
  {
    ...kitchen,
    projectCount: 2,
    totalCents: 1274000,
    lastWorkOn: '2026-09-03',
    spendByCategory: [
      { category: 'finishes', costCents: 1160000 },
      { category: 'plumbing', costCents: 114000 },
    ],
    componentNames: ['Countertops', 'Kitchen faucet', 'Dishwasher'],
  },
  {
    id: 4,
    name: 'Garage',
    floor: null,
    projectCount: 0,
    totalCents: 0,
    lastWorkOn: null,
    spendByCategory: [],
    componentNames: [],
  },
];

export const sampleVendor: VendorSummary = {
  id: 2,
  name: 'Brightline Plumbing',
  phone: '(555) 014-2290',
  email: 'office@brightline.example',
  website: 'brightline.example',
  notes: 'Ask for Dana.',
  contacts: [
    { id: 1, name: 'Dana', role: 'Office', phone: '(555) 014-2291', email: null, notes: null },
  ],
  projectCount: 6,
  totalCents: 548000,
  lastUsedOn: '2026-09-03',
};

export const sampleSummary: HomeSummary = {
  totalCents: 4352000,
  projectCount: 14,
  componentCount: 9,
  vendorCount: 5,
  roomCount: 6,
  spendByYear: [
    { year: 2019, costCents: 980000, projectCount: 3, categories: ['roof_exterior', 'plumbing'] },
    { year: 2021, costCents: 1460000, projectCount: 2, categories: ['finishes'] },
    { year: 2023, costCents: 420000, projectCount: 4, categories: ['electrical'] },
    { year: 2026, costCents: 1492000, projectCount: 5, categories: ['hvac', 'plumbing'] },
  ],
  recentProjects: sampleProjects,
  lifespans: [
    {
      componentId: 4,
      name: 'Water heater',
      installedOn: '2015-03-12',
      expectedLifeYears: 12,
      ageYears: 11.7,
      percentUsed: 97,
    },
  ],
  warrantiesEndingSoon: [
    { name: 'Dishwasher', expiresOn: '2027-03-01', componentId: 6, projectId: null },
  ],
};
