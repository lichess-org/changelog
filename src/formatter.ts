import type { MergedPR, DirectCommit } from "./types";

export function formatChangelog(prs: MergedPR[], directCommits: DirectCommit[]): string {
  const prSections = buildPRSections(prs);
  const commitSections = buildCommitSections(directCommits);

  if (prSections.length === 0 && commitSections.length === 0) {
    return "No merged pull requests or direct commits found for the given date range.";
  }

  return [...prSections, ...commitSections].join("\n\n");
}

export function formatPRs(prs: MergedPR[]): string {
  const sections = buildPRSections(prs);
  return sections.length > 0
    ? sections.join("\n\n")
    : "No merged pull requests found for the given date range.";
}

export function formatDirectCommits(commits: DirectCommit[]): string {
  const sections = buildCommitSections(commits);
  return sections.length > 0
    ? sections.join("\n\n")
    : "No direct commits found for the given date range.";
}

function buildPRSections(prs: MergedPR[]): string[] {
  if (prs.length === 0) return [];

  const byRepo = new Map<string, MergedPR[]>();
  for (const pr of prs) {
    const list = byRepo.get(pr.repo) ?? [];
    list.push(pr);
    byRepo.set(pr.repo, list);
  }

  return [...byRepo.keys()].sort().map((repo) => {
    const repoPRs = byRepo.get(repo)!;
    repoPRs.sort((a, b) => b.mergedAt.localeCompare(a.mergedAt));

    const lines = repoPRs.map(
      (pr) =>
        `  - ${pr.title} ([#${pr.number}](${pr.url})) by [${pr.author}](https://github.com/${pr.author})`
    );

    return `## ${repo}\n${lines.join("\n")}`;
  });
}

function buildCommitSections(commits: DirectCommit[]): string[] {
  if (commits.length === 0) return [];

  const byRepo = new Map<string, DirectCommit[]>();
  for (const commit of commits) {
    const list = byRepo.get(commit.repo) ?? [];
    list.push(commit);
    byRepo.set(commit.repo, list);
  }

  return [...byRepo.keys()].sort().map((repo) => {
    const repoCommits = byRepo.get(repo)!;
    repoCommits.sort((a, b) => b.committedAt.localeCompare(a.committedAt));

    const lines = repoCommits.map(
      (c) =>
        `  - ${c.message} ([${c.sha.slice(0, 7)}](${c.url})) by [${c.author}](https://github.com/${c.author})`
    );

    return `## ${repo} (direct commits)\n${lines.join("\n")}`;
  });
}
