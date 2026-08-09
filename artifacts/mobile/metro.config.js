const { getDefaultConfig } = require("@expo/metro-config");
const path = require("path");
const os = require("os");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

// CRITICAL: Override watchFolders.
// getDefaultConfig auto-detects pnpm workspaces and adds sibling packages
// (mockup-sandbox, api-server, lib/*) — those cause Metro to hang on
// Windows without Watchman. We only need the project root and the
// hoisted root node_modules (for asset resolution of .pnpm packages).
config.watchFolders = [
  projectRoot,
  path.join(workspaceRoot, "node_modules"),
];

// pnpm workspace: resolve modules from both project and workspace root
config.resolver.nodeModulesPaths = [
  path.join(projectRoot, "node_modules"),
  path.join(workspaceRoot, "node_modules"),
];

// Use half the CPU cores to prevent system overload
config.maxWorkers = Math.max(2, Math.floor(os.cpus().length / 2));

// Inline module requires so startup doesn't evaluate unused modules
config.transformer.inlineRequires = true;

// Skip .babelrc lookup (babel.config.js is used instead)
config.transformer.enableBabelRCLookup = false;

// Disable Watchman on Windows (not available by default)
config.resolver.useWatchman = os.platform() !== "win32";

// Block everything outside this project from being resolved/bundled
config.resolver.blockList = [
  ...(config.resolver.blockList || []),
  // Exclude sibling workspace packages (already in watchFolders override)
  new RegExp(`^${workspaceRoot.replace(/[\\/]/g, "[\\\\/]")}artifacts[\\\\/](?!mobile)`),
  new RegExp(`^${workspaceRoot.replace(/[\\/]/g, "[\\\\/]")}lib[\\\\/]`),
  // Exclude test files and docs
  /\/__tests__\/.*/,
  /\.test\.[jt]sx?$/,
  /\.spec\.[jt]sx?$/,
  /\/docs\/.*/,
  /\/scripts\/.*/,
];

// Custom health endpoint for startup checks
config.server = {
  ...config.server,
  enhanceMiddleware: (middleware) => {
    return (req, res, next) => {
      if (req.url === "/status") {
        res.writeHead(200, { "Content-Type": "text/plain" });
        res.end("ok");
        return;
      }
      middleware(req, res, next);
    };
  },
};

module.exports = config;
