// =============================================================================
// Zod Validation Middleware
// =============================================================================

/**
 * Validates req.body against a Zod schema.
 * Returns 400 with field-level errors on failure.
 *
 * Usage: router.post('/route', validateBody(MySchema), handler)
 */
export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        error: "Validation failed.",
        code: "VALIDATION_ERROR",
        details: (result.error.issues || result.error.errors || []).map((e) => ({
          field: e.path.join("."),
          message: e.message,
        })),
      });
    }
    req.body = result.data; // Use the parsed/cleaned data
    next();
  };
}

/**
 * Validates req.params against a Zod schema.
 * Useful for UUID param validation.
 *
 * Usage: router.get('/:id', validateParams(UUIDParamSchema), handler)
 */
export function validateParams(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.params);
    if (!result.success) {
      return res.status(400).json({
        error: "Invalid URL parameters.",
        code: "VALIDATION_ERROR",
        details: (result.error.issues || result.error.errors || []).map((e) => ({
          field: e.path.join("."),
          message: e.message,
        })),
      });
    }
    req.params = result.data;
    next();
  };
}

/**
 * Validates req.query against a Zod schema.
 *
 * Usage: router.get('/list', validateQuery(ListQuerySchema), handler)
 */
export function validateQuery(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      return res.status(400).json({
        error: "Invalid query parameters.",
        code: "VALIDATION_ERROR",
        details: (result.error.issues || result.error.errors || []).map((e) => ({
          field: e.path.join("."),
          message: e.message,
        })),
      });
    }
    // Express 5 req.query is a getter. Use defineProperty to override it with validated data.
    Object.defineProperty(req, 'query', {
      value: result.data,
      writable: true,
      enumerable: true,
      configurable: true
    });
    next();
  };
}
