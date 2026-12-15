// Writes openapi.json for the docs site's API reference: the Node control plane
// (catalog, keys, accounts, publishing, runs, BYOK). Tool discovery and execution
// are documented at the gateway's /openapi.json.
import { writeFileSync } from 'node:fs';
import { PUBLIC_ORIGIN } from '../src/site.mjs';

const json = (description, extra = {}) => ({ content: { 'application/json': { schema: { type: 'object' } } }, description, ...extra });
const ok = (description) => ({ description });
const error = (description) => ({ description });

const doc = {
  openapi: '3.1.0',
  info: {
    title: 'Openoid site API',
    version: '0.4.0',
    description: 'The Node control plane: public catalog, anonymous keys, publishing accounts, run audit and BYOK storage. Tool discovery and execution live at the gateway (/openapi.json).',
    license: { name: 'MIT' },
  },
  servers: [{ url: PUBLIC_ORIGIN }],
  components: {
    securitySchemes: {
      bearer: { type: 'http', scheme: 'bearer' },
      session: { type: 'apiKey', in: 'cookie', name: 'openoid_session' },
    },
  },
  paths: {
    '/public/v1/stats': { get: { summary: 'Aggregate catalog counts', responses: { 200: ok('stats') } } },
    '/public/v1/endpoints': { get: { summary: 'Browse and search the catalog without a key', responses: { 200: ok('endpoint list'), 400: error('bad_filter') } } },
    '/public/v1/endpoints/{id}': { get: { summary: 'One endpoint by id, schema included', responses: { 200: ok('endpoint detail'), 404: error('endpoint_not_found') } } },
    '/public/v1/providers': { get: { summary: 'Providers, endpoint counts and credential state', responses: { 200: ok('provider list') } } },
    '/public/v1/categories': { get: { summary: 'Categories with endpoint counts and top providers', responses: { 200: ok('category list') } } },
    '/v1/keys': { post: { summary: 'Mint a free anonymous key', requestBody: json('Optional email'), responses: { 201: ok('account_id, api_key, note') } } },
    '/v1/accounts': { post: { summary: 'Register a publishing account', responses: { 201: ok('account_id, email, api_key plus the session cookie'), 409: error('email_taken') } } },
    '/v1/sessions': {
      post: { summary: 'Sign in', responses: { 200: ok('account_id, email plus the session cookie'), 401: error('bad_credentials') } },
      delete: { summary: 'Sign out and revoke the session', responses: { 204: ok('session deleted') } },
    },
    '/v1/me': {
      get: { summary: 'The signed-in account and its submissions', security: [{ session: [] }], responses: { 200: ok('account view'), 401: error('unauthorized') } },
      patch: { summary: 'Set the publisher name', security: [{ session: [] }], responses: { 200: ok('account_id, email, publisher_name'), 400: error('invalid_publisher_name') } },
    },
    '/v1/me/submissions': { get: { summary: 'Submissions for the signed-in account', security: [{ session: [] }], responses: { 200: ok('items'), 401: error('unauthorized') } } },
    '/v1/publish': { post: { summary: 'Submit one MCP server for review', security: [{ session: [] }], responses: { 201: ok('submission_id, status pending'), 400: error('invalid_submission'), 401: error('unauthorized'), 409: error('already_pending') } } },
    '/v1/provider-keys': {
      post: { summary: 'Store a sealed provider key (BYOK)', security: [{ bearer: [] }], responses: { 201: ok('provider, key_last4'), 501: error('byok_unavailable') } },
      get: { summary: 'List stored provider keys, last four digits only', security: [{ bearer: [] }], responses: { 200: ok('items') } },
    },
    '/v1/provider-keys/{provider}': { delete: { summary: 'Delete a stored provider key', security: [{ bearer: [] }], responses: { 204: ok('deleted'), 404: error('not_found') } } },
    '/v1/runs': { get: { summary: 'Recent runs recorded for the presented key', security: [{ bearer: [] }], responses: { 200: ok('items') } } },
    '/v1/runs/{runId}': { get: { summary: 'One recorded run', security: [{ bearer: [] }], responses: { 200: ok('run'), 404: error('run_not_found') } } },
  },
};

writeFileSync(process.argv[2] || 'openapi.json', `${JSON.stringify(doc, null, 2)}\n`);
