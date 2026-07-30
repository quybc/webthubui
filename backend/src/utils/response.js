const sendSuccess = (res, data = {}, message = "success", statusCode = 200) => {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
};

const sendError = (res, message = "error", statusCode = 400, extras = {}) => {
  const payload = {
    success: false,
    message,
  };

  if (extras.code) payload.code = extras.code;
  if (extras.details !== undefined && extras.details !== null) payload.details = extras.details;

  return res.status(statusCode).json(payload);
};

module.exports = {
  sendSuccess,
  sendError,
};

