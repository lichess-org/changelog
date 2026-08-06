import { Octokit } from "octokit";
import type { MergedPR, DirectCommit, DateRange, Config, ProgressCallback } from "./types";

function extractRepoName(repositoryUrl: string): string {
  return repositoryUrl.split("/").pop() ?? "unknown";
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function createOctokit(config: Config, onProgress?: ProgressCallback): Octokit {
  return new Octokit({
    auth: config.githubToken,
    log: {
      debug: () => {},
      info: () => {},
      warn: (message: string) => {
        if (onProgress) onProgress({ type: "warning", message });
        else console.warn(message);
      },
      error: (message: string) => {
        if (onProgress) onProgress({ type: "warning", message });
        else console.error(message);
      },
    },
  });
}

async function batchedMap<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += concurrency) {
    const batch = await Promise.all(items.slice(i, i + concurrency).map(fn));
    results.push(...batch);
  }
  return results;
}

export async function fetchMergedPRs(
  config: Config,
  dateRange: DateRange,
  onProgress?: ProgressCallback
): Promise<MergedPR[]> {
  const octokit = createOctokit(config, onProgress);

  onProgress?.({ type: "status", message: `Searching merged pull requests in ${config.org}…` });

  const query = `is:pr is:merged is:public org:${config.org} merged:${dateRange.from}..${dateRange.to}`;

  const results = await octokit.paginate(
    octokit.rest.search.issuesAndPullRequests,
    { q: query, per_page: 100 },
    (response) => response.data
  );

  if (results.length >= 1000) {
    const message =
      "Search returned 1000 results, which is the GitHub API limit. " +
      "Some PRs may be missing. Try a narrower date range.";
    if (onProgress) onProgress({ type: "warning", message });
    else console.warn(`Warning: ${message}`);
  }

  onProgress?.({ type: "status", message: `Found ${results.length} merged pull request(s).` });

  return results
    .filter((item) => !config.excludedUsers.includes(item.user?.login ?? ""))
    .filter((item) => !config.excludedTitlePatterns.some((p) => item.title.includes(p)))
    .map((item) => ({
      repo: extractRepoName(item.repository_url),
      number: item.number,
      title: item.title,
      author: item.user?.login ?? "unknown",
      mergedAt: item.pull_request?.merged_at ?? "",
      url: item.html_url,
    }));
}

export async function fetchDirectCommits(
  config: Config,
  dateRange: DateRange,
  onProgress?: ProgressCallback
): Promise<DirectCommit[]> {
  const octokit = createOctokit(config, onProgress);

  onProgress?.({ type: "status", message: `Listing repositories in ${config.org}…` });

  const repos = await octokit.paginate(octokit.rest.repos.listForOrg, {
    org: config.org,
    type: "public",
    per_page: 100,
  });

  const since = `${dateRange.from}T00:00:00Z`;
  const until = `${dateRange.to}T23:59:59Z`;

  const activeRepos = repos.filter(
    (r) => !r.archived && !r.fork && r.pushed_at && r.pushed_at >= dateRange.from
  );

  onProgress?.({
    type: "status",
    message: `Scanning ${activeRepos.length} repositor${activeRepos.length === 1 ? "y" : "ies"} for direct commits…`,
  });

  let scanned = 0;

  const results = await batchedMap(activeRepos, 5, async (repo) => {
    onProgress?.({ type: "status", message: `Scanning ${repo.name}…` });

    let commits;
    try {
      commits = await octokit.paginate(octokit.rest.repos.listCommits, {
        owner: config.org,
        repo: repo.name,
        sha: repo.default_branch ?? "main",
        since,
        until,
        per_page: 100,
      });
    } catch (error) {
      onProgress?.({
        type: "warning",
        message: `Skipped ${repo.name}: ${errorMessage(error)}`,
      });
      scanned++;
      return [] as DirectCommit[];
    }

    // Skip merge commits (2+ parents) up front to save API calls
    const candidates = commits.filter((commit) => {
      const author = commit.author?.login ?? "";
      if (config.excludedUsers.includes(author)) return false;
      if (commit.parents.length > 1) return false;
      return true;
    });

    if (candidates.length === 0) {
      scanned++;
      onProgress?.({ type: "status", message: `Scanned ${repo.name} (${scanned}/${activeRepos.length})` });
      return [] as DirectCommit[];
    }

    const direct = await batchedMap(candidates, 10, async (commit) => {
      try {
        const { data: prs } =
          await octokit.rest.repos.listPullRequestsAssociatedWithCommit({
            owner: config.org,
            repo: repo.name,
            commit_sha: commit.sha,
          });

        if (prs.length > 0) return null;

        const author =
          commit.author?.login ??
          commit.commit.author?.name ??
          "unknown";
        if (config.excludedUsers.includes(author)) return null;

        return {
          repo: repo.name,
          sha: commit.sha,
          message: commit.commit.message?.split("\n")[0] ?? "",
          author,
          committedAt:
            commit.commit.committer?.date ??
            commit.commit.author?.date ??
            "",
          url: commit.html_url,
        } satisfies DirectCommit;
      } catch (error) {
        onProgress?.({
          type: "warning",
          message: `Failed to check ${repo.name}@${commit.sha.slice(0, 7)}: ${errorMessage(error)}`,
        });
        return null;
      }
    });

    scanned++;
    onProgress?.({ type: "status", message: `Scanned ${repo.name} (${scanned}/${activeRepos.length})` });

    return direct.filter((c): c is DirectCommit => c !== null);
  });

  return results.flat();
}
