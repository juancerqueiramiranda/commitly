// Lista de quem aceitou aparecer na aba "Todos" do ranking.
// GET devolve os participantes, POST entra e DELETE sai.
// Para entrar ou sair, o acesso do GitHub prova quem é a pessoa. Ele é usado uma vez e não é guardado.
import { createClient } from "npm:@supabase/supabase-js@2";

const LIMIT = 300;
const TABLE = "ranking_members";

function secretKey(): string {
  const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}") as Record<string, string>;
  return keys["default"] ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", secretKey());

interface ViewerAnswer {
  data?: { viewer?: { id?: string } };
}

/** Só acessos criados pela entrada do Commitly. Uma chave colada pode ter poderes demais para sair do PC. */
async function githubId(token: string | null): Promise<string | null> {
  if (!token?.startsWith("gho_")) return null;
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "User-Agent": "commitly-ranking" },
    body: JSON.stringify({ query: "query { viewer { id } }" }),
  });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(`GitHub respondeu ${res.status}`);
  const answer = (await res.json()) as ViewerAnswer;
  return answer.data?.viewer?.id ?? null;
}

async function members(): Promise<string[]> {
  const { data, error } = await db.from(TABLE).select("github_id").order("joined_at").limit(LIMIT);
  if (error) throw error;
  return data.map((row: { github_id: string }) => row.github_id);
}

async function change(method: "POST" | "DELETE", id: string): Promise<void> {
  const { error } = method === "POST"
    ? await db.from(TABLE).upsert({ github_id: id }, { onConflict: "github_id", ignoreDuplicates: true })
    : await db.from(TABLE).delete().eq("github_id", id);
  if (error) throw error;
}

Deno.serve(async (req: Request): Promise<Response> => {
  try {
    if (req.method === "GET") return Response.json({ members: await members() });
    if (req.method !== "POST" && req.method !== "DELETE") {
      return Response.json({ error: "Método não aceito" }, { status: 405 });
    }
    const id = await githubId(req.headers.get("x-github-token"));
    if (!id) return Response.json({ error: "O GitHub não reconheceu este acesso" }, { status: 401 });
    await change(req.method, id);
    return Response.json({ ok: true });
  } catch (error) {
    console.error(error instanceof Error ? error.message : "falha no banco");
    return Response.json({ error: "Não deu certo agora" }, { status: 500 });
  }
});
