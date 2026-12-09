/**
 * Customer-side preconditions for the dashboard pipeline suites. Customers act in the webapp / mobile app, so the
 * dashboard suite creates them through the same public HTTP endpoints those apps call (real OTP, real uploads).
 * Every admin action in the specs themselves goes through the dashboard UI.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect } from '@playwright/test';
import { api } from './api';
import { STACK_DIR } from './env';

const here = path.dirname(fileURLToPath(import.meta.url));
const STACK_FILE = path.resolve(here, '../../../BG-Service', STACK_DIR, 'stack.json');

type Fixture = { id: string; title: string; photo: string; price: number };
export type Stack = { apiV1: string; redisDb: string; samplePng: string; samplePdf: string; properties: Record<string, Fixture> };

export function loadStack(): Stack {
  if (!fs.existsSync(STACK_FILE)) throw new Error(`Dashboard E2E stack not running (missing ${STACK_FILE})`);
  return JSON.parse(fs.readFileSync(STACK_FILE, 'utf8')) as Stack;
}

export async function ok<T = any>(pathName: string, init: Parameters<typeof api>[1] = {}, expected = [200, 201]): Promise<T> {
  const res = await api(`/api/v1${pathName}`, init);
  expect(expected, `${init.method || 'GET'} ${pathName} → ${res.status} ${JSON.stringify(res.body).slice(0, 500)}`).toContain(res.status);
  return res.body.data as T;
}

const redis = (db: string, ...args: string[]) => execFileSync('redis-cli', ['-n', db, ...args], { encoding: 'utf8' }).trim();

async function otpFor(db: string, phone: string) {
  for (let i = 0; i < 40; i += 1) {
    const requestId = redis(db, 'GET', `otp:latest:91${phone}`);
    const otp = requestId ? redis(db, 'GET', `otp:plain:${requestId}`) : '';
    if (/^\d{6}$/.test(otp)) return otp;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`No OTP in Redis DB ${db} for ${phone}`);
}

let seq = 0;
const newPhone = () => `${7 + (seq % 3)}${String(Date.now()).slice(-7)}${String(++seq).padStart(2, '0')}`.slice(0, 10);

export type Customer = { phone: string; name: string; token: string; userId: string };

export async function newCustomer(name: string): Promise<Customer> {
  const stack = loadStack();
  const phone = newPhone();
  const send = await ok<{ requestId: string }>('/auth/customer/otp/send', { method: 'POST', body: JSON.stringify({ phone, countryCode: '+91' }) });
  const verify = await ok<any>('/auth/customer/otp/verify', {
    method: 'POST',
    body: JSON.stringify({ phone, countryCode: '+91', otp: await otpFor(stack.redisDb, phone), requestId: send.requestId }),
  });
  const token = verify.accessToken as string;
  await ok('/me', { method: 'PATCH', token, body: JSON.stringify({ name, email: `e2e.${phone}@builtglory.test`, role: 'both', userType: 'resident', city: 'Coimbatore' }) });
  return { phone, name, token, userId: String(verify.user._id || verify.user.id) };
}

async function uploadKycDoc(customer: Customer, documentType: string) {
  const stack = loadStack();
  const form = new FormData();
  form.append('file', new Blob([fs.readFileSync(stack.samplePdf)], { type: 'application/pdf' }), `${documentType}.pdf`);
  form.append('purpose', 'kyc');
  form.append('ownerType', 'user');
  form.append('ownerId', customer.userId);
  form.append('documentType', documentType);
  return ok<any>('/documents', { method: 'POST', token: customer.token, body: form });
}

/** Customer submits KYC with real uploads; the admin verification is a Users-module precondition, not pipeline UI. */
export async function verifiedKyc(customer: Customer, adminToken: string) {
  const docs = [await uploadKycDoc(customer, 'pan'), await uploadKycDoc(customer, 'aadhaar')];
  await ok('/me/kyc', {
    method: 'POST',
    token: customer.token,
    body: JSON.stringify({ documents: docs.map((d) => ({ documentId: String(d._id || d.id), type: d.documentType })) }),
  });
  const user = await ok<any>(`/admin/users/${customer.userId}`, { token: adminToken });
  await ok(`/admin/users/${customer.userId}/kyc`, {
    method: 'PATCH',
    token: adminToken,
    body: JSON.stringify({ status: 'verified', documentUpdates: (user.kycDocuments || []).map((d: any) => ({ documentId: String(d._id || d.id), status: 'verified' })) }),
  });
}

/** Seller submits a listing exactly as the sell wizard does (photos are real uploaded URLs from the stack). */
export async function submitSellRequest(seller: Customer, title: string) {
  const photos = Object.values(loadStack().properties).slice(0, 5).map((p) => p.photo);
  return ok<any>('/sell-requests', {
    method: 'POST',
    token: seller.token,
    body: JSON.stringify({
      propertyType: 'villa',
      propertyTitle: title,
      askingPrice: 8_500_000,
      negotiable: true,
      address: { street: '12 E2E Lane', locality: 'Saravanampatti', city: 'Coimbatore', state: 'Tamil Nadu', pincode: '641035' },
      specifications: { bhk: '3 BHK', builtUpArea: 1800, plotArea: 2400, facing: 'East' },
      ownershipType: 'Freehold',
      photos,
    }),
  });
}

/** Publishes a fresh listing exactly as the stack fixtures do, so a buy run never collides with a sold/reserved fixture. */
export async function listedProperty(adminToken: string, title: string, price = 9_000_000) {
  const stack = loadStack();
  const created = await ok<any>('/admin/properties', {
    method: 'POST',
    token: adminToken,
    body: JSON.stringify({
      title,
      description: `${title} — listing created by the dashboard E2E suite.`,
      type: 'villa',
      status: 'draft',
      price,
      isNegotiable: true,
      address: { line1: '7 E2E Avenue', locality: 'Saravanampatti', city: 'Coimbatore', state: 'Tamil Nadu', pincode: '641035', latitude: 11.08, longitude: 76.99 },
      specs: { bhk: 3, builtUpArea: 2000, plotArea: 2600, facing: 'East' },
      amenities: ['Parking'],
      highlights: ['Clear title'],
    }),
  });
  const id = String(created._id || created.id);
  const form = new FormData();
  form.append('file', new Blob([fs.readFileSync(stack.samplePng)], { type: 'image/png' }), 'cover.png');
  form.append('purpose', 'property_media');
  form.append('ownerType', 'property');
  form.append('ownerId', id);
  form.append('documentType', 'photo');
  const photo = await ok<any>('/documents', { method: 'POST', token: adminToken, body: form });
  await ok(`/admin/properties/${id}`, {
    method: 'PATCH',
    token: adminToken,
    body: JSON.stringify({ media: { photos: [photo.url], coverPhoto: photo.url }, isVisibleOnApp: true }),
  });
  await ok(`/admin/properties/${id}/status`, { method: 'PATCH', token: adminToken, body: JSON.stringify({ status: 'available' }) });
  return id;
}

export async function submitBuyEnquiry(buyer: Customer, propertyId: string) {
  return ok<any>('/buy-enquiries', {
    method: 'POST',
    token: buyer.token,
    headers: { 'X-Client': 'web' },
    body: JSON.stringify({ propertyId, preferredContact: 'phone', interestType: 'more_details', enquiryTypes: ['buy'] }),
  });
}

export const samplePdf = () => loadStack().samplePdf;
export const samplePng = () => loadStack().samplePng;
