import { handleSync, supabaseConfig } from "./handler";

export async function GET(request: Request) {
  return handleSync(request, { cfg: supabaseConfig() });
}

export async function POST(request: Request) {
  return handleSync(request, { cfg: supabaseConfig() });
}
