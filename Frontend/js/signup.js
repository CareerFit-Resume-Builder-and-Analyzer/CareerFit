// ========================================
// CAREERFIT - SIGN UP JAVASCRIPT
// ========================================

document.getElementById("signupForm").addEventListener("submit", function(event) {

    event.preventDefault();

    // Get entered values
    let fullname = document.getElementById("fullname").value.trim();
    let username = document.getElementById("username").value.trim();
    let password = document.getElementById("password").value;
    let confirmPassword = document.getElementById("confirmPassword").value;

    // Check password length
    if (password.length < 8) {
        alert("Password must contain at least 8 characters.");
        return;
    }

    // Check password confirmation
    if (password !== confirmPassword) {
        alert("Passwords do not match!");
        return;
    }

    // Get existing users
    let users = JSON.parse(localStorage.getItem("users")) || [];

    // Check duplicate username
    let existingUser = users.find(user =>
        user.username.toLowerCase() === username.toLowerCase()
    );

    if (existingUser) {
        alert("Username already exists. Please choose another.");
        return;
    }

    // Create new user
    let newUser = {
        fullname: fullname,
        username: username,
        password: password
    };

    // Save user details
    users.push(newUser);
    localStorage.setItem("users", JSON.stringify(users));

    // Automatically log in the new user
    localStorage.setItem("loggedInUser", JSON.stringify(newUser));

    alert("Registration successful! Welcome to CareerFit, " + fullname + "!");

    // Go to homepage
    window.location.href = "index.html";

});