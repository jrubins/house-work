import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import {
  ComponentDetailSchema,
  DevTokenResponseSchema,
  HomeSchema,
  ProjectDetailSchema,
  RoomSchema,
  VendorSchema,
  type ComponentInputForm,
  type DevTokenResponse,
  type ProjectInputForm,
} from '@app/shared';
import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test';
import { API_URL } from '../playwright.config.ts';

interface Options {
  /** Sign the page in before the test (default). `test.use({ signedIn: false })` to opt out. */
  signedIn: boolean;
}

interface Fixtures {
  /** This test's own user: a fresh ID, so tests never see each other's data. */
  user: DevTokenResponse;
  /** HTTP client for the API, authorized as `user`: use it to set up data quickly. */
  api: APIRequestContext;
  /** Builders for this user's house data through the API (fast setup; test through the UI). */
  house: ReturnType<typeof houseBuilders>;
  /** Saves a full-page screenshot to apps/e2e/screenshots/<name>.png for visual review. */
  capture: (name: string) => Promise<void>;
}

/** Must match DEV_SESSION_COOKIE in apps/api/src/auth/web-sessions.ts. */
const DEV_SESSION_COOKIE = 'app_dev_session';

/**
 * - Every test fails if the page logs a console error or throws, so silent breakage can't pass.
 * - Every test runs as its own signed-in user (via the API's dev-only POST /auth/dev-token).
 */
export const test = base.extend<Fixtures & Options>({
  signedIn: [true, { option: true }],

  user: async ({ playwright }, use) => {
    const http = await playwright.request.newContext({ baseURL: API_URL });
    const res = await http.post('/auth/dev-token', { data: { userId: uniqueUserId() } });
    expect(res.ok(), 'dev sign-in (is AUTH_TEST_SECRET set for the API?)').toBe(true);
    await use(DevTokenResponseSchema.parse(await res.json()));
    await http.dispose();
  },

  api: async ({ playwright, user }, use) => {
    const http = await playwright.request.newContext({
      baseURL: API_URL,
      extraHTTPHeaders: { Authorization: `Bearer ${user.token}` },
    });
    await use(http);
    await http.dispose();
  },

  house: async ({ api }, use) => {
    await use(houseBuilders(api));
  },

  page: async ({ page, signedIn, user, baseURL }, use) => {
    if (signedIn) {
      // The same session cookie the API's dev sign-in sets (the web app reaches the API at /api).
      await page
        .context()
        .addCookies([{ name: DEV_SESSION_COOKIE, value: user.token, url: baseURL ?? '' }]);
    }
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(`page error: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`console error: ${message.text()}`);
    });
    await use(page);
    expect(errors, 'the browser reported errors').toEqual([]);
  },

  capture: async ({ page }, use, testInfo) => {
    const dir = path.join(import.meta.dirname, '..', 'screenshots');
    mkdirSync(dir, { recursive: true });
    await use(async (name: string) => {
      const file = path.join(dir, `${name}.png`);
      await page.screenshot({ path: file, fullPage: true });
      await testInfo.attach(name, { path: file, contentType: 'image/png' });
    });
  },
});

export { expect };
export type { Page };

/** A value no other test (or test run) will produce. See "Testing rules" in AGENTS.md. */
export function unique(label: string): string {
  return `${label} ${randomUUID().slice(0, 8)}`;
}

function uniqueUserId(): string {
  return `e2e-${randomUUID()}`;
}

/** Creates house data as the `api` fixture's user. Every name is unique to the test. */
function houseBuilders(api: APIRequestContext) {
  async function post(path: string, data: object) {
    const res = await api.post(path, { data });
    expect(res.status(), `POST ${path}: ${await res.text()}`).toBe(201);
    return res.json() as Promise<unknown>;
  }
  return {
    async home(name = unique('Linden Lane')) {
      return HomeSchema.parse(await post('/homes', { name, displayName: 'Jo' }));
    },
    async room(homeId: number, name = unique('Room'), floor: string | null = null) {
      return RoomSchema.parse(await post(`/homes/${homeId}/rooms`, { name, floor }));
    },
    async vendor(homeId: number, name = unique('Vendor')) {
      return VendorSchema.parse(await post(`/homes/${homeId}/vendors`, { name }));
    },
    async component(homeId: number, input: Partial<ComponentInputForm> = {}) {
      const data = { name: unique('Component'), category: 'plumbing', ...input };
      return ComponentDetailSchema.parse(await post(`/homes/${homeId}/components`, data));
    },
    async project(homeId: number, input: Partial<ProjectInputForm> = {}) {
      const data = {
        title: unique('Project'),
        category: 'plumbing',
        completedOn: '2025-05-17',
        ...input,
      };
      return ProjectDetailSchema.parse(await post(`/homes/${homeId}/projects`, data));
    },
  };
}
