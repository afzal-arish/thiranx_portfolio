require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
const nodemailer = require('nodemailer');
const path = require('path');

const app = express();
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json({ limit: '10kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Rate limit: 5 contact submissions per 15 minutes per IP
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { success: false, message: 'Too many submissions. Please try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false
});

// ============================================================
// MONGODB CONNECTION
// ============================================================
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/portfolio';
let dbConnected = false;

mongoose.connect(MONGO_URI)
  .then(() => {
    console.log('✅ MongoDB connected successfully');
    dbConnected = true;
  })
  .catch(err => console.log('⚠️  MongoDB not connected, fallback mode active:', err.message));

// ============================================================
// SCHEMAS & MODELS
// ============================================================
const projectSchema = new mongoose.Schema({
  title:       { type: String, required: true },
  description: String,
  tech:        [String],
  link:        String,
  github:      String,
  image:       String,
  featured:    { type: Boolean, default: false },
  createdAt:   { type: Date, default: Date.now }
});
const Project = mongoose.model('Project', projectSchema);

const contactSchema = new mongoose.Schema({
  name:      { type: String, required: true, maxlength: 100 },
  email:     { type: String, required: true, maxlength: 200 },
  subject:   { type: String, maxlength: 200 },
  message:   { type: String, required: true, maxlength: 1000 },
  createdAt: { type: Date, default: Date.now }
});
const Contact = mongoose.model('Contact', contactSchema);

// ============================================================
// SEED DEMO PROJECTS
// ============================================================
async function seedProjects() {
  try {
    const count = await Project.countDocuments();
    if (count === 0) {
      await Project.insertMany([
        {
          title: 'AI Chat Application',
          description: 'A real-time chat app powered by OpenAI GPT with WebSocket support, streaming responses, and full conversation history management.',
          tech: ['Node.js', 'React', 'Socket.IO', 'OpenAI'],
          link: 'https://github.com/afzal-arish',
          github: 'https://github.com/afzal-arish',
          featured: true
        },
        {
          title: 'E-Commerce Platform',
          description: 'Full-stack e-commerce solution with Stripe payment gateway, inventory management, order tracking, and a powerful admin dashboard.',
          tech: ['Next.js', 'MongoDB', 'Stripe', 'Express'],
          link: 'https://github.com/afzal-arish',
          github: 'https://github.com/afzal-arish',
          featured: true
        },
        {
          title: 'Task Management Dashboard',
          description: 'Productivity app with drag-and-drop Kanban boards, team collaboration features, deadline tracking, and real-time updates.',
          tech: ['React', 'Express', 'PostgreSQL', 'WebSockets'],
          link: 'https://github.com/afzal-arish',
          github: 'https://github.com/afzal-arish',
          featured: false
        },
        {
          title: 'Portfolio Website',
          description: 'A modern, animated personal portfolio with Node.js backend, MongoDB database, email notifications, and glassmorphism design.',
          tech: ['HTML', 'CSS', 'Node.js', 'MongoDB'],
          link: '#',
          github: 'https://github.com/afzal-arish',
          featured: false
        }
      ]);
      console.log('✅ Demo projects seeded into MongoDB');
    } else {
      console.log(`✅ MongoDB has ${count} existing project(s)`);
    }
  } catch (e) {
    console.error('⚠️  Seed error:', e.message);
  }
}

mongoose.connection.once('open', seedProjects);

// ============================================================
// NODEMAILER TRANSPORTER
// ============================================================
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// Verify mailer on startup
transporter.verify((err, success) => {
  if (err) {
    console.log('⚠️  Email transport not ready (add Gmail App Password to .env):', err.message);
  } else {
    console.log('✅ Email transport ready — emails will be delivered to', process.env.OWNER_EMAIL);
  }
});

// ============================================================
// API ROUTES
// ============================================================

// GET /api/projects — returns all projects (DB or fallback)
app.get('/api/projects', async (req, res) => {
  try {
    const projects = await Project.find().sort({ featured: -1, createdAt: -1 });
    return res.json({ success: true, data: projects, source: 'mongodb' });
  } catch (err) {
    console.log('Using fallback projects (DB error):', err.message);
    return res.json({
      success: true,
      source: 'fallback',
      data: [
        { _id: '1', title: 'AI Chat Application',      description: 'Real-time chat app powered by OpenAI GPT with WebSocket support.',          tech: ['Node.js','React','Socket.IO','OpenAI'],    link: 'https://github.com/afzal-arish', github: 'https://github.com/afzal-arish', featured: true  },
        { _id: '2', title: 'E-Commerce Platform',      description: 'Full-stack e-commerce with Stripe payment gateway and admin dashboard.',    tech: ['Next.js','MongoDB','Stripe','Express'],    link: 'https://github.com/afzal-arish', github: 'https://github.com/afzal-arish', featured: true  },
        { _id: '3', title: 'Task Management Dashboard',description: 'Productivity Kanban app with team collaboration and real-time updates.',    tech: ['React','Express','PostgreSQL','WS'],       link: 'https://github.com/afzal-arish', github: 'https://github.com/afzal-arish', featured: false },
        { _id: '4', title: 'Portfolio Website',        description: 'Modern portfolio with Node.js backend, MongoDB, and glassmorphism design.', tech: ['HTML','CSS','Node.js','MongoDB'],           link: '#',                              github: 'https://github.com/afzal-arish', featured: false }
      ]
    });
  }
});

// GET /api/health — quick health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    dbState: mongoose.connection.readyState,
    time: new Date().toISOString()
  });
});

// POST /api/contact — save to DB + send email
app.post('/api/contact', contactLimiter, async (req, res) => {
  const name    = String(req.body.name    || '').trim().slice(0, 100);
  const email   = String(req.body.email   || '').trim().slice(0, 200);
  const subject = String(req.body.subject || '').trim().slice(0, 200);
  const message = String(req.body.message || '').trim().slice(0, 1000);

  // Validate
  if (!name || name.length < 2 || !email || !message || message.length < 10) {
    return res.status(400).json({ success: false, message: 'Please fill all required fields correctly.' });
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
  }

  let savedToDb = false;
  let emailSent = false;
  const errors = [];

  // 1. Save to MongoDB
  try {
    const contact = new Contact({ name, email, subject, message });
    await contact.save();
    savedToDb = true;
    console.log(`📥 Contact saved to DB: ${name} <${email}>`);
  } catch (dbErr) {
    errors.push('DB: ' + dbErr.message);
    console.error('⚠️  DB save failed:', dbErr.message);
  }

  // 2. Send notification email to owner
  try {
    await transporter.sendMail({
      from: `"Portfolio Contact" <${process.env.EMAIL_USER}>`,
      to: process.env.OWNER_EMAIL,
      subject: `📬 New Message from ${name}${subject ? ': ' + subject : ''}`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;background:#0f0f1a;color:#f0f0f8;border-radius:16px;overflow:hidden">
          <div style="background:linear-gradient(135deg,#6c63ff,#ff6b9d);padding:32px;text-align:center">
            <h1 style="margin:0;font-size:24px;color:#fff">New Portfolio Message 📬</h1>
          </div>
          <div style="padding:32px">
            <table style="width:100%;border-collapse:collapse">
              <tr><td style="padding:8px 0;color:#888;font-size:14px">From</td><td style="padding:8px 0;font-weight:600">${name}</td></tr>
              <tr><td style="padding:8px 0;color:#888;font-size:14px">Email</td><td style="padding:8px 0"><a href="mailto:${email}" style="color:#6c63ff">${email}</a></td></tr>
              ${subject ? `<tr><td style="padding:8px 0;color:#888;font-size:14px">Subject</td><td style="padding:8px 0">${subject}</td></tr>` : ''}
              <tr><td style="padding:8px 0;color:#888;font-size:14px">Time</td><td style="padding:8px 0;font-size:13px">${new Date().toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})}</td></tr>
            </table>
            <div style="background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:12px;padding:20px;margin-top:20px">
              <p style="margin:0 0 8px;color:#888;font-size:13px;text-transform:uppercase;letter-spacing:1px">Message</p>
              <p style="margin:0;line-height:1.8;white-space:pre-wrap">${message}</p>
            </div>
            <div style="margin-top:24px;text-align:center">
              <a href="mailto:${email}" style="display:inline-block;background:linear-gradient(135deg,#6c63ff,#ff6b9d);color:#fff;padding:12px 28px;border-radius:50px;text-decoration:none;font-weight:600">Reply to ${name}</a>
            </div>
          </div>
          <div style="padding:16px 32px;border-top:1px solid rgba(255,255,255,0.08);text-align:center;color:#555;font-size:12px">
            Sent from your Portfolio Website • afzalarish2310@gmail.com
          </div>
        </div>
      `
    });
    emailSent = true;
    console.log(`✅ Notification email sent to ${process.env.OWNER_EMAIL}`);
  } catch (mailErr) {
    errors.push('Mail: ' + mailErr.message);
    console.error('⚠️  Email send failed:', mailErr.message);
  }

  // 3. Send auto-reply to sender
  try {
    await transporter.sendMail({
      from: `"Afzal Arish" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: `Thanks for reaching out, ${name}! 🙌`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;background:#0f0f1a;color:#f0f0f8;border-radius:16px;overflow:hidden">
          <div style="background:linear-gradient(135deg,#6c63ff,#ff6b9d);padding:32px;text-align:center">
            <h1 style="margin:0;font-size:24px;color:#fff">Got your message! 🙌</h1>
          </div>
          <div style="padding:32px">
            <p>Hi <strong>${name}</strong>,</p>
            <p style="color:#aaa;line-height:1.8">Thank you for reaching out through my portfolio. I've received your message and will get back to you as soon as possible — usually within 24 hours.</p>
            <div style="background:rgba(255,255,255,0.05);border-left:3px solid #6c63ff;border-radius:0 12px 12px 0;padding:16px 20px;margin:24px 0;color:#aaa;font-style:italic">
              "${message.length > 200 ? message.substring(0,200) + '...' : message}"
            </div>
            <p style="color:#aaa">In the meantime, feel free to check out my work:</p>
            <div style="text-align:center;margin:24px 0;display:flex;gap:12px;justify-content:center">
              <a href="https://github.com/afzal-arish" style="display:inline-block;background:rgba(255,255,255,0.08);color:#f0f0f8;padding:10px 20px;border-radius:50px;text-decoration:none;font-size:13px">🐙 GitHub</a>
              <a href="https://www.linkedin.com/in/afzalarish/" style="display:inline-block;background:rgba(108,99,255,0.2);color:#a0a8ff;padding:10px 20px;border-radius:50px;text-decoration:none;font-size:13px">💼 LinkedIn</a>
            </div>
            <p style="color:#555;font-size:13px">Best regards,<br/><strong style="color:#f0f0f8">Afzal Arish</strong><br/>Full-Stack Developer</p>
          </div>
        </div>
      `
    });
    console.log(`✅ Auto-reply sent to ${email}`);
  } catch (replyErr) {
    console.error('⚠️  Auto-reply failed:', replyErr.message);
  }

  // Respond
  if (savedToDb || emailSent) {
    return res.json({
      success: true,
      message: savedToDb && emailSent
        ? "Message sent! I'll reply within 24 hours. Check your inbox for a confirmation."
        : emailSent
          ? "Message sent! I'll reply soon. (Note: DB was offline)"
          : "Message saved! I'll reply soon. (Note: Email delivery pending)",
      savedToDb,
      emailSent
    });
  } else {
    return res.status(500).json({
      success: false,
      message: 'Could not process your message. Please email me directly at afzalarish2310@gmail.com',
      errors
    });
  }
});

// ============================================================
// SERVE FRONTEND (catch-all)
// ============================================================
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🚀 Server running → http://localhost:${PORT}`);
  console.log(`📧 Owner email   → ${process.env.OWNER_EMAIL || 'not set'}`);
  console.log(`🗄️  MongoDB URI  → ${MONGO_URI}\n`);
});
