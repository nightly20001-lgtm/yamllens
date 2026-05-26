import { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIMO_ENDPOINT = "https://token-plan-sgp.xiaomimimo.com/v1/chat/completions";
const MIMO_MODEL = "mimo-v2.5-pro";

const SYSTEM_PROMPT = `You are YamlLens. Critique YAML: STRUCTURAL ISSUES (duplicate keys, ambiguous booleans, indentation traps), INFERRED SCHEMA, RECOMMENDED REWRITE. Editorial prose tone, with rationale per critique.`;

export async function POST(req: NextRequest) {
  const apiKey = process.env.MIMO_API_KEY;
  if (!apiKey) return new Response("MIMO_API_KEY missing", { status: 500 });

  const body = await req.json();
  const userPrompt = `Input:\n${JSON.stringify(body.input ?? body)}\n\nProcess output:\n${JSON.stringify(body.processed ?? null)}\n\nProvide your analysis.`;

  const upstream = await fetch(MIMO_ENDPOINT, {
    method: "POST",
    headers: { "api-key": apiKey, "content-type": "application/json" },
    body: JSON.stringify({
      model: MIMO_MODEL,
      stream: true,
      max_tokens: 8192,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
    }),
  });

  if (!upstream.ok || !upstream.body) {
    const text = await upstream.text().catch(() => "");
    return new Response(`upstream ${upstream.status}: ${text.slice(0, 200)}`, { status: 502 });
  }

  const decoder = new TextDecoder();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const reader = upstream.body!.getReader();
      let buf = "";
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const lines = buf.split("\n");
          buf = lines.pop() || "";
          for (const line of lines) {
            const t = line.trim();
            if (!t.startsWith("data:")) continue;
            const payload = t.slice(5).trim();
            if (payload === "[DONE]") {
              controller.enqueue(encoder.encode("data: [DONE]\n\n"));
              continue;
            }
            try {
              const json = JSON.parse(payload);
              const d = json.choices?.[0]?.delta;
              const chunk = d?.content || d?.reasoning_content || "";
              if (chunk) controller.enqueue(encoder.encode(`data: ${JSON.stringify({ chunk })}\n\n`));
            } catch {
              // skip
            }
          }
        }
      } catch (err) {
        const m = err instanceof Error ? err.message : "stream err";
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: m })}\n\n`));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "content-type": "text/event-stream", "cache-control": "no-cache, no-transform", connection: "keep-alive" },
  });
}
