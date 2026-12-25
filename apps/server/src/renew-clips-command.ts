import { existsSync } from "node:fs";
import path from "node:path";

import { dataDirectoryPath, envFilePath, loadConfig } from "./config.js";
import { renewClips } from "./renew-clips.js";

try {
  const config = loadConfig(envFilePath());
  const dataDirectory = dataDirectoryPath();
  if (!existsSync(path.join(dataDirectory, "sona.db"))) {
    throw new Error(`There is no Sona data in ${dataDirectory}`);
  }

  const { failed } = await renewClips({
    dataDirectory,
    getKey: () => config.voiceKey,
    region: config.voiceRegion,
    say: console.log,
  });
  process.exitCode = failed > 0 ? 1 : 0;
} catch (error) {
  console.error(error instanceof Error ? error.message : "This did not work.");
  process.exitCode = 1;
}
