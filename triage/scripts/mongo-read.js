#!/usr/bin/env node
// Read-only look at the dev or stage database, for the triage skill. Never production.
//
//   node mongo-read.js <dev|stage> count <collection> '<filter>'
//   node mongo-read.js <dev|stage> find  <collection> '<filter>' [limit] ['<projection>']
//   node mongo-read.js <dev|stage> keys  <collection>
//
// The filter is JSON. For a time, write {"$hoursAgo": 24} or {"$date": "2026-12-04T10:00:00Z"};
// for an id, {"$oid": "..."}. Example:
//   node mongo-read.js dev count ActionLog '{"actionName":"completeApplication","startTime":{"$gte":{"$hoursAgo":24}}}'
//
// Settings come from ~/.claude/triage.json:
//   reposDir   the folder that holds the e2e repo
//   e2eRepo    optional: the e2e repo that has the .env and the mongodb package
//              (default <reposDir>/foxden-e2e-testing-playwright)
//   mongoEnv   optional: the names of the variables in that .env
//              (default {"dev":["MONGO_URL","MONGO_DB"],"stage":["STAGE_MONGO_URL","STAGE_MONGO_DB"]})
// It prints counts and documents. It never prints the connection string.
const fs = require('fs');
const os = require('os');
const path = require('path');

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const [env, mode, collection, filterText = '{}', limitText = '5', projectionText = '{}'] = process.argv.slice(2);
if (!['dev', 'stage'].includes(env)) fail('First argument: dev or stage. Production is never read.');
if (!['count', 'find', 'keys'].includes(mode) || !collection) fail('Usage: mongo-read.js <dev|stage> <count|find|keys> <collection> [filter] [limit] [projection]');

// Where the e2e repo is comes from the user's settings file, not from this script.
const settingsFile = path.join(os.homedir(), '.claude', 'triage.json');
if (!fs.existsSync(settingsFile)) fail(`No settings file at ${settingsFile}. Run /triage once; it asks for the folders.`);
const settings = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
// The .env is the one at the root of that e2e repo.
const repo = settings.e2eRepo || path.join(settings.reposDir || '', 'foxden-e2e-testing-playwright');
const envFile = path.join(repo, '.env');
if (!fs.existsSync(envFile)) fail(`No .env in ${repo}. Set "e2eRepo" in ${settingsFile} to the e2e repo that has one.`);

const names = { dev: ['MONGO_URL', 'MONGO_DB'], stage: ['STAGE_MONGO_URL', 'STAGE_MONGO_DB'], ...(settings.mongoEnv || {}) }[env];
// Both packages are loaded from the e2e repo, so this repo needs no install.
let dotenv, mongodb;
try {
  dotenv = require(path.join(repo, 'node_modules', 'dotenv'));
  mongodb = require(path.join(repo, 'node_modules', 'mongodb'));
} catch (error) {
  fail(`The e2e repo at ${repo} has no installed "dotenv" and "mongodb" packages. Run its install first.`);
}
// Read the file without loading it into the environment; only the two variables below are used.
const values = dotenv.parse(fs.readFileSync(envFile));
const [url, dbName] = names.map((name) => values[name]);
if (!url || !dbName) fail(`${names.join(' or ')} is not set in ${envFile}. Set "mongoEnv" in ${settingsFile} to the names your .env uses.`);
if (/prod/i.test(url) || /prod/i.test(dbName)) fail('This looks like production. Stopped.');

// {"$hoursAgo": n}, {"$date": "..."} and {"$oid": "..."} become real values.
const revive = (value) => {
  if (Array.isArray(value)) return value.map(revive);
  if (value && typeof value === 'object') {
    const keys = Object.keys(value);
    if (keys.length === 1 && keys[0] === '$hoursAgo') return new Date(Date.now() - Number(value.$hoursAgo) * 3600000);
    if (keys.length === 1 && keys[0] === '$date') return new Date(value.$date);
    if (keys.length === 1 && keys[0] === '$oid') return new mongodb.ObjectId(value.$oid);
    return Object.fromEntries(keys.map((key) => [key, revive(value[key])]));
  }
  return value;
};
const parse = (text, what) => {
  try {
    return revive(JSON.parse(text));
  } catch (error) {
    fail(`The ${what} is not valid JSON.`);
  }
};

(async () => {
  const client = new mongodb.MongoClient(url, { serverSelectionTimeoutMS: 15000 });
  try {
    await client.connect();
    const col = client.db(dbName).collection(collection);
    if (mode === 'count') {
      console.log(await col.countDocuments(parse(filterText, 'filter'), { maxTimeMS: 30000 }));
    } else if (mode === 'keys') {
      const one = await col.findOne({}, { sort: { _id: -1 } });
      console.log(one ? Object.entries(one).map(([key, value]) => `${key}: ${value instanceof Date ? 'date' : Array.isArray(value) ? 'array' : typeof value}`).join('\n') : 'empty collection');
    } else {
      const limit = Math.min(Number(limitText) || 5, 50);
      const rows = await col.find(parse(filterText, 'filter'), { projection: parse(projectionText, 'projection'), maxTimeMS: 30000 }).sort({ _id: -1 }).limit(limit).toArray();
      console.log(JSON.stringify(rows, null, 2));
    }
  } catch (error) {
    // The message of a connection error can hold the URL: print the kind of error only.
    fail(`Could not read ${collection} on ${env}: ${error.name}`);
  } finally {
    await client.close();
  }
})();
