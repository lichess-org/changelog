export interface MergedPR {
  repo: string;
  number: number;
  title: string;
  author: string;
  mergedAt: string;
  url: string;
}

export interface DirectCommit {
  repo: string;
  sha: string;
  message: string;
  author: string;
  committedAt: string;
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

export type ProgressEvent =
  | { type: "status"; message: string }
  | { type: "warning"; message: string };

export type ProgressCallback = (event: ProgressEvent) => void;
