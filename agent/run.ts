import "dotenv/config";
import { askPrimystWholesale } from "./index";

const prompt = process.argv.slice(2).join(" ").trim();

if (!prompt) {
  console.error('Usage: npm run agent:test -- "What is happening with Greenfield\'s order?"');
  process.exit(1);
}

const result = await askPrimystWholesale(prompt);
console.log(result.text);
console.log(`\n[agent steps: ${result.steps}]`);
