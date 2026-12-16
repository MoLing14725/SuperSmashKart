import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import * as runtime from "./room-runtime.mjs";

try {
  const [script, flag, seats, ...rest] = process.argv.slice(2);
  if (!script || flag !== "--seats" || !/^\d+$/.test(seats ?? "") || rest.length)
    throw new Error("Usage: room-check.mjs <room.server.js> --seats N");
  const config = runtime.parseRoomConfig(JSON.parse(await readFile(join(dirname(script), "room.json"), "utf8")));
  if (config.seats !== Number(seats)) throw new Error("--seats must match room.json.");
  const account = await readFile(join(dirname(script), "account.server.js"), "utf8").catch(error => {
    if (error.code !== "ENOENT") throw error;
  });
  const result = await runtime.checkRoom(await readFile(script, "utf8"), config, account);
  console.log(`room-check passed: ${result.steps} steps, ${result.completed} completed games`);
  for (const warning of result.warnings) console.warn("Warning: " + warning);
  if (result.account) console.log("account-check passed: " + JSON.stringify(result.account));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
