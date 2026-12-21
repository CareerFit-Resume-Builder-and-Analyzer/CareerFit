// UI-stage behaviour for the Extracted Details page.
// The sample information is placeholder content until PDF extraction is connected.

document.addEventListener("DOMContentLoaded", () => {
  const logoutLink = document.getElementById("logoutLink");

  if (logoutLink) {
    logoutLink.addEventListener("click", (event) => {
      event.preventDefault();

      const confirmed = window.confirm("Are you sure you want to log out?");

      if (confirmed) {
        window.location.href = "login.html";
      }
    });
  }
});