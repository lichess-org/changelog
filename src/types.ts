export interface MergedPR {
  repo: string;
  number: number;
  title: string;
  author: string;
  mergedAt: string;
  url: string;
}

export interface Config {
  org: string;
  repoUrl: string;
  githubToken: string;
  excludedUsers: string[];
  excludedTitlePatterns: string[];
}

export interface DateRange {
  from: string;
  to: string;
}
