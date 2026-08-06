const form = document.getElementById("form") as HTMLFormElement;
const fromInput = document.getElementById("from") as HTMLInputElement;
const toInput = document.getElementById("to") as HTMLInputElement;
const submitBtn = document.getElementById("submit") as HTMLButtonElement;
const statusEl = document.getElementById("status") as HTMLDivElement;
const spinnerEl = document.getElementById("spinner") as HTMLSpanElement;
const statusTextEl = document.getElementById("status-text") as HTMLSpanElement;
const warningsEl = document.getElementById("warnings") as HTMLDivElement;
const warningsListEl = document.getElementById("warnings-list") as HTMLUListElement;
const resultEl = document.getElementById("result") as HTMLDivElement;
const outputPrsEl = document.getElementById("output-prs") as HTMLPreElement;
const outputCommitsEl = document.getElementById("output-commits") as HTMLPreElement;
const outputPrsRenderedEl = document.getElementById("output-prs-rendered") as HTMLDivElement;
const outputCommitsRenderedEl = document.getElementById("output-commits-rendered") as HTMLDivElement;
const prsViewToggle = document.getElementById("prs-view-toggle") as HTMLDivElement;
const commitsViewToggle = document.getElementById("commits-view-toggle") as HTMLDivElement;
const titleEl = document.getElementById("title") as HTMLHeadingElement;
const statPrs = document.getElementById("stat-prs") as HTMLDivElement;
const statCommits = document.getElementById("stat-commits") as HTMLDivElement;
const statRepos = document.getElementById("stat-repos") as HTMLDivElement;
const statContributors = document.getElementById("stat-contributors") as HTMLDivElement;
const copyPrsBtn = document.getElementById("copy-prs") as HTMLButtonElement;
const copyCommitsBtn = document.getElementById("copy-commits") as HTMLButtonElement;
const versionEl = document.getElementById("version") as HTMLElement;

const today = new Date();
const firstOfThisMonth = new Date(today.getFullYear(), today.getMonth(), 1);
const lastMonthStart = new Date(firstOfThisMonth);
lastMonthStart.setMonth(lastMonthStart.getMonth() - 1);
const lastMonthEnd = new Date(firstOfThisMonth);
lastMonthEnd.setDate(lastMonthEnd.getDate() - 1);

const toISO = (d: Date) => d.toISOString().slice(0, 10);
fromInput.value = toISO(lastMonthStart);
toInput.value = toISO(lastMonthEnd);

type ChangelogEvent =
  | { type: "status"; message: string }
  | { type: "warning"; message: string }
  | {
      type: "done";
      prChangelog: string;
      commitChangelog: string;
      prCount: number;
      commitCount: number;
      repoCount: number;
      contributorCount: number;
    }
  | { type: "error"; message: string };

function setStatus(message: string) {
  statusEl.className = "status";
  spinnerEl.classList.remove("hidden");
  statusTextEl.textContent = message;
}

function setError(message: string) {
  statusEl.className = "status error";
  spinnerEl.classList.add("hidden");
  statusTextEl.textContent = message;
}

function addWarning(message: string) {
  warningsEl.classList.remove("hidden");
  const li = document.createElement("li");
  li.textContent = message;
  warningsListEl.appendChild(li);
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const from = fromInput.value;
  const to = toInput.value;
  if (!from || !to) return;

  submitBtn.disabled = true;
  setStatus("Starting…");
  resultEl.classList.add("hidden");
  warningsEl.classList.add("hidden");
  warningsListEl.innerHTML = "";

  try {
    const res = await fetch("/api/changelog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ from, to }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error);
      return;
    }

    let settled = false;

    const handleEvent = (event: ChangelogEvent) => {
      if (event.type === "status") {
        setStatus(event.message);
      } else if (event.type === "warning") {
        addWarning(event.message);
      } else if (event.type === "done") {
        settled = true;
        statusEl.classList.add("hidden");
        statPrs.textContent = String(event.prCount);
        statCommits.textContent = String(event.commitCount);
        statRepos.textContent = String(event.repoCount);
        statContributors.textContent = String(event.contributorCount);
        outputPrsEl.textContent = event.prChangelog;
        outputCommitsEl.textContent = event.commitChangelog;
        outputPrsRenderedEl.innerHTML = renderMarkdown(event.prChangelog);
        outputCommitsRenderedEl.innerHTML = renderMarkdown(event.commitChangelog);
        resultEl.classList.remove("hidden");
      } else if (event.type === "error") {
        settled = true;
        setError(event.message);
      }
    };

    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (line.trim()) handleEvent(JSON.parse(line));
      }
    }
    if (buffer.trim()) handleEvent(JSON.parse(buffer));

    if (!settled) {
      setError("Connection closed unexpectedly.");
    }
  } catch {
    setError("Request failed. Is the server running?");
  } finally {
    submitBtn.disabled = false;
  }
});

fetch("/api/version")
  .then((r) => r.json())
  .then((data: { sha: string; repoUrl: string; org: string }) => {
    titleEl.textContent = `${data.org} changelog generator`;
    const link = document.createElement("a");
    link.href = `${data.repoUrl}/commit/${data.sha}`;
    link.textContent = data.sha.slice(0, 7);
    link.target = "_blank";
    versionEl.appendChild(link);
  });

function setUpCopyButton(button: HTMLButtonElement, sourceEl: HTMLPreElement) {
  button.addEventListener("click", async () => {
    await navigator.clipboard.writeText(sourceEl.textContent ?? "");
    button.textContent = "Copied!";
    setTimeout(() => {
      button.textContent = "Copy";
    }, 1500);
  });
}

setUpCopyButton(copyPrsBtn, outputPrsEl);
setUpCopyButton(copyCommitsBtn, outputCommitsEl);

// Renders the small subset of markdown this app produces: "## " headings
// and "  - " list items, with [label](url) links inline.
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderInline(text: string): string {
  const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
  const parts: string[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = linkRegex.exec(text))) {
    parts.push(escapeHtml(text.slice(lastIndex, match.index)));
    parts.push(
      `<a href="${escapeHtml(match[2] ?? "")}" target="_blank" rel="noopener noreferrer">${escapeHtml(match[1] ?? "")}</a>`
    );
    lastIndex = match.index + match[0].length;
  }
  parts.push(escapeHtml(text.slice(lastIndex)));

  return parts.join("");
}

function renderMarkdown(markdown: string): string {
  const html: string[] = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      html.push("</ul>");
      inList = false;
    }
  };

  for (const line of markdown.split("\n")) {
    if (line.startsWith("## ")) {
      closeList();
      html.push(`<h2>${renderInline(line.slice(3))}</h2>`);
    } else if (/^\s*-\s+/.test(line)) {
      if (!inList) {
        html.push("<ul>");
        inList = true;
      }
      html.push(`<li>${renderInline(line.replace(/^\s*-\s+/, ""))}</li>`);
    } else if (line.trim() !== "") {
      closeList();
      html.push(`<p>${renderInline(line)}</p>`);
    }
  }
  closeList();

  return html.join("\n");
}

function setUpViewToggle(toggleEl: HTMLDivElement, preEl: HTMLPreElement, renderedEl: HTMLDivElement) {
  const buttons = toggleEl.querySelectorAll<HTMLButtonElement>(".view-toggle-btn");
  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      buttons.forEach((b) => b.classList.toggle("active", b === button));
      if (button.dataset.view === "visual") {
        renderedEl.innerHTML = renderMarkdown(preEl.textContent ?? "");
        preEl.classList.add("hidden");
        renderedEl.classList.remove("hidden");
      } else {
        preEl.classList.remove("hidden");
        renderedEl.classList.add("hidden");
      }
    });
  });
}

setUpViewToggle(prsViewToggle, outputPrsEl, outputPrsRenderedEl);
setUpViewToggle(commitsViewToggle, outputCommitsEl, outputCommitsRenderedEl);
