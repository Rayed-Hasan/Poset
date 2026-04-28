import { logger } from "./logger.js";

const ALERT_TIMEOUT_MS = 5000;

export async function sendOperationalAlert({
  title,
  severity = "warning",
  source = "operations",
  details = {},
} = {}) {
  const alertPayload = {
    title: title || "Operational alert",
    severity,
    source,
    details,
    timestamp: new Date().toISOString(),
  };

  if (severity === "critical") {
    logger.error(alertPayload, "[alert] Critical operational alert");
  } else {
    logger.warn(alertPayload, "[alert] Operational alert");
  }

  const webhookUrl = process.env.OPS_ALERT_WEBHOOK_URL;
  if (!webhookUrl) {
    return { delivered: false, reason: "webhook_not_configured" };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ALERT_TIMEOUT_MS);

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(alertPayload),
      signal: controller.signal,
    });

    if (!response.ok) {
      logger.error(
        {
          status: response.status,
          title: alertPayload.title,
        },
        "[alert] Failed to deliver operational alert webhook"
      );
      return { delivered: false, reason: `http_${response.status}` };
    }

    return { delivered: true };
  } catch (error) {
    logger.error(
      {
        error: error.message,
        title: alertPayload.title,
      },
      "[alert] Webhook delivery error"
    );
    return { delivered: false, reason: "network_error" };
  } finally {
    clearTimeout(timeout);
  }
}
