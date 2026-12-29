const API = window.location.protocol === "file:" ? "http://localhost:3000" : "";
let deleteUserId = null;

const $ = (id) => document.getElementById(id);

function validateFields(prefix = "") {
  const fieldId = (field) => {
    if (!prefix) return field;
    const capitalized = field.charAt(0).toUpperCase() + field.slice(1);
    return `edit${capitalized}`;
  };

  const values = {
    firstName: $(fieldId("firstName")).value.trim(),
    lastName: $(fieldId("lastName")).value.trim(),
    emailId: $(fieldId("emailId")).value.trim().toLowerCase(),
    password: $(fieldId("password")).value
  };
  const errors = {};

  if (!/^[A-Za-z][A-Za-z' -]{1,49}$/.test(values.firstName)) {
    errors.firstName = "Use 2–50 letters with valid punctuation.";
  }
  if (!/^[A-Za-z][A-Za-z' -]{1,49}$/.test(values.lastName)) {
    errors.lastName = "Use 2–50 letters with valid punctuation.";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.emailId) || values.emailId.length > 120) {
    errors.emailId = "Enter a valid email address.";
  }

  const passwordRequired = prefix === "";
  if (passwordRequired || values.password) {
    if (values.password.length < 8 || values.password.length > 72 ||
      !/[a-z]/.test(values.password) || !/[A-Z]/.test(values.password) || !/[0-9]/.test(values.password)) {
      errors.password = "Use 8–72 characters with uppercase, lowercase, and a number.";
    }
  }

  ["firstName", "lastName", "emailId", "password"].forEach((field) => {
    const capitalized = field.charAt(0).toUpperCase() + field.slice(1);
    const input = prefix ? $(`edit${capitalized}`) : $(field);
    const error = prefix ? $(`edit${capitalized}Error`) : $(`${field}Error`);
    if (!input || !error) return;
    input.classList.toggle("invalid", Boolean(errors[field]));
    error.textContent = errors[field] || "";
  });

  return { valid: Object.keys(errors).length === 0, values, errors };
}

function showToast(message, type = "success") {
  $("toastMessage").textContent = message;
  $("toastIcon").textContent = type === "success" ? "✓" : "!";
  $("toast").className = `toast ${type} show`;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => $("toast").classList.remove("show"), 3500);
}

async function apiRequest(url, options = {}) {
  const response = await fetch(API + url, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new Error("The server returned an invalid response. Make sure the Node.js server is running.");
  }

  const result = await response.json();
  if (!response.ok) {
    if (result.errors) {
      Object.entries(result.errors).forEach(([field, message]) => {
        const error = $(`${field}Error`) || $(`edit${field.charAt(0).toUpperCase() + field.slice(1)}Error`);
        if (error) error.textContent = message;
      });
    }
    const error = new Error(result.message || "The request could not be completed.");
    error.status = response.status;
    throw error;
  }
  return result;
}

function switchView(viewName) {
  document.querySelectorAll(".nav-item").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === viewName);
  });
  document.querySelectorAll(".view").forEach((view) => view.classList.remove("active"));
  $(viewName === "register" ? "registerView" : "usersView").classList.add("active");
  $("breadcrumbLabel").textContent = viewName === "register" ? "Register" : "Users";
  $("pageTitle").textContent = viewName === "register" ? "Register new user" : "Manage users";
  document.querySelector(".sidebar").classList.remove("open");

  if (viewName === "users") loadUsers();
}

async function checkServer() {
  try {
    await apiRequest("/api/health");
    $("statusDot").className = "status-dot online";
    $("serverStatusText").textContent = "Server connected";
  } catch (error) {
    $("statusDot").className = "status-dot offline";
    $("serverStatusText").textContent = "Server unavailable";
  }
}

async function loadUsers() {
  const body = $("usersBody");
  body.innerHTML = '<tr><td colspan="4" class="empty-cell"><span class="loader"></span> Loading users...</td></tr>';

  try {
    const result = await apiRequest("/api/users");
    const users = result.data;
    $("quickUserCount").textContent = users.length;

    if (users.length === 0) {
      body.innerHTML = '<tr><td colspan="4" class="empty-cell">No registered users yet.</td></tr>';
      return;
    }

    body.innerHTML = users.map((user) => `
      <tr>
        <td><span class="id-chip">#${String(user.id).padStart(3, "0")}</span></td>
        <td>
          <div class="user-cell">
            <span class="avatar">${escapeHtml(user.firstName.charAt(0))}${escapeHtml(user.lastName.charAt(0))}</span>
            <strong>${escapeHtml(user.firstName)} ${escapeHtml(user.lastName)}</strong>
          </div>
        </td>
        <td>${escapeHtml(user.emailId)}</td>
        <td>
          <div class="row-actions">
            <button class="action-button edit" type="button" data-action="edit" data-id="${user.id}">Edit</button>
            <button class="action-button delete" type="button" data-action="delete" data-id="${user.id}">Delete</button>
          </div>
        </td>
      </tr>
    `).join("");
  } catch (error) {
    body.innerHTML = `<tr><td colspan="4" class="empty-cell error-text">${escapeHtml(error.message)}</td></tr>`;
    showToast(error.message, "error");
  }
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}

$("registerForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const checked = validateFields();
  if (!checked.valid) return;

  const button = $("registerButton");
  button.disabled = true;
  button.querySelector("span").textContent = "Creating account...";

  try {
    const result = await apiRequest("/api/users", {
      method: "POST",
      body: JSON.stringify(checked.values)
    });
    $("registerForm").reset();
    showToast(result.message);
    await loadUsers();
    switchView("users");
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    button.disabled = false;
    button.querySelector("span").textContent = "Create account";
  }
});

async function openEditModal(id) {
  try {
    const result = await apiRequest(`/api/users/${id}`);
    const user = result.data;
    $("editUserId").value = user.id;
    $("editFirstName").value = user.firstName;
    $("editLastName").value = user.lastName;
    $("editEmailId").value = user.emailId;
    $("editPassword").value = "";
    $("editModal").classList.add("open");
    $("editModal").setAttribute("aria-hidden", "false");
  } catch (error) {
    showToast(error.message, "error");
  }
}

function closeModal(id) {
  $(id).classList.remove("open");
  $(id).setAttribute("aria-hidden", "true");
}

$("editForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const checked = validateFields("edit");
  if (!checked.valid) return;

  const id = $("editUserId").value;
  const button = $("updateButton");
  button.disabled = true;

  try {
    const result = await apiRequest(`/api/users/${id}`, {
      method: "PUT",
      body: JSON.stringify(checked.values)
    });
    closeModal("editModal");
    showToast(result.message);
    await loadUsers();
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    button.disabled = false;
  }
});

function openDeleteModal(id) {
  deleteUserId = id;
  $("deleteModal").classList.add("open");
  $("deleteModal").setAttribute("aria-hidden", "false");
}

$("confirmDelete").addEventListener("click", async () => {
  if (!deleteUserId) return;
  const button = $("confirmDelete");
  button.disabled = true;

  try {
    const result = await apiRequest(`/api/users/${deleteUserId}`, { method: "DELETE" });
    closeModal("deleteModal");
    showToast(result.message);
    await loadUsers();
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    button.disabled = false;
    deleteUserId = null;
  }
});

$("usersBody").addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  if (button.dataset.action === "edit") openEditModal(button.dataset.id);
  if (button.dataset.action === "delete") openDeleteModal(button.dataset.id);
});

document.querySelectorAll(".nav-item").forEach((button) => {
  button.addEventListener("click", () => switchView(button.dataset.view));
});

$("refreshUsers").addEventListener("click", loadUsers);
$("closeEditModal").addEventListener("click", () => closeModal("editModal"));
$("cancelEdit").addEventListener("click", () => closeModal("editModal"));
$("cancelDelete").addEventListener("click", () => closeModal("deleteModal"));
$("mobileMenu").addEventListener("click", () => document.querySelector(".sidebar").classList.toggle("open"));

document.querySelectorAll(".password-toggle").forEach((button) => {
  button.addEventListener("click", () => {
    const input = $(button.dataset.target);
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    button.textContent = show ? "Hide" : "Show";
  });
});

document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) closeModal(backdrop.id);
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeModal("editModal");
    closeModal("deleteModal");
  }
});

checkServer();
loadUsers();
