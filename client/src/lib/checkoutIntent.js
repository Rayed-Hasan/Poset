const VALID_PLANS = new Set(["starter", "growth", "scale"]);
const VALID_BILLING = new Set(["monthly", "annual"]);

export function normalizePlan(plan, fallback = "starter") {
  const value = String(plan || "").toLowerCase();
  return VALID_PLANS.has(value) ? value : fallback;
}

export function normalizeBillingCycle(billing, fallback = "monthly") {
  const value = String(billing || "").toLowerCase();
  return VALID_BILLING.has(value) ? value : fallback;
}

export function parseCheckoutIntent(searchParams) {
  const plan = normalizePlan(searchParams.get("plan"));
  const billing = normalizeBillingCycle(searchParams.get("billing"));
  const autostart = searchParams.get("autostart") === "1";
  const quickSetup = searchParams.get("quick_setup") === "1";

  return { plan, billing, autostart, quickSetup };
}

export function buildCheckoutIntentSearch({ plan, billing, autostart = false, quickSetup = false } = {}) {
  const params = new URLSearchParams();
  params.set("plan", normalizePlan(plan));
  params.set("billing", normalizeBillingCycle(billing));

  if (autostart) {
    params.set("autostart", "1");
  }

  if (quickSetup) {
    params.set("quick_setup", "1");
  }

  return `?${params.toString()}`;
}
