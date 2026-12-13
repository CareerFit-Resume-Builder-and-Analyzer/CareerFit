// ========================================
// CAREERFIT - HOMEPAGE AUTHENTICATION
// ========================================

document.addEventListener("DOMContentLoaded", function() {

    // Get logged-in user
    let loggedInUser = JSON.parse(
        localStorage.getItem("loggedInUser")
    );

    // Get header right section
    let headerRight = document.getElementById("headerRight");

    // If user is logged in
    if (loggedInUser && headerRight) {

        // Replace Login and Sign Up with Welcome and Logout
        headerRight.innerHTML = `
            <span id="welcomeMessage">
                Welcome, ${loggedInUser.fullname}!
            </span>

            <button id="logoutButton">Logout</button>
        `;

        // Logout functionality
        document.getElementById("logoutButton").addEventListener("click", function() {

            localStorage.removeItem("loggedInUser");

            alert("You have logged out successfully!");

            window.location.href = "index.html";

        });

    }
