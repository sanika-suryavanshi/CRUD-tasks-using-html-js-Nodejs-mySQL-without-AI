# Full-Stack CRUD Interview Questions and Answers

## 1. What does CRUD mean?

- **C — Create:** insert a new user.
- **R — Read:** retrieve all users or one user.
- **U — Update:** modify an existing user.
- **D — Delete:** remove a user.

In this project, CRUD maps to MySQL operations:

- Create → `INSERT`
- Read → `SELECT`
- Update → `UPDATE`
- Delete → `DELETE`

## 2. What technologies does this project use?

HTML and CSS create the interface, JavaScript captures and validates browser data, Node.js provides the server runtime, Express provides HTTP routing and middleware, CORS handles cross-origin browser permissions, MySQL2 communicates with MySQL, and MySQL stores records permanently.

## 3. What is Node.js?

Node.js is a JavaScript runtime that runs JavaScript outside the browser. It is used here to run `server.js`, expose APIs, perform server validation, hash passwords, and communicate with MySQL.

## 4. What is Express.js?

Express is a Node.js web framework. It simplifies routing, JSON parsing, static file delivery, middleware, and HTTP response handling.

Example:

```javascript
const app = express();
app.get("/api/users", async (req, res) => {
  // Retrieve users
});
```

## 5. What is the purpose of `server.js`?

`server.js` initializes Express, configures CORS and middleware, connects to MySQL, creates/upgrades the database schema, validates backend requests, and exposes CRUD routes.

## 6. What is `package.json`?

`package.json` is the npm project manifest. It defines project metadata, scripts, and dependencies. In this project, `npm start` runs `node server.js`.

## 7. What happens when npm start runs?

Npm reads the `start` script from `package.json`, executes `node server.js`, and Node starts the Express listener on port `3000` unless the `PORT` environment variable changes it.

## 8. Which protocol and port does the application use locally?

The local application uses HTTP:

```text
http://localhost:3000
```

- `http` is the protocol.
- `localhost` refers to the local machine.
- `3000` is the Express application port.
- MySQL normally uses port `3306`.

The browser-facing application is HTTP, not HTTPS, in local development.

## 9. What is CORS?

CORS, or Cross-Origin Resource Sharing, controls whether a browser can permit an HTTP request from one origin to another. It is configured with the `cors` npm package:

```javascript
app.use(cors({ origin: true }));
```

For this project, the recommended setup is same-origin: open `http://localhost:3000`, because Express serves the HTML and APIs on the same origin.

## 10. What is a REST API?

A REST API exposes resources through HTTP methods and URLs. This project exposes users at `/api/users`.

| Operation | HTTP method | URL |
|---|---|---|
| Create | POST | `/api/users` |
| Retrieve all | GET | `/api/users` |
| Retrieve one | GET | `/api/users/:id` |
| Update | PUT | `/api/users/:id` |
| Delete | DELETE | `/api/users/:id` |

## 11. How does Create work?

1. The browser validates form values.
2. JavaScript sends `POST /api/users` with JSON.
3. Express parses the JSON with `express.json()`.
4. The backend validates the object again.
5. The password is converted to a scrypt hash.
6. A parameterized `INSERT` query stores the record.
7. The server returns HTTP `201` and the new ID.

Example:

```javascript
const [result] = await pool.query(
  "INSERT INTO users (firstName, lastName, emailId, password) VALUES (?, ?, ?, ?)",
  [firstName, lastName, emailId, passwordHash]
);
```

## 12. How does Read work?

All records use:

```sql
SELECT id, firstName, lastName, emailId
FROM users
ORDER BY id DESC;
```

One record uses:

```sql
SELECT id, firstName, lastName, emailId
FROM users
WHERE id = ?;
```

A successful single-user request returns HTTP `200`; no record returns `404`.

## 13. How does Update work?

The browser sends `PUT /api/users/:id` with updated values. The server validates the ID and fields, optionally hashes a new password, and executes:

```sql
UPDATE users
SET firstName = ?, lastName = ?, emailId = ?
WHERE id = ?;
```

If a password is submitted, the SQL update includes `password = ?`.

## 14. How does Delete work?

The browser confirms deletion and sends:

```sql
DELETE FROM users WHERE id = ?;
```

The server checks `result.affectedRows`. When it is zero, the user was not found and the server returns `404`.

## 15. What is the difference between GET and POST?

GET is for retrieving data. It can include identifiers in the URL. POST is for creating a resource and carries new data in the request body. This application uses JSON in the POST body.

## 16. What is the difference between PUT and PATCH?

PUT sends a full intended replacement/update representation. PATCH represents only partial changes. This project uses PUT for its edit operation and considers password optional inside the request.

## 17. What is `req.body`?

`req.body` is the request body parsed by middleware. `express.json()` converts a JSON body into a JavaScript object available as `req.body`.

## 18. What is `req.params`?

`req.params` contains URL path parameters. For `/api/users/:id`, `req.params.id` is the ID from the URL.

```javascript
const id = Number(req.params.id);
```

## 19. What is middleware?

Middleware is a function in Express's request/response pipeline. This project uses middleware for CORS, JSON parsing, static files, route matching, 404 responses, and centralized errors.

## 20. What is `express.json()`?

It reads JSON request bodies and converts JSON text into a JavaScript object.

## 21. What is `express.static()`?

It serves files such as `index.html`, CSS, JavaScript, and images without a separate route for each file.

## 22. What is `mysql2/promise`?

`mysql2/promise` provides Promise-based MySQL operations. It enables `await pool.query(...)` and simplifies async server code.

## 23. What is a connection pool?

A pool manages reusable database connections. It avoids creating a new connection for every request and improves efficiency.

```javascript
pool = mysql.createPool({
  ...dbConfig,
  waitForConnections: true,
  connectionLimit: 10
});
```

## 24. How are SQL values parameterized?

Placeholder `?` values keep SQL structure separate from user values:

```javascript
pool.query("SELECT * FROM users WHERE id = ?", [id]);
```

MySQL2 escapes and binds values. This is safer than concatenating user input into SQL strings and helps prevent SQL injection.

## 25. What is SQL injection?

SQL injection is an attack where user input changes SQL query structure. Parameterized SQL prevents it by binding input as data instead of executable SQL text.

## 26. Why is frontend validation needed?

Frontend validation provides immediate feedback, prevents obvious invalid submissions, and improves usability. It can be bypassed, so it is not a security boundary.

## 27. Why is backend validation needed?

Backend validation protects the API and database from direct HTTP requests, modified browsers, bots, and malicious clients.

## 28. How does this project validate names?

Names use regular expressions that accept 2–50 letters plus spaces, apostrophes, and hyphens:

```javascript
^[A-Za-z][A-Za-z' -]{1,49}$
```

## 29. How does the project validate email addresses?

It trims and lowercases email text, then applies a basic format expression and a 120-character maximum:

```javascript
^[^\s@]+@[^\s@]+\.[^\s@]{2,}$
```

For advanced production email validation, use a dedicated validator or verification email process.

## 30. What password rules are used?

Passwords must contain:

- 8–72 characters
- A lowercase letter
- An uppercase letter
- A number

## 31. How are passwords stored?

The plaintext password is not stored. `crypto.randomBytes()` creates a random salt, `crypto.scrypt()` derives the hash, and the server saves:

```text
scrypt:<salt>:<derived-key>
```

## 32. What is the difference between hashing and encryption?

Hashing is one-way transformation used for password verification. Encryption is reversible when a key is available. Password systems generally use password hashing rather than reversible encryption.

## 33. Why does the API never return the password field?

Password hashes are sensitive credentials. The retrieval queries select only ID, names, and email. The API response is a public user representation, not the entire database row.

## 34. What does `Object.keys(errors).length === 0` mean?

It returns `true` when the errors object contains no properties, meaning validation found no errors.

## 35. How does the frontend use conditions?

Examples include:

- `if (!checked.valid)` stops an invalid submission.
- `if (users.length === 0)` displays an empty state.
- `if (!response.ok)` handles failed HTTP responses.
- `if (password)` determines whether the password should be updated.
- `if (error.code === "ER_DUP_ENTRY")` detects duplicate email.

## 36. How does the frontend use loops?

- `forEach()` loops over form fields and error fields.
- `map()` creates a table row for every database record.
- `join("")` combines table row HTML strings.
- `Object.entries()` loops over backend validation errors.

## 37. What is an async function?

An async function can pause at `await` and continue after an asynchronous operation finishes. This project uses async functions for browser fetch calls and MySQL queries.

## 38. What is `await`?

`await` waits for a Promise to resolve. It is used for fetch responses and MySQL queries.

```javascript
const [rows] = await pool.query("SELECT * FROM users");
```

## 39. What is `fetch()`?

`fetch()` is the browser HTTP API. It sends network requests and returns a Promise that resolves to a `Response`.

## 40. How is JSON sent to the backend?

JavaScript turns an object into JSON text with `JSON.stringify()`:

```javascript
body: JSON.stringify(checked.values)
```

The request header declares:

```text
Content-Type: application/json
```

## 41. How is JSON returned by Express?

Express uses `res.json()`:

```javascript
res.json({ success: true, message: "Users retrieved successfully.", data: rows });
```

## 42. What is HTTP `201`?

`201 Created` indicates a new resource was created. The server uses it after a successful `INSERT`.

## 43. What is HTTP `409`?

`409 Conflict` means the request conflicts with existing data. This project uses it for duplicate email addresses.

## 44. What is HTTP `422`?

`422 Unprocessable Content` means the request format was understandable, but the submitted values failed validation.

## 45. What is HTTP `500`?

`500 Internal Server Error` means an unexpected backend or database error occurred. It is not a form-validation result.

## 46. What is `affectedRows`?

`affectedRows` is the number of MySQL rows changed or removed. Delete uses it to determine whether the requested ID existed.

## 47. What is `insertId`?

`insertId` is the auto-generated primary-key value returned after a successful MySQL insert.

## 48. What is a primary key?

A primary key uniquely identifies each row. This project uses `id INT UNSIGNED NOT NULL AUTO_INCREMENT`.

## 49. What is a unique key?

A unique key prevents duplicate values. The `unique_email` constraint prevents duplicate `emailId` values.

## 50. What is `ON UPDATE` used for?

The schema can use `ON UPDATE CURRENT_TIMESTAMP` to update `updatedAt` whenever a row changes.

## 51. What is the difference between `id` and email address?

`id` is the internal database identifier and primary key. Email is a business-level unique value used to identify accounts to users.

## 52. Why is `emailId` not a primary key?

Emails can need correction and may have normalization or migration concerns. A numeric primary key is stable and efficient. Email remains unique through a unique key.

## 53. What is the role of `escapeHtml()`?

It converts text into safe HTML text nodes so user-provided names or emails are not interpreted as executable HTML markup.

## 54. What is XSS?

Cross-Site Scripting occurs when untrusted browser data is injected into HTML as markup or JavaScript. This project uses text escaping and avoids inserting raw user values as HTML.

## 55. How can duplicate email happen in MySQL?

The server checks validation and the database has a unique constraint. If concurrent requests try the same email, the database rejects one with `ER_DUP_ENTRY`, and the route converts it to HTTP `409`.

## 56. What happens during registration?

The browser captures and validates four fields, sends JSON, Express validates it again, scrypt hashes the password, MySQL inserts the row, and Express sends HTTP `201`. The UI clears the form and refreshes or switches to the user table.

## 57. What happens during edit?

The frontend calls `GET /api/users/:id`, fills the modal fields, validates the edit form, sends `PUT /api/users/:id`, updates MySQL, closes the modal, and reloads the table.

## 58. What happens during delete?

The user confirms deletion, JavaScript sends `DELETE /api/users/:id`, MySQL removes the row, Express checks `affectedRows`, and the frontend reloads the user table and displays a toast.

## 59. What is a health API?

`GET /api/health` is a status endpoint. It verifies that the Express server can execute a MySQL query and indicates whether the database connection is working.

## 60. What improvements could be added in a production system?

Possible improvements include authentication, authorization, login/logout sessions or JWT, HTTPS, rate limiting, CSRF protection, central logging, migrations, ORM/query builder, automated tests, environment configuration, pagination, input verification, stronger password policy, and account access controls.
