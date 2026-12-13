// ========================================
// CAREERFIT - LOGIN JAVASCRIPT
// ========================================

document.getElementById("loginForm").addEventListener("submit", function(event) {

    event.preventDefault();

    // Get entered values
    let username = document.getElementById("username").value.trim();
    let password = document.getElementById("password").value;

    // Get registered users
    let users = JSON.parse(localStorage.getItem("users")) || [];

    // Check login details
    let loggedInUser = users.find(user =>
        user.username.toLowerCase() === username.toLowerCase() &&
        user.password === password
    );

    if (loggedInUser) {

        // Keep user logged in
        localStorage.setItem("loggedInUser", JSON.stringify(loggedInUser));

        alert("Login successful!");

        // Go to homepage
        window.location.href = "index.html";

    }
    else {
        alert("Invalid username or password. Please try again.");
    }

});