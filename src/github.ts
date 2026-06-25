import { Octokit } from "octokit";
import type { MergedPR, DateRange, Config } from "./types";

function extractRepoName(repositoryUrl: string): string {
  return repositoryUrl.split("/").pop() ?? "unknown";
}

export async function fetchMergedPRs(
  config: Config,
  dateRange: DateRange
): Promise<MergedPR[]> {
  const octokit = new Octokit({ auth: config.githubToken });

  const query = `is:pr is:merged org:${config.org} merged:${dateRange.from}..${dateRange.to}`;

  const results = await octokit.paginate(
    octokit.rest.search.issuesAndPullRequests,
    { q: query, per_page: 100 },
    (response) => response.data
  );

  if (results.length >= 1000) {
    console.warn(
      "Warning: Search returned 1000 results, which is the GitHub API limit. " +
        "Some PRs may be missing. Try a narrower date range."
    );
  }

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
