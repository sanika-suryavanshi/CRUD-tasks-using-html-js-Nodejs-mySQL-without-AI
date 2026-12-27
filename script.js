async function validateForm(event) {
  event.preventDefault();

  const userData = {
    firstName: document.getElementById("firstName").value.trim(),
    lastName: document.getElementById("lastName").value.trim(),
    emailId: document.getElementById("emailId").value.trim(),
    password: document.getElementById("password").value
  };

  try {
    const response = await fetch("http://localhost:3000/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(userData)
    });
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Registration failed");
    }

    alert(result.message || "Registration successful");
    document.getElementById("regId").reset();
  } catch (error) {
    console.error("Registration error:", error);
    alert(error.message || "Could not connect to the server");
  }
}
    