import index from "./index.html";
import { loadConfig } from "./src/config";
import { fetchMergedPRs } from "./src/github";
import { formatChangelog } from "./src/formatter";

const config = loadConfig();

const isDev = Bun.env.NODE_ENV !== "production";

Bun.serve({
  port: isDev ? 3000 : 9091,
  routes: {
    "/": index,
    "/api/version": () => Response.json({ sha: Bun.env.COMMIT_SHA ?? "dev", repoUrl: config.repoUrl, org: config.org }),
    "/api/changelog": {
      async POST(req) {
        const { from, to } = (await req.json()) as { from: string; to: string };

        const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
        if (!from || !to || !dateRegex.test(from) || !dateRegex.test(to)) {
          return Response.json(
            { error: "Dates must be in YYYY-MM-DD format." },
            { status: 400 }
          );
        }

        try {
          const prs = await fetchMergedPRs(config, { from, to });
          const changelog = formatChangelog(prs);
          const repoCount = new Set(prs.map((pr) => pr.repo)).size;
          const contributorCount = new Set(prs.map((pr) => pr.author)).size;
          return Response.json({ changelog, prCount: prs.length, repoCount, contributorCount });
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "An unexpected error occurred.";
          return Response.json({ error: message }, { status: 500 });
        }
      },
    },
  },
  development: isDev ? { hmr: true, console: true } : false,
});
