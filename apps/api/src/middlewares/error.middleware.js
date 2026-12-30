function errorHandler(err, _req, res, _next) {
  console.error("API Error:", err);
  const status = err.statusCode || 500;
  res.status(status).json({
    success: false,
    message: err.message || "Internal server error",
  });
}

module.exports = { errorHandler };
