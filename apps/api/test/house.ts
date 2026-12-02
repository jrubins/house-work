import {
  ComponentDetailSchema,
  HomeSchema,
  ProjectDetailSchema,
  RoomSchema,
  VendorSchema,
  type ComponentInputForm,
  type LogProjectInput,
  type ProjectInputForm,
} from '@app/shared';
import type { Express } from 'express';
import request from 'supertest';
import { unique } from './helpers.ts';

/**
 * Builders for house data through the real API, so each test sets up exactly the rows it
 * needs. Every name is unique, so parallel tests never see each other's data.
 */
export function houseApi(app: Express, auth: string) {
  const post = (path: string, body: object) =>
    request(app).post(path).set('Authorization', auth).send(body).expect(201);

  return {
    async home(name = unique('Home')) {
      return HomeSchema.parse((await post('/homes', { name, displayName: 'Owner' })).body);
    },
    async room(homeId: number, name = unique('Room')) {
      return RoomSchema.parse((await post(`/homes/${homeId}/rooms`, { name })).body);
    },
    async vendor(homeId: number, name = unique('Vendor')) {
      return VendorSchema.parse((await post(`/homes/${homeId}/vendors`, { name })).body);
    },
    async component(homeId: number, input: Partial<ComponentInputForm> = {}) {
      const body = { name: unique('Component'), category: 'plumbing', ...input };
      return ComponentDetailSchema.parse((await post(`/homes/${homeId}/components`, body)).body);
    },
    async project(
      homeId: number,
      input: Partial<ProjectInputForm> & Partial<Pick<LogProjectInput, 'allowDuplicate'>> = {},
    ) {
      const body = {
        title: unique('Project'),
        category: 'plumbing',
        completedOn: '2025-05-17',
        ...input,
      };
      return ProjectDetailSchema.parse((await post(`/homes/${homeId}/projects`, body)).body);
    },
  };
}
