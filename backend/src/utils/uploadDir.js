const fs = require("fs");
const path = require("path");
const env = require("../config/env");

// Resolve upload root and lazily create subdirectories so mounted volumes work after container swap.
const ensureUploadSubdir = (subdir = "") => {
  const target = subdir
    ? path.resolve(env.uploadDir, subdir)
    : path.resolve(env.uploadDir);
  if (!fs.existsSync(target)) {
    fs.mkdirSync(target, { recursive: true });
  }
  return target;
};

module.exports = { ensureUploadSubdir };
