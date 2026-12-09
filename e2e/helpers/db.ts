/** Direct MongoDB reads against the isolated in-memory stack, so specs verify persisted state, not just API replies. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { STACK_DIR } from './env';

const here = path.dirname(fileURLToPath(import.meta.url));
const serviceRoot = path.resolve(here, '../../../BG-Service');
// The dashboard has no MongoDB dependency of its own; reuse the API's driver.
const { MongoClient, ObjectId } = createRequire(path.join(serviceRoot, 'package.json'))('mongodb');

let client: any = null;

async function database() {
  const stack = JSON.parse(fs.readFileSync(path.join(serviceRoot, STACK_DIR, 'stack.json'), 'utf8'));
  const uri: string = stack.mongoUri;
  if (!/^mongodb:\/\/127\.0\.0\.1:\d+\//.test(uri)) throw new Error(`[E2E safety] refusing to read non-local MongoDB ${uri}`);
  if (!client) client = await new MongoClient(uri).connect();
  return client.db();
}

export async function findById(collection: string, id: string) {
  return (await database()).collection(collection).findOne({ _id: new ObjectId(id) });
}

export async function count(collection: string, filter: Record<string, unknown>) {
  return (await database()).collection(collection).countDocuments(filter);
}

export const oid = (id: string) => new ObjectId(id);

export async function closeDb() {
  await client?.close();
  client = null;
}
