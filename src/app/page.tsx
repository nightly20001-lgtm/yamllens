"use client";

import { useState } from "react";

const SAMPLE = `name: app
version: 1.0
flags:
  - debug: yes
  - prod: no`;
const SECTIONS = ["STRUCTURAL ISSUES", "INFERRED SCHEMA", "REWRITE"];

export default function Home() {
  const [input, setInput] = useState("");
  const [processed, setProcessed] = useState<unknown>(null);
  const [output, setOutput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    if (!input.trim()) return;
    setLoading(true); setError(""); setProcessed(null); setOutput("");
    try {
      const proc = await fetch("/api/process", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ input }),
      });
      const procJson = await proc.json();
      if (!proc.ok) { setError(procJson.error || "process failed"); setLoading(false); return; }
      setProcessed(procJson.processed);
      const ana = await fetch("/api/analyze", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ input, processed: procJson.processed }),
      });
      if (!ana.ok || !ana.body) { setError(`analyze ${ana.status}`); setLoading(false); return; }
      const reader = ana.body.getReader();
      const dec = new TextDecoder(); let buf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n"); buf = lines.pop() || "";
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const p = line.slice(5).trim();
          if (!p || p === "[DONE]") continue;
          try {
            const j = JSON.parse(p);
            if (j.chunk) setOutput((s) => s + j.chunk);
            if (j.error) setError(j.error);
          } catch { /* skip */ }
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "failed");
    } finally { setLoading(false); }
  }

  return (
    <main className="min-h-screen overflow-x-hidden">
      <header className="border-b border-[var(--line)] sticky top-0 bg-[var(--bg)]/90 backdrop-blur z-20">
        <div className="max-w-5xl mx-auto px-4 md:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-baseline gap-3">
            <div className="text-xl font-bold">YamlLens</div>
            <div className="text-[11px] font-sans font-medium text-[var(--ink-soft)] tracking-widest uppercase hidden md:inline">YAML linter & schema critic</div>
          </div>
          <span className="hidden md:inline text-[11px] font-sans text-[var(--ink-soft)] tracking-widest uppercase">MiMo v2.5 Pro</span>
        </div>
      </header>
      <section className="max-w-6xl mx-auto px-4 md:px-6 pt-10 md:pt-16 pb-8">
        <div className="text-[11px] uppercase tracking-[0.22em] text-[var(--ink-soft)] font-mono">YAML linter & schema critic</div>
        <h1 className="text-3xl md:text-5xl font-bold leading-[1.05] mt-3 max-w-3xl">YamlLens.</h1>
        <p className="text-[15px] md:text-base mt-4 max-w-prose leading-relaxed">Paste any YAML document, get structural critique + schema inference + risk flags</p>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-6 items-start">
          <div className="space-y-3">
            <div className="text-[11px] tracking-[0.22em] uppercase font-mono text-[var(--ink-soft)]">Paste YAML</div>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={SAMPLE}
              rows={8}
              className="w-full p-3 bg-[var(--bg-2)] border border-[var(--line)] rounded-md font-mono text-[12.5px] focus:outline-none focus:border-[var(--accent)] scrollbar-clean min-h-[180px]"
            />
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={run} disabled={loading || !input.trim()}
                className="btn-primary px-4 py-2 rounded-md text-sm cursor-pointer disabled:opacity-50"
              >
                {loading ? "Running…" : "Run analysis"}
              </button>
              <button
                onClick={() => setInput(SAMPLE)} type="button"
                className="px-3 py-2 text-[12px] font-mono text-[var(--ink-soft)] hover:text-[var(--accent)] cursor-pointer"
              >
                ↪ insert sample
              </button>
              {error && <span className="text-red-500 text-[12px] font-mono">! {error}</span>}
            </div>
          </div>

          <div className="bg-[var(--bg-2)] rounded-md border border-[var(--line)]">
            <div className="px-4 py-3 border-b border-[var(--line)] flex items-center justify-between">
              <span className="text-[11px] tracking-[0.22em] uppercase font-mono text-[var(--ink-soft)]">analysis output</span>
              <span className="text-[10px] font-mono text-[var(--ink-soft)]">{loading ? "streaming" : output ? "done" : "idle"}</span>
            </div>
            <div className="p-4 min-h-[260px] max-h-[480px] overflow-auto font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap scrollbar-clean">
              {!output && !loading && <span className="opacity-50 italic font-sans">Output will stream here. Click "Run analysis".</span>}
              {output}
              {loading && !output && <span className="opacity-50">…</span>}
            </div>
          </div>
        </div>

        {processed != null && (
          <details className="mt-6 bg-[var(--bg-2)] rounded-md border border-[var(--line)]">
            <summary className="cursor-pointer px-4 py-2.5 text-[12px] tracking-[0.22em] uppercase font-mono text-[var(--ink-soft)] hover:text-[var(--accent)]">processed payload (raw)</summary>
            <pre className="px-4 pb-4 text-[11.5px] font-mono whitespace-pre-wrap break-all scrollbar-clean overflow-auto">{JSON.stringify(processed, null, 2)}</pre>
          </details>
        )}
      </section>

      <FAQSection />
      <AboutSection />
      <Footer />
    </main>
  );
}

function FAQSection() {
  const items = [
    { q: "Does YamlLens store my input?", a: "No. Input is sent to the server, processed in memory, streamed back, and discarded. There is no database, no logging, no analytics tracking." },
    { q: "What does the MiMo layer add?", a: "The local /api/process route extracts structured data deterministically. MiMo v2.5 Pro then turns that structured data into the STRUCTURAL ISSUES / INFERRED SCHEMA / REWRITE prose output. You get both layers — raw JSON in the collapsible panel, prose in the main output." },
    { q: "Can I run this offline?", a: "The /api/process route runs entirely in Node and works offline. Only /api/analyze (the prose layer) needs the MiMo Token Plan endpoint. If you don't set MIMO_API_KEY, the tool still functions — you just won't get the prose layer." },
    { q: "How accurate is the MiMo output?", a: "MiMo v2.5 Pro is a reasoning-class model with chain-of-thought routing. Output is deterministic when the local /api/process layer hands it structured input. For critical decisions, treat output as a draft, not a verdict." },
  ];
  return (
    <section className="max-w-6xl mx-auto px-4 md:px-6 py-12 border-t border-[var(--line)] mt-12">
      <div className="text-[11px] uppercase tracking-[0.22em] text-[var(--ink-soft)] font-mono">FAQ</div>
      <h2 className="text-2xl md:text-3xl font-bold mt-2">Operational questions, briefly answered.</h2>
      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-6">
        {items.map((it) => (
          <div key={it.q}>
            <div className="text-[14.5px] font-medium">{it.q}</div>
            <div className="text-[13px] text-[var(--ink-soft)] mt-1.5 leading-relaxed">{it.a}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

function AboutSection() {
  return (
    <section className="max-w-6xl mx-auto px-4 md:px-6 py-12 border-t border-[var(--line)]">
      <div className="grid grid-cols-1 md:grid-cols-[1fr_2fr] gap-8">
        <div>
          <div className="text-[11px] uppercase tracking-[0.22em] text-[var(--ink-soft)] font-mono">About</div>
          <div className="text-2xl md:text-3xl font-bold mt-2">Why this exists.</div>
        </div>
        <div className="text-[14px] leading-relaxed text-[var(--ink-soft)] space-y-4">
          <p>YAML accepts everything and breaks subtly. YamlLens parses your document, infers the implicit schema, flags type ambiguity (yes/no booleans, octal numbers, quoted vs unquoted strings), surfaces duplicate keys silently overriding earlier ones, and proposes a stricter shape.</p>
          <p>YamlLens ships as a single Next.js app — local processing in /api/process, streaming MiMo prose in /api/analyze. No DB, no auth, no telemetry. Your input never leaves the request.</p>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-[var(--line)] mt-12">
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-6 flex items-center justify-between gap-4 flex-wrap text-[11px] text-[var(--ink-soft)] font-mono">
        <div>YamlLens · MIT</div>
        <div className="flex items-center gap-3">
          <span className="px-2 py-0.5 rounded-full text-[10px]" style={{background: "var(--accent)20", color: "var(--accent)", border: "1px solid var(--accent)40"}}>Powered by MiMo v2.5 Pro</span>
        </div>
      </div>
    </footer>
  );
}
