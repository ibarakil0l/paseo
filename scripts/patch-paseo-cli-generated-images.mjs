#!/usr/bin/env node
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const DEFAULT_SERVER_PATH = join(
  process.env.HOME ?? "",
  ".nvm/versions/node/v22.17.0/lib/node_modules/@getpaseo/cli/node_modules/@getpaseo/server",
);

const serverPath = process.argv[2] ? resolve(process.argv[2]) : DEFAULT_SERVER_PATH;
const timelinePath = join(
  serverPath,
  "dist/server/server/agent/providers/opencode/v2/timeline.js",
);

if (!existsSync(timelinePath)) {
  console.error(`Paseo server timeline module not found: ${timelinePath}`);
  console.error("Pass the @getpaseo/server package directory as the first argument.");
  process.exit(1);
}

const source = readFileSync(timelinePath, "utf8");
if (source.includes("generatedImageMessage")) {
  console.log(`Already patched: ${timelinePath}`);
  process.exit(0);
}

const IMPORT_ANCHOR = `import { STRUCTURED_OUTPUT_TOOL } from "./structured-output.js";`;
const CONSTRUCTOR_ANCHOR = `        this.emittedUsers = new Set();`;
const PUBLISH_ANCHOR = `            else if (message.type === "compaction")
                this.compactionMessage(message, push);
            published?.(message);`;
const USER_MESSAGE_ANCHOR = `    userMessage(message, state, push) {`;

if (
  !source.includes(IMPORT_ANCHOR) ||
  !source.includes(CONSTRUCTOR_ANCHOR) ||
  !source.includes(PUBLISH_ANCHOR) ||
  !source.includes(USER_MESSAGE_ANCHOR)
) {
  console.error("Installed Paseo server timeline.js has an unexpected shape; patch not applied.");
  process.exit(1);
}

const helpers = `${IMPORT_ANCHOR}
const GENERATED_IMAGE_SOURCES = new Set(["generate_image", "experimental_image_generate"]);
function isAbsoluteImagePath(value) {
    return typeof value === "string" && /^(?:\\/|[a-z]:[\\\\/])/i.test(value.trim());
}
function generatedImagePaths(message) {
    if (message.type !== "synthetic")
        return [];
    const metadata = message.metadata;
    if (!metadata || !GENERATED_IMAGE_SOURCES.has(metadata.source))
        return [];
    if (metadata.state !== undefined && metadata.state !== "completed")
        return [];
    const paths = [];
    const match = /Saved (?:image|\\d+(?: of \\d+)? images): (.+?) \\([^()\\r\\n]+\\)(?:\\.|; stopped at |$)/m.exec(message.text ?? "");
    if (match?.[1]) {
        for (const part of match[1].split(", ")) {
            const candidate = part.trim();
            if (isAbsoluteImagePath(candidate))
                paths.push(candidate);
        }
    }
    if (paths.length === 0 && isAbsoluteImagePath(metadata.path))
        paths.push(metadata.path.trim());
    return [...new Set(paths)];
}`;

const publishBlock = `            else if (message.type === "compaction")
                this.compactionMessage(message, push);
            else if (message.type === "synthetic")
                await this.generatedImageMessage(message, push);
            published?.(message);`;

const generatedImageMethod = `    async generatedImageMessage(message, push) {
        const paths = generatedImagePaths(message);
        if (paths.length === 0)
            return;
        const emittedKey = \`\${message.id}:\${paths.join("\\0")}\`;
        if (this.emittedGeneratedImages.has(emittedKey))
            return;
        this.emittedGeneratedImages.add(emittedKey);
        for (const [index, imagePath] of paths.entries()) {
            const imageItem = await renderProviderImageOutputAsAssistantMarkdown({ path: imagePath, altText: "Generated image" }, { messageId: \`generated-image:\${message.id}:\${index}\` });
            if (imageItem)
                push(imageItem);
        }
    }
${USER_MESSAGE_ANCHOR}`;

let patched = source
  .replace(IMPORT_ANCHOR, helpers)
  .replace(CONSTRUCTOR_ANCHOR, `${CONSTRUCTOR_ANCHOR}\n        this.emittedGeneratedImages = new Set();`)
  .replace(PUBLISH_ANCHOR, publishBlock)
  .replace(USER_MESSAGE_ANCHOR, generatedImageMethod);

if (patched === source) {
  console.error("Patch produced no changes.");
  process.exit(1);
}

const backupPath = `${timelinePath}.bak-generated-images`;
if (!existsSync(backupPath)) {
  copyFileSync(timelinePath, backupPath);
}
writeFileSync(timelinePath, patched);
console.log(`Patched: ${timelinePath}`);
console.log("Restart the Paseo daemon to load the change.");
