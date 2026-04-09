// =============================================================================
// Route Test Utils
// server/tests/unit/routes/routeTestUtils.js
// =============================================================================

export function getRouteHandler(router, method, path) {
  const layer = router.stack.find(
    (item) => item.route && item.route.path === path && item.route.methods[method]
  );

  if (!layer) {
    throw new Error(`Route handler not found: ${method.toUpperCase()} ${path}`);
  }

  // Return only the final async handler; middleware are tested elsewhere.
  return layer.route.stack[layer.route.stack.length - 1].handle;
}

export function thenableResult(result) {
  return {
    then: (onFulfilled) => Promise.resolve(result).then(onFulfilled),
  };
}
