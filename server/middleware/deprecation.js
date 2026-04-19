/**
 * deprecationMiddleware — Adds deprecation headers to legacy API routes.
 * 
 * Headers:
 * - Deprecation: true
 * - Link: <https://docs.velora.app/api/v1>; rel="successor-version"
 * - Sunset: 2026-12-31T23:59:59Z
 */
export function deprecationMiddleware(req, res, next) {
    res.setHeader('Deprecation', 'true');
    res.setHeader('Link', `<${req.protocol}://${req.get('host')}/api/v1${req.path}>; rel="successor-version"`);
    res.setHeader('Sunset', '2026-12-31T23:59:59Z');
    next();
}
