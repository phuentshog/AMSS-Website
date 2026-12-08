(() => {
  const bindPasswordVisibility = () => {
    const button = document.querySelector(".staff-password-visibility");
    const input = document.querySelector("#staff-login-password");
    if (!button || !input) return;

    button.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-label", "Show password");
    button.title = "Show password";
    button.addEventListener("click", () => {
      const showPassword = button.getAttribute("aria-pressed") !== "true";
      const label = showPassword ? "Hide password" : "Show password";
      input.setAttribute("type", showPassword ? "text" : "password");
      button.setAttribute("aria-label", label);
      button.title = label;
      button.setAttribute("aria-pressed", String(showPassword));
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindPasswordVisibility, { once: true });
  } else {
    bindPasswordVisibility();
  }
})();
