require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3080;

// Middleware
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));

// View Engine Setup
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// MySQL Connection Pool (using promise pool)
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'c237_studentlistapp',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Helper formatting function for dates in templates
app.locals.formatDate = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (isNaN(date)) return dateString;
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
};

// Routes
// 1. GET / - Query all rows from student table
app.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM student ORDER BY studentId DESC');
    res.render('index', { students: rows, title: 'Student List' });
  } catch (err) {
    console.error('Database error in GET /:', err);
    res.status(500).render('error', { 
      message: 'Failed to retrieve students from database.',
      error: err.message,
      title: 'Database Error' 
    });
  }
});

// 2. GET /student/:id - Fetch one student by studentId
app.get('/student/:id', async (req, res) => {
  const studentId = req.params.id;
  try {
    const [rows] = await pool.query('SELECT * FROM student WHERE studentId = ?', [studentId]);
    if (rows.length === 0) {
      return res.status(404).render('error', { 
        message: `Student with ID ${studentId} not found.`,
        error: 'No records matched the given ID.',
        title: 'Student Not Found' 
      });
    }
    res.render('student', { student: rows[0], title: 'Student Profile' });
  } catch (err) {
    console.error(`Database error in GET /student/${studentId}:`, err);
    res.status(500).render('error', { 
      message: 'Failed to retrieve student details.',
      error: err.message,
      title: 'Database Error' 
    });
  }
});

// 3. GET /addStudent - Render add student form
app.get('/addStudent', (req, res) => {
  res.render('addStudent', { title: 'Add New Student' });
});

// 4. POST /addStudent - Insert student using parameterized query
app.post('/addStudent', async (req, res) => {
  const { name, dob, contact, image } = req.body;
  
  if (!name || !dob || !contact || !image) {
    return res.status(400).render('error', {
      message: 'All fields (Name, Date of Birth, Contact, and Image URL) are required.',
      error: 'Validation failed.',
      title: 'Validation Error'
    });
  }

  try {
    await pool.query(
      'INSERT INTO student (name, dob, contact, image) VALUES (?, ?, ?, ?)',
      [name, dob, contact, image]
    );
    res.redirect('/');
  } catch (err) {
    console.error('Database error in POST /addStudent:', err);
    res.status(500).render('error', {
      message: 'Failed to add student to database.',
      error: err.message,
      title: 'Database Error'
    });
  }
});

// Global 404 handler
app.use((req, res) => {
  res.status(404).render('error', {
    message: 'Page not found.',
    error: 'The requested route does not exist.',
    title: '404 Not Found'
  });
});

app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
