const SUPPORTED_DASHBOARD_YEARS = new Set(["2026", "2027"]);

export function getDashboardYear() {
  const requestedYear = document.body?.dataset.dashboardYear;
  return SUPPORTED_DASHBOARD_YEARS.has(requestedYear) ? requestedYear : "2026";
}
