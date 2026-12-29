# UserHub — Full-Stack CRUD Application

UserHub is a complete Create, Read, Update, and Delete application built with:

- HTML5 and CSS3 for the interface
- Vanilla JavaScript for browser interactions
- Node.js for the JavaScript runtime
- Express for HTTP routing and middleware
- CORS for controlled cross-origin access
- MySQL2 for MySQL database access
- MySQL for persistent storage
- Node.js `crypto.scrypt` for salted password hashing

The application uses `index.html` as its startup page and keeps navigation inside the single browser page. All CRUD operations communicate with JSON APIs in `server.js`.

## Project structure

```text
index.html        Startup page and CRUD interface
style.css         Responsive styling
script.js         Frontend capture, validation, UI, fetch, loops, and conditions
server.js         Express server, validation, CRUD routes, and MySQL connection
package.json      Project metadata, dependencies, and npm commands
package-lock.json Locked dependency versions
README.md         Complete implementation guide
INTERVIEW.md      Full-stack CRUD interview questions and answers
DATABASE.md       Database schema, SQL queries, constraints, and troubleshooting
```

## How the application runs

1. Node.js runs `server.js`.
2. `server.js` creates or upgrades the `crudtasks` database and `users` table.
3. Express listens on HTTP port `3000` by default.
4. The browser opens `http://localhost:3000`.
5. `http://localhost:3000` uses the HTTP protocol and the local loopback address `localhost`.
6. Express serves `index.html`, `style.css`, and `script.js` as static files.
7. The browser calls REST-style APIs such as `/api/users`.
8. `mysql2/promise` sends parameterized SQL queries to MySQL.
9. MySQL on port `3306` stores the records.

This project uses local development HTTP (`http://localhost:3000`). It does not use HTTPS unless the server is placed behind an HTTPS reverse proxy or an HTTPS server is configured. Do not expose MySQL credentials in browser JavaScript or GitHub.

## Package.json and npm

`package.json` is the project manifest. It contains the application name, version, main file, npm scripts, and dependencies.

```json
{
  "main": "server.js",
  "scripts": {
    "start": "node server.js",
    "dev": "node server.js"
  },
  "dependencies": {
    "cors": "^2.8.6",
    "express": "^5.3.0",
    "mysql2": "^3.27.0"
  }
}
```

- `main` identifies the main entry file.
- `scripts.start` lets npm start the server with `npm start`.
- `scripts.dev` provides a convenient development command.
- `express` creates the HTTP application and routes.
- `cors` enables and controls cross-origin browser/API access.
- `mysql2/promise` provides Promise-based MySQL operations.
- `package-lock.json` locks resolved dependency versions.
- `npm install` installs dependencies listed in `package.json`.

## Installation and startup

### Prerequisites

1. Install Node.js 18 or newer.
2. Install and start MySQL Server.
3. Confirm MySQL credentials and port `3306`.

### Install dependencies

```powershell
cd c:\Users\SANIKA\CRUD-tasks-using-html-js-Nodejs-mySQL-without-AI
npm install
```

### Configure MySQL credentials

The default values in `server.js` are:

```text
Host: localhost
Port: 3306
User: root
Password: empty
Database: crudtasks
```

Use environment variables on Windows when credentials are different:

```powershell
$env:DB_HOST="localhost"
$env:DB_PORT="3306"
$env:DB_USER="root"
$env:DB_PASSWORD="your_password"
$env:DB_NAME="crudtasks"
$env:PORT="3000"
```

### Start the Node server

```powershell
npm start
```

Or:

```powershell
node server.js
```

A successful start prints:

```text
Server running at http://localhost:3000
Using MySQL database: crudtasks
```

Open:

```text
http://localhost:3000
```

Do not open `index.html` using `file://` for normal use. The server must serve it so relative API URLs and HTTP protocol behavior work correctly.

## Complete data flow

Every create request follows this path:

```text
HTML input
  -> DOM capture in script.js
  -> frontend validation
  -> fetch POST request
  -> Express route in server.js
  -> backend validation
  -> password hashing
  -> parameterized mysql2 query
  -> MySQL users table
  -> JSON success/error response
  -> frontend toast and user table update
```

Every retrieve, update, and delete request follows a similar request/response cycle.

## Frontend data capture

The registration form has these fields:

- `firstName`
- `lastName`
- `emailId`
- `password`

JavaScript reads and trims values from the DOM:

```javascript
const values = {
  firstName: $(fieldId("firstName")).value.trim(),
  lastName: $(fieldId("lastName")).value.trim(),
  emailId: $(fieldId("emailId")).value.trim().toLowerCase(),
  password: $(fieldId("password")).value
};
```

`.trim()` removes leading and trailing spaces. `.toLowerCase()` standardizes email addresses before validation and storage.

`JSON.stringify(checked.values)` converts JavaScript object data to a JSON string:

```javascript
const result = await apiRequest("/api/users", {
  method: "POST",
  body: JSON.stringify(checked.values)
});
```

## Frontend validation

Validation is an important usability step, but it is not security. The browser can be modified, so backend validation is always required.

### Frontend rules

- First name: 2–50 characters; letters, spaces, apostrophes, and hyphens.
- Last name: 2–50 characters; letters, spaces, apostrophes, and hyphens.
- Email: valid format and maximum 120 characters.
- Create password: 8–72 characters with uppercase, lowercase, and a number.
- Update password: optional; if supplied, it follows the password rules.

The regular expressions check name and email formats:

```javascript
if (!/^[A-Za-z][A-Za-z' -]{1,49}$/.test(values.firstName)) {
  errors.firstName = "Use 2–50 letters with valid punctuation.";
}

if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.emailId)) {
  errors.emailId = "Enter a valid email address.";
}

if (!/[a-z]/.test(values.password) ||
    !/[A-Z]/.test(values.password) ||
    !/[0-9]/.test(values.password)) {
  errors.password = "Password needs uppercase, lowercase, and a number.";
}
```

### Conditions and loops in frontend validation

`if` statements check required conditions and add field errors. The `Object.keys(errors).length === 0` condition confirms that no errors exist.

A frontend array loop applies validation state to every field:

```javascript
["firstName", "lastName", "emailId", "password"].forEach((field) => {
  const input = prefix ? $(`edit${field}`) : $(field);
  const error = prefix ? $(`edit${field}Error`) : $(`${field}Error`);
  input.classList.toggle("invalid", Boolean(errors[field]));
  error.textContent = errors[field] || "";
});
```

The code also uses ternary conditions:

```javascript
const passwordRequired = prefix === "";
const message = type === "success" ? "✓" : "!";
```

## Frontend-to-backend API interaction

The application uses the browser `fetch()` API:

```javascript
async function apiRequest(url, options = {}) {
  const response = await fetch(API + url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "The request failed.");
  }

  return result;
}
```

`await` pauses the async function until the HTTP response is complete. HTTP status codes indicate outcomes:

| Status | Meaning |
|---|---|
| `200` | Read or update succeeded |
| `201` | Record created |
| `400` | Invalid ID or malformed request |
| `404` | User or route not found |
| `409` | Duplicate email |
| `422` | Validation failed |
| `500` | Unexpected server/database error |

A relative API URL is used when the app is served by Express:

```javascript
const API = window.location.protocol === "file:" ? "http://localhost:3000" : "";
```

This fallback is useful only for direct file testing. Production use should serve the frontend and APIs through one HTTP origin.

## Backend validation

`server.js` receives a JavaScript object through `express.json()` and validates each property again:

```javascript
function validateUser(data, requirePassword = true) {
  const firstName = typeof data.firstName === "string"
    ? data.firstName.trim() : "";

  const emailId = typeof data.emailId === "string"
    ? data.emailId.trim().toLowerCase() : "";

  const password = typeof data.password === "string"
    ? data.password : "";

  // Create name, email, and password validation errors.
  return { valid: Object.keys(errors).length === 0, errors, value: ... };
}
```

For create, an invalid payload returns `422`:

```javascript
if (!checked.valid) {
  return res.status(422).json({
    success: false,
    message: "Please correct the highlighted fields.",
    errors: checked.errors
  });
}
```

For update, password validation is conditional: if no password is submitted, the existing password remains unchanged.

## Password handling

The plaintext password is never stored directly. The server generates a random salt and uses Node.js `crypto.scrypt`:

```javascript
async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = await scryptAsync(password, salt, 64);
  return `scrypt:${salt}:${derivedKey.toString("hex")}`;
}
```

The generated string is saved in the `password` column. Password hashing is handled server-side, not in the browser.

## Express and CORS

`cors` allows browser cross-origin requests, while `express.json()` parses incoming JSON bodies:

```javascript
app.use(cors({
  origin: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));
```

`express.static(__dirname)` makes `index.html`, `style.css`, and `script.js` available to the browser.

## CRUD API routes

### Create

```javascript
app.post("/api/users", async (req, res, next) => {
  const checked = validateUser(req.body, true);

  if (!checked.valid) {
    return res.status(422).json({ success: false, errors: checked.errors });
  }

  const passwordHash = await hashPassword(checked.value.password);
  const [result] = await pool.query(
    "INSERT INTO users (firstName, lastName, emailId, password) VALUES (?, ?, ?, ?)",
    [checked.value.firstName, checked.value.lastName,
     checked.value.emailId, passwordHash]
  );

  res.status(201).json({ success: true, data: { id: result.insertId } });
});
```

### Retrieve all

```javascript
app.get("/api/users", async (req, res, next) => {
  const [rows] = await pool.query(
    "SELECT id, firstName, lastName, emailId FROM users ORDER BY id DESC"
  );
  res.json({ success: true, data: rows });
});
```

### Retrieve one

```javascript
app.get("/api/users/:id", async (req, res, next) => {
  const id = Number(req.params.id);
  const [rows] = await pool.query(
    "SELECT id, firstName, lastName, emailId FROM users WHERE id = ?",
    [id]
  );

  if (rows.length === 0) {
    return res.status(404).json({ success: false, message: "User not found." });
  }

  res.json({ success: true, data: rows[0] });
});
```

### Update

```javascript
app.put("/api/users/:id", async (req, res, next) => {
  const id = Number(req.params.id);
  const checked = validateUser(req.body, false);

  if (!checked.valid) {
    return res.status(422).json({ success: false, errors: checked.errors });
  }

  await pool.query(
    "UPDATE users SET firstName = ?, lastName = ?, emailId = ? WHERE id = ?",
    [checked.value.firstName, checked.value.lastName,
     checked.value.emailId, id]
  );

  res.json({ success: true, message: "User updated successfully." });
});
```

If a new password is submitted, the update route hashes it and includes the `password` column in the SQL update.

### Delete

```javascript
app.delete("/api/users/:id", async (req, res, next) => {
  const id = Number(req.params.id);
  const [result] = await pool.query("DELETE FROM users WHERE id = ?", [id]);

  if (result.affectedRows === 0) {
    return res.status(404).json({ success: false, message: "User not found." });
  }

  res.json({ success: true, message: "User deleted successfully." });
});
```

## Conditions and loops in the application

### Conditions

Common conditions include:

- `if (!checked.valid)` prevents invalid data from reaching MySQL.
- `if (rows.length === 0)` checks whether a requested user exists.
- `if (result.affectedRows === 0)` detects an unsuccessful delete.
- `if (password)` decides whether an update changes the password.
- `if (error.code === "ER_DUP_ENTRY")` handles duplicate emails.
- `else` branches switch between password and no-password updates.
- The ternary operator changes success/error UI text and icons.

### Loops

- `.forEach()` loops through form fields and API error fields.
- `.map()` converts each database user object into an HTML table row.
- `.join("")` combines table row strings into one HTML value.
- Server loops and database operations handle SQL rows internally in MySQL2.

```javascript
body.innerHTML = users.map((user) => `
  <tr>
    <td>${escapeHtml(user.firstName)}</td>
    <td>${escapeHtml(user.emailId)}</td>
  </tr>
`).join("");
```

## Security and safe data handling

- Frontend validation improves the user experience but is not trusted by the server.
- Backend validation prevents malformed API calls.
- Parameterized queries prevent SQL injection by separating SQL text from values.
- Email is unique in MySQL.
- Password values are hashed with scrypt.
- API retrieve responses do not return password data.
- `.trim()` and `.toLowerCase()` normalize text and email input.
- `escapeHtml()` converts rendered user text safely for the HTML table.

## Database setup

The server connects to MySQL and creates a database and table automatically:

```javascript
const admin = await mysql.createConnection(dbConfig);
await admin.query("CREATE DATABASE IF NOT EXISTS crudtasks");
```

The intended `users` table schema is:

```sql
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  firstName VARCHAR(50) NOT NULL,
  lastName VARCHAR(50) NOT NULL,
  emailId VARCHAR(120) NOT NULL,
  password VARCHAR(255) NOT NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY unique_email (emailId)
) ENGINE=InnoDB;
```

See `DATABASE.md` for complete database documentation.

## Running the application step by step

1. Start MySQL.
2. Open the project directory in the terminal.
3. Run `npm install`.
4. Start the server with `npm start`.
5. Open `http://localhost:3000`.
6. Register a user.
7. The interface opens the user management view.
8. Use Edit to open the update modal.
9. Use Delete to confirm and remove a record.

## Troubleshooting

### `ECONNREFUSED 3306`

- Verify MySQL Server is running.
- Verify host, port, username, and password.
- If needed, set `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, or `DB_NAME`.

### Port 3000 is already in use

```powershell
$env:PORT="3001"
npm start
```

Then open `http://localhost:3001`.

### 409 Conflict

The email already exists. Choose another email or update the existing record.

### 422 Unprocessable Content

Check the field error messages. The frontend or backend validation rejected one or more values.

### 500 Internal Server Error

- Restart `node server.js` after server edits.
- Verify MySQL is running.
- Read the Node terminal output for `error.code` and `error.message`.
- Confirm the `users` table contains the fields and constraints used by the application.

### Favicon 404

A missing `favicon.ico` does not affect CRUD operations. The server includes a `/favicon.ico` response, and a browser can also be prevented from requesting it by adding a favicon link in HTML.

## API response format

Success:

```json
{
  "success": true,
  "message": "User registered successfully.",
  "data": {}
}
```

Validation error:

```json
{
  "success": false,
  "message": "Please correct the highlighted fields.",
  "errors": {
    "emailId": "Enter a valid email address."
  }
}
```

## Recommended testing sequence

1. Open `/api/health` to confirm server and database connectivity.
2. Call `GET /api/users` to retrieve records.
3. Submit valid data through `POST /api/users`.
4. Submit the same email again and confirm HTTP `409`.
5. Submit invalid data and confirm HTTP `422`.
6. Update a record through `PUT /api/users/:id`.
7. Delete a record through `DELETE /api/users/:id`.
8. Confirm the deleted record no longer appears in `GET /api/users`.