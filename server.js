require('dotenv').config();
const express = require('express');
const path = require('path');
const connectDB = require('./config/db');

const Resource = require('./models/Resource');
const SupportRequest = require('./models/SupportRequest');

const User = require('./models/User');      // auth kosam
const session = require('express-session'); // session kosam
const bcrypt = require('bcrypt');           // password hash kosam

const app = express();

// --------- DB CONNECT ----------
connectDB();

// --------- HELPERS (captcha + password rules) ----------

// 5-letter captcha (A–Z, 2–9)
function generateCaptcha() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

// Password: start with uppercase, 8–12 chars, letters only (no numbers)
function isValidPassword(pw) {
  return /^[A-Z][A-Za-z]{7,11}$/.test(pw);
}

// --------- MIDDLEWARE ----------

// Body parser
app.use(express.urlencoded({ extended: true }));

// Session
app.use(
  session({
    secret: 'MY_SESSION_SECRET_KEY', // optional: .env lo ki move cheyochu
    resave: false,
    saveUninitialized: false,
  })
);

// Static files
app.use(express.static(path.join(__dirname, 'public')));

// View engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// =====================================================
//                       ROUTES
// =====================================================

// ---------- Landing + Home ----------

// Root: first page = login
app.get('/', (req, res) => {
  res.redirect('/login');
});

// Home (only after login) -> index.ejs (roles page)
app.get('/home', (req, res) => {
  if (!req.session.user) {
    return res.redirect('/login');
  }
  res.render('index');
});

// ---------- SIGNUP ROUTES ----------

// GET signup form
app.get('/signup', (req, res) => {
  const captcha = generateCaptcha();
  req.session.captcha = captcha;
  res.render('signup', { error: null, captcha });
});

// POST signup form
app.post('/signup', async (req, res) => {
  try {
    const {
      name,
      age,
      gender,
      contactNumber,
      email,
      username,
      password,
      confirmPassword,
      captchaInput,
    } = req.body;

    // 1) Captcha check
    const captchaSession = req.session.captcha;
    if (
      !captchaSession ||
      !captchaInput ||
      captchaSession.toUpperCase() !== captchaInput.toUpperCase()
    ) {
      const captcha = generateCaptcha();
      req.session.captcha = captcha;
      return res.render('signup', {
        error: 'Invalid captcha. Please try again.',
        captcha,
      });
    }

    // 2) Required fields
    if (
      !name ||
      !age ||
      !gender ||
      !contactNumber ||
      !email ||
      !username ||
      !password ||
      !confirmPassword
    ) {
      const captcha = generateCaptcha();
      req.session.captcha = captcha;
      return res.render('signup', {
        error: 'All fields are required.',
        captcha,
      });
    }

    // 3) Passwords match
    if (password !== confirmPassword) {
      const captcha = generateCaptcha();
      req.session.captcha = captcha;
      return res.render('signup', {
        error: 'Passwords do not match.',
        captcha,
      });
    }

    // 4) Password rule
    if (!isValidPassword(password)) {
      const captcha = generateCaptcha();
      req.session.captcha = captcha;
      return res.render('signup', {
        error:
          'Password must start with uppercase, 8-12 characters, letters only (no numbers).',
        captcha,
      });
    }

    // 5) Username & email uniqueness
    if (await User.findOne({ username })) {
      const captcha = generateCaptcha();
      req.session.captcha = captcha;
      return res.render('signup', {
        error: 'Username already exists.',
        captcha,
      });
    }

    if (await User.findOne({ email })) {
      const captcha = generateCaptcha();
      req.session.captcha = captcha;
      return res.render('signup', {
        error: 'Email already registered.',
        captcha,
      });
    }

    // 6) Hash password & save user as victim
    const hash = await bcrypt.hash(password, 10);
    await User.create({
      name,
      age,
      gender,
      contactNumber,
      email,
      username,
      password: hash,
      role: 'victim',
    });

    // 7) NO auto login — go to login page with message
    res.redirect('/login?registered=1');
  } catch (err) {
    console.error(err);
    const captcha = generateCaptcha();
    req.session.captcha = captcha;
    res.render('signup', {
      error: 'Something went wrong. Please try again.',
      captcha,
    });
  }
});

// ---------- LOGIN ROUTES ----------

// GET login
app.get('/login', (req, res) => {
  const captcha = generateCaptcha();
  req.session.captcha = captcha;
  const justRegistered = req.query.registered === '1';
  res.render('login', { error: null, captcha, justRegistered });
});

// POST login
app.post('/login', async (req, res) => {
  const { username, password, captchaInput } = req.body;
  const captchaSession = req.session.captcha;

  // 1) Captcha
  if (
    !captchaSession ||
    !captchaInput ||
    captchaSession.toUpperCase() !== captchaInput.toUpperCase()
  ) {
    const captcha = generateCaptcha();
    req.session.captcha = captcha;
    return res.render('login', {
      error: 'Invalid captcha. Please try again.',
      captcha,
      justRegistered: false,
    });
  }

  // 2) Find user
  const user = await User.findOne({ username });
  if (!user) {
    const captcha = generateCaptcha();
    req.session.captcha = captcha;
    return res.render('login', {
      error: 'Invalid username or password',
      captcha,
      justRegistered: false,
    });
  }

  // 3) Check password
  const ok = await user.comparePassword(password);
  if (!ok) {
    const captcha = generateCaptcha();
    req.session.captcha = captcha;
    return res.render('login', {
      error: 'Invalid username or password',
      captcha,
      justRegistered: false,
    });
  }

  // 4) Success — save to session
  req.session.user = {
    id: user._id,
    username: user.username,
    role: user.role,
  };

  res.redirect('/home');
});

// Logout
app.get('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login');
  });
});

// ---------- VICTIM HELP ROUTES ----------

app.get('/victim/help', (req, res) => {
  res.render('victim_help', { message: null });
});

app.post('/victim/help', async (req, res) => {
  try {
    const { name, contact, type, description, dangerLevel } = req.body;
    await SupportRequest.create({
      name,
      contact,
      type,
      description,
      dangerLevel,
    });
    res.render('victim_help', {
      message:
        'Your request has been submitted. Support team will contact you soon.',
    });
  } catch (err) {
    console.error(err);
    res.render('victim_help', {
      message: 'Something went wrong. Please try again.',
    });
  }
});

// ---------- ADMIN RESOURCES ROUTES ----------

app.get('/admin/resources', async (req, res) => {
  const resources = await Resource.find().sort({ createdAt: -1 });
  res.render('admin_resources', { resources, message: null });
});

app.post('/admin/resources', async (req, res) => {
  try {
    const { title, category, description, link, forRoles } = req.body;
    const roleArray = forRoles
      ? forRoles.split(',').map((r) => r.trim())
      : ['victim', 'counsellor', 'legal', 'admin'];

    await Resource.create({
      title,
      category,
      description,
      link,
      forRoles: roleArray,
    });

    const resources = await Resource.find().sort({ createdAt: -1 });
    res.render('admin_resources', {
      resources,
      message: 'Resource added successfully.',
    });
  } catch (err) {
    console.error(err);
    const resources = await Resource.find().sort({ createdAt: -1 });
    res.render('admin_resources', {
      resources,
      message: 'Error adding resource.',
    });
  }
});

// ---------- RESOURCES FOR ROLE ----------

app.get('/resources/:role', async (req, res) => {
  const role = req.params.role;
  const resources = await Resource.find({ forRoles: role }).sort({
    createdAt: -1,
  });
  res.render('resources', { resources, role });
});

// ---------- DASHBOARDS ----------

app.get('/counsellor/dashboard', async (req, res) => {
  const requests = await SupportRequest.find({ type: 'counselling' }).sort({
    createdAt: -1,
  });
  res.render('role_dashboard', {
    title: 'Counsellor Dashboard',
    role: 'counsellor',
    requests,
  });
});

app.get('/legal/dashboard', async (req, res) => {
  const requests = await SupportRequest.find({
    type: { $in: ['legal', 'emergency'] },
  }).sort({ createdAt: -1 });
  res.render('role_dashboard', {
    title: 'Legal Advisor Dashboard',
    role: 'legal',
    requests,
  });
});

app.get('/admin/requests', async (req, res) => {
  const requests = await SupportRequest.find().sort({ createdAt: -1 });
  res.render('role_dashboard', {
    title: 'Admin - All Support Requests',
    role: 'admin',
    requests,
  });
});

// ---------- HEALTH CHECK ----------

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// ---------- SERVER START ----------
// JUST PORT LINE CHANGE ✅
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
