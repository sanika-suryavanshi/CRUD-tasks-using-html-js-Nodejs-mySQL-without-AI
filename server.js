const express = require("express");
const cors = require("cors");
const mysql = require("mysql2/promise");
const crypto = require("crypto");
const { promisify } = require("util");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const scryptAsync = promisify(crypto.scrypt);

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = await scryptAsync(password, salt, 64);
  return `scrypt:${salt}:${derivedKey.toString("hex")}`;
}

const dbConfig = {
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "crudtasks"
};

let pool;

app.use(cors({
  origin: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

function validateUser(data, requirePassword = true) {
  const firstName = typeof data.firstName === "string" ? data.firstName.trim() : "";
  const lastName = typeof data.lastName === "string" ? data.lastName.trim() : "";
  const emailId = typeof data.emailId === "string" ? data.emailId.trim().toLowerCase() : "";
  const password = typeof data.password === "string" ? data.password : "";

  const errors = {};

  if (!/^[A-Za-z][A-Za-z' -]{1,49}$/.test(firstName)) {
    errors.firstName = "First name must contain 2–50 letters and valid punctuation.";
  }
  if (!/^[A-Za-z][A-Za-z' -]{1,49}$/.test(lastName)) {
    errors.lastName = "Last name must contain 2–50 letters and valid punctuation.";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailId) || emailId.length > 120) {
    errors.emailId = "Enter a valid email address.";
  }

  if (requirePassword) {
    if (password.length < 8 || password.length > 72 ||
      !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      errors.password = "Password must be 8–72 characters with uppercase, lowercase, and a number.";
    }
  } else if (password && (password.length < 8 || password.length > 72 ||
    !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password))) {
    errors.password = "Password must be 8–72 characters with uppercase, lowercase, and a number.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value: { firstName, lastName, emailId, password }
  };
}

async function initializeDatabase() {
  const admin = await mysql.createConnection({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password
  });

  await admin.query(
    `CREATE DATABASE IF NOT EXISTS \`${dbConfig.database}\`
     CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await admin.end();

  pool = mysql.createPool({
    ...dbConfig,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });

  await pool.query(`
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
    ) ENGINE=InnoDB
  `);

  // Upgrade databases created by earlier versions that lack timestamp columns.
  const [columns] = await pool.query("SHOW COLUMNS FROM users");
  const existingColumns = new Set(columns.map((column) => column.Field.toLowerCase()));

  if (!existingColumns.has("createdat")) {
    await pool.query("ALTER TABLE users ADD COLUMN createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP");
  }
  if (!existingColumns.has("updatedat")) {
    await pool.query("ALTER TABLE users ADD COLUMN updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP");
  }
  if (existingColumns.has("password")) {
    await pool.query("ALTER TABLE users MODIFY COLUMN password VARCHAR(255) NOT NULL");
  }
}

function publicUser(row) {
  return {
    id: row.id,
    firstName: row.firstName,
    lastName: row.lastName,
    emailId: row.emailId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

app.get("/api/users", async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, firstName, lastName, emailId FROM users ORDER BY id DESC"
    );
    res.json({ success: true, message: "Users retrieved successfully.", data: rows });
  } catch (error) {
    next(error);
  }
});

app.get("/api/users/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({ success: false, message: "Invalid user ID." });
    }

    const [rows] = await pool.query(
      "SELECT id, firstName, lastName, emailId FROM users WHERE id = ?",
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    res.json({ success: true, message: "User retrieved successfully.", data: publicUser(rows[0]) });
  } catch (error) {
    next(error);
  }
});

app.post("/api/users", async (req, res, next) => {
  try {
    const checked = validateUser(req.body, true);
    if (!checked.valid) {
      return res.status(422).json({ success: false, message: "Please correct the highlighted fields.", errors: checked.errors });
    }

    const { firstName, lastName, emailId, password } = checked.value;
    const passwordHash = await hashPassword(password);

    try {
      const [result] = await pool.query(
        "INSERT INTO users (firstName, lastName, emailId, password) VALUES (?, ?, ?, ?)",
        [firstName, lastName, emailId, passwordHash]
      );

      res.status(201).json({
        success: true,
        message: "User registered successfully.",
        data: { id: result.insertId, firstName, lastName, emailId }
      });
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return res.status(409).json({
          success: false,
          message: "This email address is already registered.",
          errors: { emailId: "Email address already exists." }
        });
      }
      throw error;
    }
  } catch (error) {
    next(error);
  }
});

// Backward-compatible create route.
app.post("/register", async (req, res, next) => {
  try {
    const checked = validateUser(req.body, true);
    if (!checked.valid) {
      return res.status(422).json({ success: false, message: "Please correct the highlighted fields.", errors: checked.errors });
    }

    const { firstName, lastName, emailId, password } = checked.value;
    const passwordHash = await hashPassword(password);

    try {
      const [result] = await pool.query(
        "INSERT INTO users (firstName, lastName, emailId, password) VALUES (?, ?, ?, ?)",
        [firstName, lastName, emailId, passwordHash]
      );
      res.status(201).json({ success: true, message: "User registered successfully.", data: { id: result.insertId, firstName, lastName, emailId } });
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return res.status(409).json({ success: false, message: "This email address is already registered.", errors: { emailId: "Email address already exists." } });
      }
      throw error;
    }
  } catch (error) {
    next(error);
  }
});

app.put("/api/users/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({ success: false, message: "Invalid user ID." });
    }

    const checked = validateUser(req.body, false);
    if (!checked.valid) {
      return res.status(422).json({ success: false, message: "Please correct the highlighted fields.", errors: checked.errors });
    }

    const { firstName, lastName, emailId, password } = checked.value;

    const [existing] = await pool.query("SELECT id FROM users WHERE id = ?", [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    try {
      if (password) {
        const passwordHash = await hashPassword(password);
        await pool.query(
          "UPDATE users SET firstName = ?, lastName = ?, emailId = ?, password = ? WHERE id = ?",
          [firstName, lastName, emailId, passwordHash, id]
        );
      } else {
        await pool.query(
          "UPDATE users SET firstName = ?, lastName = ?, emailId = ? WHERE id = ?",
          [firstName, lastName, emailId, id]
        );
      }

      res.json({
        success: true,
        message: "User updated successfully.",
        data: { id, firstName, lastName, emailId }
      });
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return res.status(409).json({ success: false, message: "This email address belongs to another user." });
      }
      throw error;
    }
  } catch (error) {
    next(error);
  }
});

app.delete("/api/users/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({ success: false, message: "Invalid user ID." });
    }

    const [result] = await pool.query("DELETE FROM users WHERE id = ?", [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    res.json({ success: true, message: "User deleted successfully." });
  } catch (error) {
    next(error);
  }
});

app.get("/api/health", async (req, res) => {
  await pool.query("SELECT 1");
  res.json({ success: true, message: "Server and database are connected.", database: true });
});

app.get("/favicon.ico", (req, res) => {
  res.status(204).end();
});

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.originalUrl} was not found.` });
});

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({
    success: false,
    message: "An unexpected server error occurred. Please try again.",
    error: process.env.NODE_ENV === "development" ? error.message : undefined,
    code: process.env.NODE_ENV === "development" ? error.code : undefined
  });
});

initializeDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
      console.log(`Using MySQL database: ${dbConfig.database}`);
    });
  })
  .catch((error) => {
    console.error("Unable to initialize MySQL:", error.message);
    console.error("Create/configure MySQL first, then run npm start.");
    process.exit(1);
  });