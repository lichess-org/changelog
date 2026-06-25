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

export function loadConfig(): Config {
  const githubToken = Bun.env.GITHUB_TOKEN;
  if (!githubToken) {
    console.error("Error: GITHUB_TOKEN environment variable is required.");
    console.error(
      "Create a .env file with GITHUB_TOKEN=ghp_... or export it in your shell."
    );
    process.exit(1);
  }
  return { org: ORG, repoUrl: REPO_URL, githubToken, excludedUsers: EXCLUDED_USERS, excludedTitlePatterns: EXCLUDED_TITLE_PATTERNS };
}
