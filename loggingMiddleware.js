
function loggingMiddleware(options = {}) {
  const {
    logger = console, 
    level = "info",
    includeBody = false, 
    redactHeaders = ["authorization", "cookie"],
  } = options;

  const redact = (obj) => {
    if (!obj || typeof obj !== "object") return obj;
    const clone = { ...obj };
    for (const k of redactHeaders) {
      if (clone[k] !== undefined) clone[k] = "[REDACTED]";
      const lower = String(k).toLowerCase();
      for (const key of Object.keys(clone)) {
        if (String(key).toLowerCase() === lower) clone[key] = "[REDACTED]";
      }
    }
    return clone;
  };

  return (req, res, next) => {
    const startedAt = process.hrtime.bigint();

    const { method, originalUrl } = req;
    const headers = redact(req.headers);

    
    let body = undefined;
    if (includeBody) {
      
      body = req.body;
    }

  
    const originalWrite = res.write;
    const originalEnd = res.end;
    let bytesWritten = 0;

    res.write = function (...args) {
      if (typeof args[0] === "string") bytesWritten += Buffer.byteLength(args[0]);
      else if (args[0] instanceof Buffer) bytesWritten += args[0].length;
      return originalWrite.apply(res, args);
    };

    res.end = function (...args) {
      if (typeof args[0] === "string") bytesWritten += Buffer.byteLength(args[0]);
      else if (args[0] instanceof Buffer) bytesWritten += args[0].length;
      return originalEnd.apply(res, args);
    };

    res.on("finish", () => {
      const endedAt = process.hrtime.bigint();
      const durationMs = Number(endedAt - startedAt) / 1e6;

      const logPayload = {
        time: new Date().toISOString(),
        level,
        request: {
          method,
          url: originalUrl,
          headers,
          ...(includeBody ? { body } : null),
        },
        response: {
          status: res.statusCode,
          bytes: bytesWritten,
          durationMs: Math.round(durationMs * 100) / 100,
        },
      };

     
      if (typeof logger?.[level] === "function") logger[level](logPayload);
      else if (typeof logger?.log === "function") logger.log(logPayload);
      else console.log(logPayload);
    });

    next();
  };
}

module.exports = { loggingMiddleware };
