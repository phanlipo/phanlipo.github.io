// Start of the Edge Function "invite" in Supabase (Deno); everything else: handler.mjs
import { handle, secretKeys } from './handler.mjs';

const env = (name: string) => Deno.env.get(name);

Deno.serve((req: Request) => handle(req, {
  url: env('SUPABASE_URL'),
  keys: secretKeys(env),
  // The published page, and the same addresses for local work as in config.jsonc
  origins: ['https://phanlipo.github.io', 'http://localhost:4173', 'http://localhost:8000'],
  log: console.error,
}));
