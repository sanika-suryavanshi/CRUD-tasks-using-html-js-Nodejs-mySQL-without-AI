# Database Documentation

## Database system

This application uses MySQL for persistent storage through the `mysql2/promise` npm package.

- Database name: `crudtasks`
- Table name: `users`
- Default host: `localhost`
- Default port: `3306`
- Default user: `root`
- Default password: environment-specific, commonly empty in local development

## Database connection

The connection settings are defined in `server.js`:

```javascript
const dbConfig = {
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "crudtasks"
};
```

A pool is created for efficient reuse of MySQL connections:

```javascript
pool = mysql.createPool({
  ...dbConfig,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});
```

## Database creation

The server first connects without selecting a database, creates the database, and then creates the pool:

```sql
CREATE DATABASE IF NOT EXISTS crudtasks
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;
```

`IF NOT EXISTS` means the query will not fail or replace an existing database.

`utf8mb4` stores Unicode text, including international characters and emoji.

## Intended users table schema

```sql
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  firstName VARCHAR(50) NOT NULL,
  lastName VARCHAR(50) NOT NULL,
  emailId VARCHAR(120) NOT NULL,
  password VARCHAR(255) NOT NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP
    DEFAULT CURRENT_TIMESTAMP
    ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY unique_email (emailId)
) ENGINE=InnoDB;
```

## Column details

| Column | Data type | Constraint | Purpose |
|---|---|---|---|
| `id` | `INT UNSIGNED` | Primary key, auto increment | Stable internal record identifier |
| `firstName` | `VARCHAR(50)` | `NOT NULL` | User's first name |
| `lastName` | `VARCHAR(50)` | `NOT NULL` | User's last name |
| `emailId` | `VARCHAR(120)` | `NOT NULL`, unique | Unique login/contact email |
| `password` | `VARCHAR(255)` | `NOT NULL` | Salted scrypt password hash |
| `createdAt` | `TIMESTAMP` | Current timestamp default | Record creation time |
| `updatedAt` | `TIMESTAMP` | Updates automatically | Latest update time |

## Primary key

```sql
PRIMARY KEY (id)
```

The primary key:

- Must be unique.
- Cannot be `NULL`.
- Identifies one record internally.
- Works with `AUTO_INCREMENT` to generate the next ID.

## Unique email constraint

```sql
UNIQUE KEY unique_email (emailId)
```

This constraint prevents two users from storing the same email text. Without this constraint, application validation could race with another registration and allow duplicate values.

On duplicate insert, MySQL2 may return:

```text
code: ER_DUP_ENTRY
```

The server converts this database condition to HTTP `409 Conflict`.

## Password storage

Passwords are not stored as plaintext. The server creates a random salt and a derived scrypt hash:

```text
scrypt:<16-byte-hex-salt>:<64-byte-derived-hex-key>
```

The complete value is stored in `password` with `VARCHAR(255)` capacity.

Database code should never execute or return password hashes as login data in public API responses.

## Legacy table upgrade

An older table may not contain timestamp columns or may use an older password column width. `server.js` inspects the existing table:

```sql
SHOW COLUMNS FROM users;
```

The server adds missing columns:

```sql
ALTER TABLE users
ADD COLUMN createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
```

```sql
ALTER TABLE users
ADD COLUMN updatedAt TIMESTAMP
DEFAULT CURRENT_TIMESTAMP
ON UPDATE CURRENT_TIMESTAMP;
```

It also increases password capacity:

```sql
ALTER TABLE users
MODIFY COLUMN password VARCHAR(255) NOT NULL;
```

This code is useful for incremental project setup. A mature production project would normally use version-controlled migration files instead of automatic schema changes.

## Create query

```sql
INSERT INTO users (
  firstName,
  lastName,
  emailId,
  password
)
VALUES (?, ?, ?, ?);
```

JavaScript values are passed separately:

```javascript
pool.query(
  "INSERT INTO users (firstName, lastName, emailId, password) VALUES (?, ?, ?, ?)",
  [firstName, lastName, emailId, passwordHash]
);
```

The `?` placeholders prevent direct concatenation of user input into SQL text.

MySQL can return:

```javascript
{
  insertId: 8,
  affectedRows: 1
}
```

`insertId` is the new ID.

## Retrieve all query

```sql
SELECT id, firstName, lastName, emailId
FROM users
ORDER BY id DESC;
```

The API does not select the password column. `ORDER BY id DESC` puts the newest numeric IDs first.

JavaScript result:

```javascript
const [rows] = await pool.query(sql);
```

`rows` is an array of JavaScript objects.

## Retrieve one query

```sql
SELECT id, firstName, lastName, emailId
FROM users
WHERE id = ?;
```

Example bound value:

```javascript
pool.query(sql, [id]);
```

The server checks:

```javascript
if (rows.length === 0) {
  return res.status(404).json({
    success: false,
    message: "User not found."
  });
}
```

## Update profile query

```sql
UPDATE users
SET firstName = ?,
    lastName = ?,
    emailId = ?
WHERE id = ?;
```

JavaScript values:

```javascript
pool.query(sql, [firstName, lastName, emailId, id]);
```

If the requested ID does not exist, `affectedRows` may be `0`.

## Update password query

For an optional password change:

```sql
UPDATE users
SET firstName = ?,
    lastName = ?,
    emailId = ?,
    password = ?
WHERE id = ?;
```

The server hashes the new password before binding it.

If no password is supplied, the backend executes the profile-only update and preserves the existing password hash.

## Delete query

```sql
DELETE FROM users
WHERE id = ?;
```

Example:

```javascript
const [result] = await pool.query(
  "DELETE FROM users WHERE id = ?",
  [id]
);

if (result.affectedRows === 0) {
  // User was not found.
}
```

## Database health query

```sql
SELECT 1;
```

`GET /api/health` uses this query to confirm that MySQL accepts connections and executes statements.

## Transactions

A transaction groups multiple SQL statements that must succeed or fail together.

Example concept:

```sql
START TRANSACTION;
-- Multiple data changes
COMMIT;
```

If an operation fails:

```sql
ROLLBACK;
```

This project currently performs single-record CRUD statements, so a transaction is not required by its basic API flow. Transactions become important for operations that update several tables or require all-or-nothing behavior.

## InnoDB

The table uses `ENGINE=InnoDB`.

InnoDB provides:

- Transaction support
- Row-level locking
- Foreign-key support
- Crash recovery
- Referential integrity features

## SQL injection prevention

Unsafe pattern:

```javascript
// Never construct SQL this way.
`SELECT * FROM users WHERE id = ${id}`
```

Safe pattern:

```javascript
pool.query("SELECT * FROM users WHERE id = ?", [id]);
```

The second form keeps SQL structure separate from user data.

## Validation and database constraints

Validation exists at two levels:

- Frontend validation provides immediate UI feedback.
- Backend validation protects the API.

Database constraints provide the final data-integrity boundary:

- `NOT NULL` prevents missing required values.
- `UNIQUE` prevents duplicate emails.
- `PRIMARY KEY` prevents duplicate IDs.
- `VARCHAR` lengths limit text size.
- `INT UNSIGNED` stores positive numeric IDs.

## Sample SQL setup

Create database:

```sql
CREATE DATABASE IF NOT EXISTS crudtasks
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;
```

Select database:

```sql
USE crudtasks;
```

Create table:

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

## Useful inspection queries

Show databases:

```sql
SHOW DATABASES;
```

Select database:

```sql
USE crudtasks;
```

Show table structure:

```sql
DESCRIBE users;
```

Or:

```sql
SHOW COLUMNS FROM users;
```

Show records without passwords:

```sql
SELECT id, firstName, lastName, emailId
FROM users;
```

Count users:

```sql
SELECT COUNT(*) AS totalUsers
FROM users;
```

Find a user:

```sql
SELECT id, firstName, lastName, emailId
FROM users
WHERE emailId = 'example@example.com';
```

Delete a user:

```sql
DELETE FROM users
WHERE id = 1;
```

Reset the table during development:

```sql
TRUNCATE TABLE users;
```

`TRUNCATE TABLE` removes every row and resets an `AUTO_INCREMENT` counter. Use it only for disposable development data.

## Duplicate email troubleshooting

Symptoms:

- HTTP `409 Conflict`
- API message: "This email address is already registered"
- MySQL code: `ER_DUP_ENTRY`

Fix:

- Use an email not present in the table.
- Change the existing record instead of creating it.
- Inspect duplicate records:

```sql
SELECT emailId, COUNT(*) AS count
FROM users
GROUP BY emailId
HAVING COUNT(*) > 1;
```

## Missing timestamp troubleshooting

If an older table lacks `createdAt` or `updatedAt`, restart `server.js`. The startup migration inspects columns and adds missing ones. If migration fails, manually run:

```sql
USE crudtasks;

ALTER TABLE users
ADD COLUMN createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE users
ADD COLUMN updatedAt TIMESTAMP
DEFAULT CURRENT_TIMESTAMP
ON UPDATE CURRENT_TIMESTAMP;
```

Run each `ALTER TABLE` only once or only if the column is missing.

## Connection troubleshooting

### Access denied

Set the correct credentials:

```powershell
$env:DB_USER="root"
$env:DB_PASSWORD="your_password"
```

### Cannot connect

Check:

```text
MySQL service is running
Host is localhost
Port is 3306
Database credentials are valid
Firewall permits local MySQL traffic
```

### Unknown database

The server creates `crudtasks` automatically, but the account needs permission to create a database. If creation is forbidden, create it manually:

```sql
CREATE DATABASE crudtasks
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;
```
