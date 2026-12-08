(() => {
  const root = document.querySelector("#dashboard-year-switcher");
  const trigger = root?.querySelector("#dashboard-year-trigger");
  const menu = root?.querySelector("#dashboard-year-menu");
  if (!root || !trigger || !menu) return;

  const year = document.body.dataset.dashboardYear === "2027" ? "2027" : "2026";
  const currentLabel = root.querySelector(".dashboard-year-current");
  if (currentLabel) currentLabel.textContent = year;
  trigger.setAttribute("aria-label", `Select dashboard year; ${year} is active`);

  const options = [...menu.querySelectorAll("[data-dashboard-year-option]")];
  for (const option of options) {
    const isCurrent = option.dataset.dashboardYearOption === year;
    option.classList.toggle("is-current", isCurrent);
    if (isCurrent) option.setAttribute("aria-current", "page");
    else option.removeAttribute("aria-current");
  }

  const setOpen = (open) => {
    menu.hidden = !open;
    trigger.setAttribute("aria-expanded", String(open));
  };
  trigger.addEventListener("click", () => setOpen(menu.hidden));
  root.addEventListener("click", (event) => {
    if (event.target.closest("a[data-dashboard-year-option]")) setOpen(false);
  });
  document.addEventListener("click", (event) => {
    if (!root.contains(event.target)) setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !menu.hidden) {
      setOpen(false);
      trigger.focus();
    }
  });
})();
