import index from "./index.html";
import { loadConfig } from "./src/config";
import { fetchMergedPRs, fetchDirectCommits } from "./src/github";
import { formatPRs, formatDirectCommits } from "./src/formatter";

const config = loadConfig();

const isDev = Bun.env.NODE_ENV !== "production";

Bun.serve({
  port: isDev ? 3000 : 9091,
  routes: {
    "/": index,
    "/api/version": () => Response.json({ sha: Bun.env.COMMIT_SHA ?? "dev", repoUrl: config.repoUrl, org: config.org }),
    "/api/changelog": {
      async POST(req, server) {
        // This is a long-running streamed response; disable the default 10s idle
        // timeout so slow GitHub API calls don't get the connection killed mid-scan.
        server.timeout(req, 0);

        const { from, to } = (await req.json()) as { from: string; to: string };

        const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
        if (!from || !to || !dateRegex.test(from) || !dateRegex.test(to)) {
          return Response.json(
            { error: "Dates must be in YYYY-MM-DD format." },
            { status: 400 }
          );
        }

        const stream = new ReadableStream({
          async start(controller) {
            const encoder = new TextEncoder();
            const send = (event: object) => {
              controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
            };

            try {
              const [prs, directCommits] = await Promise.all([
                fetchMergedPRs(config, { from, to }, send),
                fetchDirectCommits(config, { from, to }, send),
              ]);
              const prChangelog = formatPRs(prs);
              const commitChangelog = formatDirectCommits(directCommits);
              const allRepos = new Set([...prs.map((pr) => pr.repo), ...directCommits.map((c) => c.repo)]);
              const allAuthors = new Set([...prs.map((pr) => pr.author), ...directCommits.map((c) => c.author)]);
              send({
                type: "done",
                prChangelog,
                commitChangelog,
                prCount: prs.length,
                commitCount: directCommits.length,
                repoCount: allRepos.size,
                contributorCount: allAuthors.size,
              });
            } catch (error) {
              const message =
                error instanceof Error ? error.message : "An unexpected error occurred.";
              send({ type: "error", message });
            } finally {
              controller.close();
            }
          },
        });

        return new Response(stream, {
          headers: { "Content-Type": "application/x-ndjson" },
        });
      },
    },
  },
  development: isDev ? { hmr: true, console: true } : false,
});
