const buildPayload = (level, message, meta) => ({
  timestamp: new Date().toISOString(),
  level,
  message,
  ...(meta && typeof meta === "object" ? { meta } : {}),
});

const info = (message, meta) => {
  console.log(JSON.stringify(buildPayload("info", message, meta)));
};

const error = (message, meta) => {
  console.error(JSON.stringify(buildPayload("error", message, meta)));
};

module.exports = {
  info,
  error,
};
