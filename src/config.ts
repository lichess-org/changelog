import { readFileSync } from "fs";
import type { Config } from "./types";

const ORG = "lichess-org";
const REPO_URL = "https://github.com/lichess-org/changelog";

const EXCLUDED_USERS = [
  "scala-steward",
  "dependabot[bot]",
  "github-actions[bot]",
];

const EXCLUDED_TITLE_PATTERNS = [
  "New Crowdin updates",
];

function loadGithubToken(): string {
  if (Bun.env.GITHUB_TOKEN) return Bun.env.GITHUB_TOKEN;

  const secretFile = Bun.env.GITHUB_TOKEN_FILE;
  if (secretFile) {
    return readFileSync(secretFile, "utf-8").trim();
  }

  console.error("Error: GITHUB_TOKEN or GITHUB_TOKEN_FILE is required.");
  console.error(
    "Create a .env file with GITHUB_TOKEN=ghp_... or export it in your shell."
  );
  process.exit(1);
}

export function loadConfig(): Config {
  const githubToken = loadGithubToken();
  return { org: ORG, repoUrl: REPO_URL, githubToken, excludedUsers: EXCLUDED_USERS, excludedTitlePatterns: EXCLUDED_TITLE_PATTERNS };
}
