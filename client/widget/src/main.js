/*
 * poset Widget Loader
 * Lightweight bootstrapper that loads the runtime widget script.
 */
(function initposetWidgetLoader() {
  if (window.__poset_WIDGET_LOADER_ACTIVE__) {
    return;
  }
  window.__poset_WIDGET_LOADER_ACTIVE__ = true;

  const currentScript = document.currentScript;
  if (!currentScript) {
    console.error('[poset Widget] Failed to detect current script element.');
    return;
  }

  const botKey = currentScript.dataset.botKey;
  if (!botKey) {
    console.error('[poset Widget] Missing required data-bot-key attribute.');
    return;
  }

  const scriptUrl = new URL(currentScript.src, window.location.href);
  const apiBase = currentScript.dataset.apiBase || scriptUrl.origin;

  if (document.querySelector('script[data-poset-runtime="true"]')) {
    return;
  }

  const runtimeScript = document.createElement('script');
  runtimeScript.async = true;
  runtimeScript.src = `${apiBase}/widget.js`;
  runtimeScript.dataset.posetRuntime = 'true';
  runtimeScript.dataset.botKey = botKey;

  if (currentScript.dataset.color) {
    runtimeScript.dataset.color = currentScript.dataset.color;
  }

  if (currentScript.dataset.position) {
    runtimeScript.dataset.position = currentScript.dataset.position;
  }

  runtimeScript.onerror = () => {
    console.error('[poset Widget] Failed to load runtime script.');
  };

  document.head.appendChild(runtimeScript);
})();