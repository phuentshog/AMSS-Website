(() => {
  const key = "amss-theme";
  const publicLegacyKey = "amss-public-theme";
  const dashboardLegacyKey = "amss-dashboard-theme";
  const validTheme = (value) => value === "dark" || value === "light";

  function refreshControls() {
    const dark = document.documentElement.dataset.theme === "dark";
    const next = dark ? "light" : "dark";
    document.querySelectorAll(".theme-toggle, .dashboard-theme-toggle").forEach((button) => {
      button.setAttribute("aria-label", `Switch to ${next} mode`);
      button.title = `Switch to ${next} mode`;
    });
  }

  function apply(theme) {
    const selected = validTheme(theme) ? theme : "light";
    document.documentElement.dataset.theme = selected;
    refreshControls();
    return selected;
  }

  function set(theme) {
    const selected = apply(theme);
    try { localStorage.setItem(key, selected); } catch {}
    return selected;
  }

  function legacyPreference() {
    const isPasswordMode = document.documentElement.dataset.passwordMode === "true";
    let isDashboard = false;
    try { isDashboard = decodeURIComponent(location.pathname).includes("AMSS Staff Dashboard"); } catch {}
    const preferredKey = isPasswordMode || isDashboard ? dashboardLegacyKey : publicLegacyKey;
    try {
      const preferred = localStorage.getItem(preferredKey);
      if (validTheme(preferred)) return preferred;
      const other = localStorage.getItem(preferredKey === publicLegacyKey ? dashboardLegacyKey : publicLegacyKey);
      if (validTheme(other)) return other;
    } catch {}
    return "light";
  }

  let theme = "light";
  try {
    const saved = localStorage.getItem(key);
    theme = validTheme(saved) ? saved : legacyPreference();
    if (!validTheme(saved)) localStorage.setItem(key, theme);
  } catch {
    theme = legacyPreference();
  }
  apply(theme);

  window.AMSSTheme = {
    key,
    get: () => document.documentElement.dataset.theme === "dark" ? "dark" : "light",
    set,
    toggle: () => set(document.documentElement.dataset.theme === "dark" ? "light" : "dark"),
    refreshControls,
  };

  window.addEventListener("storage", (event) => {
    if (event.key !== key) return;
    apply(event.newValue);
  });

  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest(".theme-toggle, .dashboard-theme-toggle")) window.AMSSTheme.toggle();
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", refreshControls, { once: true });
  else refreshControls();
})();
