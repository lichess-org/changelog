import type { MergedPR } from "./types";

export function formatChangelog(prs: MergedPR[]): string {
  if (prs.length === 0) {
    return "No merged pull requests found for the given date range.";
  }

  const byRepo = new Map<string, MergedPR[]>();
  for (const pr of prs) {
    const existing = byRepo.get(pr.repo);
    if (existing) {
      existing.push(pr);
    } else {
      byRepo.set(pr.repo, [pr]);
    }
  }

  const sortedRepos = [...byRepo.keys()].sort();

  const sections = sortedRepos.map((repo) => {
    const repoPRs = byRepo.get(repo)!;
    repoPRs.sort((a, b) => b.mergedAt.localeCompare(a.mergedAt));

    const lines = repoPRs.map((pr) => {
      return `  - ${pr.title} ([#${pr.number}](${pr.url})) by [@${pr.author}](https://github.com/${pr.author})`;
    });

    return `## ${repo}\n${lines.join("\n")}`;
  });

  return sections.join("\n\n");
}
