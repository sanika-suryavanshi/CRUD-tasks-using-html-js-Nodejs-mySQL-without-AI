const express = require("express");
const mysql = require("mysql2");
const cors= require("cors");
const path = require("path");

const app = express();
app.use(express.json());
app.use(cors());
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/script.js", (req, res) => {
    res.sendFile(path.join(__dirname, "script.js"));
});

const db = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "",
    database: "crudtasks"
});

db.connect((error) => {
    if (error) {
        console.error("Error connecting to MySQL:", error);
        return;
    }

    console.log("Connected to MySQL");
});

app.post("/register", (req, res) => {
    const { firstName, lastName, emailId, password } = req.body;

    if (!firstName || !lastName || !emailId || !password) {
        return res.status(400).json({ message: "All fields are required" });
    }

    const insertSql = "INSERT INTO users (firstName, lastName, emailId, password) VALUES (?, ?, ?, ?)";

    db.query(insertSql, [firstName, lastName, emailId, password], (error, result) => {
        if (error) {
            console.error(error);
            return res.status(500).json({ message: "Database error" });
        }

        return res.status(201).json({
            message: "User registered successfully",
            insertId: result.insertId
        });
    });
});

app.listen(3000, () => {
    console.log("Server running at http://localhost:3000");
});