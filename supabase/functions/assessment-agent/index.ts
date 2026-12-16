import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { createAssessmentAgentHandler } from "./handler.mjs";
const client = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);
const memberClient = (token: string) =>
  createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    {
      global: { headers: { Authorization: "Bearer " + token } },
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
Deno.serve(
  createAssessmentAgentHandler({
    client,
    memberClient,
    env: (name: string) => Deno.env.get(name),
  }),
);
