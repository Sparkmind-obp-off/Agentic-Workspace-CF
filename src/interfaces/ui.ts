/**
 * Minimal browser-first console (works on Android). The token is kept in
 * memory only — never localStorage/sessionStorage — and all data comes from
 * the authenticated REST API, so nothing is shown as connected unless the
 * server reports it.
 */
export function renderConsole(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Agentic Workspace CF</title>
<script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-950 text-slate-100 min-h-screen">
<header class="border-b border-slate-800 px-4 py-3 flex flex-wrap items-center gap-3">
  <h1 class="font-semibold text-lg">Agentic Workspace <span class="text-sky-400">CF</span></h1>
  <span id="health-badge" class="text-xs px-2 py-1 rounded bg-slate-800">checking…</span>
  <nav class="ml-auto flex gap-3 text-sm text-slate-400">
    <a class="hover:text-white" href="/openapi.json">OpenAPI</a>
    <a class="hover:text-white" href="/health">Health</a>
  </nav>
</header>
<main class="max-w-5xl mx-auto p-4 space-y-4">
  <section id="auth-section" class="bg-slate-900 rounded-lg p-4 space-y-2">
    <label for="token-input" class="text-sm text-slate-400">API key (kept in memory only; reload clears it)</label>
    <div class="flex gap-2">
      <input id="token-input" type="password" autocomplete="off" class="flex-1 bg-slate-800 rounded px-3 py-2 text-sm" placeholder="aw_…">
      <button id="connect-button" class="bg-sky-600 hover:bg-sky-500 rounded px-4 py-2 text-sm">Connect</button>
    </div>
    <p id="auth-status" class="text-xs text-slate-500"></p>
  </section>

  <section id="dashboard" class="hidden space-y-4">
    <div id="overview-cards" class="grid grid-cols-2 md:grid-cols-4 gap-3"></div>

    <article class="bg-slate-900 rounded-lg p-4">
      <h2 class="font-medium mb-2">Submit run</h2>
      <form id="run-form" class="grid gap-2 md:grid-cols-[1fr_2fr_auto]">
        <select id="agent-select" class="bg-slate-800 rounded px-3 py-2 text-sm"></select>
        <input id="run-input" class="bg-slate-800 rounded px-3 py-2 text-sm font-mono" value='{"message":"hello"}'>
        <button class="bg-emerald-600 hover:bg-emerald-500 rounded px-4 py-2 text-sm">Submit</button>
      </form>
      <pre id="run-result" class="mt-2 text-xs text-slate-400 whitespace-pre-wrap"></pre>
    </article>

    <article class="bg-slate-900 rounded-lg p-4">
      <h2 class="font-medium mb-2">Pending approvals</h2>
      <ul id="approval-list" class="space-y-2 text-sm"></ul>
    </article>

    <article class="bg-slate-900 rounded-lg p-4 overflow-x-auto">
      <h2 class="font-medium mb-2">Recent runs</h2>
      <table class="w-full text-xs"><thead class="text-slate-400 text-left"><tr><th>ID</th><th>Agent</th><th>Status</th><th>Created</th></tr></thead><tbody id="run-table"></tbody></table>
    </article>

    <article class="bg-slate-900 rounded-lg p-4 overflow-x-auto">
      <h2 class="font-medium mb-2">Providers &amp; runtimes</h2>
      <table class="w-full text-xs"><thead class="text-slate-400 text-left"><tr><th>Provider</th><th>Decision</th><th>Cost</th><th>State</th></tr></thead><tbody id="provider-table"></tbody></table>
    </article>

    <article class="bg-slate-900 rounded-lg p-4">
      <h2 class="font-medium mb-2">MCP endpoint</h2>
      <p class="text-sm text-slate-400">Streamable HTTP: <code id="mcp-url" class="text-sky-300"></code> — header <code>Authorization: Bearer &lt;key&gt;</code>. Tools are filtered by the key's scopes.</p>
    </article>
  </section>
</main>
<script>
(() => {
  let token = "";
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  $("mcp-url").textContent = location.origin + "/mcp";

  fetch("/health").then((r) => r.json()).then((h) => {
    $("health-badge").textContent = h.database ? "online · D1 bound" : "online · no D1";
    $("health-badge").className = "text-xs px-2 py-1 rounded " + (h.database ? "bg-emerald-900 text-emerald-200" : "bg-amber-900 text-amber-200");
  }).catch(() => { $("health-badge").textContent = "offline"; });

  async function api(path, init = {}) {
    const res = await fetch(path, { ...init, headers: { "content-type": "application/json", authorization: "Bearer " + token, ...(init.headers || {}) } });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((body.error && body.error.message) || res.statusText);
    return body;
  }

  async function refresh() {
    const ov = await api("/api/v1/workspace");
    const counts = ov.runCounts || {};
    const cards = [["Workspace", ov.workspace.name], ["Agents", ov.agentCount], ["Pending approvals", ov.pendingApprovals], ["Succeeded runs", counts.succeeded || 0]];
    $("overview-cards").innerHTML = cards.map(([k, v]) => '<div class="bg-slate-900 rounded-lg p-3"><div class="text-xs text-slate-400">' + esc(k) + '</div><div class="text-lg">' + esc(v) + "</div></div>").join("");

    const scopes = ov.principal.scopes;
    const can = (s) => scopes.includes("admin") || scopes.includes(s);

    if (can("workspace:read")) {
      const agents = (await api("/api/v1/agents")).data;
      $("agent-select").innerHTML = agents.map((a) => '<option value="' + esc(a.id) + '">' + esc(a.name) + " · " + esc(a.runtime) + "</option>").join("");
    }
    if (can("runs:read")) {
      const runs = (await api("/api/v1/runs?limit=15")).data;
      $("run-table").innerHTML = runs.map((r) => "<tr class='border-t border-slate-800'><td class='py-1 font-mono'>" + esc(r.id.slice(0, 14)) + "…</td><td>" + esc(r.agentId.slice(0, 12)) + "…</td><td>" + esc(r.status) + "</td><td>" + esc(r.createdAt) + "</td></tr>").join("");
      const approvals = (await api("/api/v1/approvals?status=pending")).data;
      $("approval-list").innerHTML = approvals.length ? approvals.map((a) => '<li class="flex flex-wrap items-center gap-2"><span class="font-mono">' + esc(a.runId) + '</span>' + (can("approvals:write") ? '<button data-id="' + esc(a.id) + '" data-d="approve" class="decide bg-emerald-700 rounded px-2 py-1">Approve</button><button data-id="' + esc(a.id) + '" data-d="reject" class="decide bg-rose-700 rounded px-2 py-1">Reject</button>' : "") + "</li>").join("") : '<li class="text-slate-500">None</li>';
    }
    if (can("providers:read")) {
      const providers = (await api("/api/v1/providers")).data;
      $("provider-table").innerHTML = providers.map((p) => "<tr class='border-t border-slate-800'><td class='py-1'>" + esc(p.name) + "</td><td>" + esc(p.decision) + "</td><td>" + esc(p.costModel) + "</td><td>" + (p.configured ? "✅ " : "⚪ ") + esc(p.statusDetail) + "</td></tr>").join("");
    }
  }

  $("connect-button").addEventListener("click", async () => {
    token = $("token-input").value.trim();
    $("token-input").value = "";
    try { await refresh(); $("dashboard").classList.remove("hidden"); $("auth-status").textContent = "Connected."; }
    catch (e) { $("auth-status").textContent = "Error: " + e.message; }
  });

  $("run-form").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    let input;
    try { input = JSON.parse($("run-input").value); } catch { $("run-result").textContent = "Input must be valid JSON"; return; }
    try {
      const run = await api("/api/v1/runs", { method: "POST", body: JSON.stringify({ agentId: $("agent-select").value, input }) });
      $("run-result").textContent = JSON.stringify(run, null, 2);
      await refresh();
    } catch (e) { $("run-result").textContent = "Error: " + e.message; }
  });

  document.addEventListener("click", async (ev) => {
    const btn = ev.target.closest(".decide");
    if (!btn) return;
    try { await api("/api/v1/approvals/" + btn.dataset.id + "/decision", { method: "POST", body: JSON.stringify({ decision: btn.dataset.d }) }); await refresh(); }
    catch (e) { alert(e.message); }
  });
})();
</script>
</body>
</html>`;
}
