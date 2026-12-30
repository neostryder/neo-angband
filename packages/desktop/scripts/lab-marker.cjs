const { createHash } = require("node:crypto");
const { readFile, writeFile } = require("node:fs/promises");
const path = require("node:path");

const sha256 = (data) => createHash("sha256").update(data).digest("hex");

module.exports = async (context) => {
  if (context.electronPlatformName !== "win32" || process.env.NEO_ANGBAND_LAB_BUILD !== "1") return;
  const root = path.resolve(__dirname, "..");
  const build = JSON.parse(await readFile(path.join(root, "dist", "lab-build.json"), "utf8"));
  if (build.hidden !== true) throw new Error("ERR_LAB_BUILD_CHANGED");
  const main = await readFile(path.join(root, "dist", "main.cjs"));
  if (sha256(main) !== build.mainSha256) throw new Error("ERR_LAB_BUILD_CHANGED");
  const asar = await readFile(path.join(context.appOutDir, "resources", "app.asar"));
  await writeFile(path.join(context.appOutDir, "neo-angband-lab.json"), JSON.stringify({
    hidden: 1,
    asarSha256: sha256(asar),
  }));
};
