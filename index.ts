import { parseArgs } from "util";
import { loadConfig } from "./src/config";
import { fetchMergedPRs } from "./src/github";
import { formatChangelog } from "./src/formatter";

const { values } = parseArgs({
  args: Bun.argv,
  options: {
    from: { type: "string" },
    to: { type: "string" },
  },
  strict: true,
  allowPositionals: true,
});

if (!values.from || !values.to) {
  console.error("Usage: bun run index.ts --from YYYY-MM-DD --to YYYY-MM-DD");
  process.exit(1);
}

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
if (!dateRegex.test(values.from) || !dateRegex.test(values.to)) {
  console.error("Error: Dates must be in YYYY-MM-DD format.");
  process.exit(1);
}

const config = loadConfig();
const dateRange = { from: values.from, to: values.to };

console.error(
  `Fetching merged PRs for ${config.org} from ${dateRange.from} to ${dateRange.to}...`
);

try {
  const prs = await fetchMergedPRs(config, dateRange);
  console.error(`Found ${prs.length} merged pull request(s).`);
  console.log(formatChangelog(prs));
} catch (error) {
  if (error instanceof Error) {
    if (error.message.includes("Bad credentials")) {
      console.error("Error: Authentication failed. Check your GITHUB_TOKEN.");
    } else {
      console.error(`Error: ${error.message}`);
    }
  } else {
    console.error("An unexpected error occurred.");
  }
  process.exit(1);
}
