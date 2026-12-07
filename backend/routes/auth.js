const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const crypto = require('node:crypto');
const rateLimit = require('express-rate-limit');

// Mock user database (in real app, use MongoDB/PostgreSQL)
let users = [];
const otpChallenges = new Map();
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_RESEND_MS = 60 * 1000;
const otpRequestLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many code requests. Try again later.' },
});

// Never issue production tokens with a known, hard-coded signing key.
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32 || JWT_SECRET === 'your_jwt_secret_here') {
  throw new Error('Set JWT_SECRET to a random value of at least 32 characters.');
}

// Helper function to validate email
const validateEmail = (email) => {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email);
};

// Helper function to validate password
const validatePassword = (password) => {
  return password.length >= 8;
};

const issueSession = (res, user, message = 'Login successful') => {
  const token = jwt.sign(
    { userId: user.id, email: user.email },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
  const { password: _, ...userWithoutPassword } = user;
  return res.json({ success: true, message, user: userWithoutPassword, token });
};

async function sendEmailOtp(email, code) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.OTP_FROM_EMAIL;
  if (!apiKey || !from) {
    const error = new Error('Email code sign-in is not configured yet. Set RESEND_API_KEY and OTP_FROM_EMAIL on the backend.');
    error.code = 'OTP_NOT_CONFIGURED';
    throw error;
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: 'Your MediAI sign-in code',
      text: `Your MediAI sign-in code is ${code}. It expires in 10 minutes. If you did not request this code, you can ignore this email.`,
      html: `<div style="font-family:Arial,sans-serif;color:#172126;max-width:520px;margin:auto"><h1 style="font-size:22px">Your MediAI sign-in code</h1><p>Enter this code to sign in:</p><p style="font-size:32px;font-weight:700;letter-spacing:8px;color:#0f766e">${code}</p><p>This code expires in 10 minutes. If you did not request it, you can ignore this email.</p></div>`,
    }),
  });

  if (!response.ok) {
    const error = new Error('We could not send a sign-in code right now. Please try again shortly.');
    error.code = 'OTP_DELIVERY_FAILED';
    throw error;
  }
}

// Register/Sign Up
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, phone } = req.body || {};
    const normalizedName = typeof name === 'string' ? name.trim() : '';
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

    // Validation
    if (!normalizedName || !normalizedEmail || typeof password !== 'string') {
      return res.status(400).json({ 
        error: 'Missing required fields',
        message: 'Name, email, and password are required' 
      });
    }

    if (normalizedName.length > 100 || !validateEmail(normalizedEmail)) {
      return res.status(400).json({ 
        error: 'Invalid account details',
        message: normalizedName.length > 100 ? 'Name must be 100 characters or fewer' : 'Please provide a valid email address'
      });
    }

    if (!validatePassword(password) || password.length > 72) {
      return res.status(400).json({ 
        error: 'Weak password',
        message: 'Password must be between 8 and 72 characters long'
      });
    }

    // Check if user already exists
    const existingUser = users.find(user => user.email === normalizedEmail);
    if (existingUser) {
      return res.status(409).json({ 
        error: 'User already exists',
        message: 'An account with this email already exists' 
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create new user
    const newUser = {
      id: uuidv4(),
      name: normalizedName,
      email: normalizedEmail,
      password: hashedPassword,
      phone: typeof phone === 'string' ? phone.trim().slice(0, 32) : '',
      createdAt: new Date().toISOString(),
      profile: {
        avatar: null,
        dateOfBirth: null,
        gender: null,
        bloodGroup: null,
        allergies: [],
        medicalHistory: []
      }
    };

    users.push(newUser);

    // Generate JWT token
    const token = jwt.sign(
      { userId: newUser.id, email: newUser.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Remove password from response
    const { password: _, ...userWithoutPassword } = newUser;

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      user: userWithoutPassword,
      token
    });

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ 
      error: 'Registration failed',
      message: 'Failed to create account' 
    });
  }
});

// Login/Sign In
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

    // Validation
    if (!normalizedEmail || typeof password !== 'string' || !password) {
      return res.status(400).json({ 
        error: 'Missing credentials',
        message: 'Email and password are required' 
      });
    }

    // Find user
    const user = users.find(user => user.email === normalizedEmail);
    if (!user) {
      return res.status(401).json({ 
        error: 'Invalid credentials',
        message: 'Email or password is incorrect' 
      });
    }

    // Check password
    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ 
        error: 'Invalid credentials',
        message: 'Email or password is incorrect' 
      });
    }

    issueSession(res, user);

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ 
      error: 'Login failed',
      message: 'Failed to authenticate user' 
    });
  }
});

// Request an email one-time code. Account existence is intentionally not exposed.
router.post('/otp/request', otpRequestLimiter, async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!validateEmail(email)) {
      return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
    }

    const previous = otpChallenges.get(email);
    const now = Date.now();
    if (previous?.sentAt && now - previous.sentAt < OTP_RESEND_MS) {
      const waitSeconds = Math.ceil((OTP_RESEND_MS - (now - previous.sentAt)) / 1000);
      return res.status(429).json({ success: false, message: `Please wait ${waitSeconds} seconds before requesting another code.` });
    }

    const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
    await sendEmailOtp(email, code);
    otpChallenges.set(email, {
      codeHash: crypto.createHash('sha256').update(code).digest(),
      sentAt: now,
      expiresAt: now + OTP_TTL_MS,
      attempts: 0,
    });

    res.json({
      success: true,
      message: 'If an account exists for that email, a sign-in code will arrive shortly.',
      expiresInSeconds: OTP_TTL_MS / 1000,
    });
  } catch (error) {
    const status = error.code === 'OTP_NOT_CONFIGURED' ? 503 : 502;
    if (error.code !== 'OTP_NOT_CONFIGURED' && error.code !== 'OTP_DELIVERY_FAILED') {
      console.error('OTP email delivery failed:', error.message);
    }
    res.status(status).json({ success: false, message: error.message || 'Could not send a sign-in code.' });
  }
});

// Verify the one-time code and issue the normal application session.
router.post('/otp/verify', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  if (!validateEmail(email) || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ success: false, message: 'Enter your email and the 6-digit code.' });
  }

  const challenge = otpChallenges.get(email);
  if (!challenge || challenge.expiresAt < Date.now()) {
    otpChallenges.delete(email);
    return res.status(401).json({ success: false, message: 'That code is invalid or expired. Request a new code and try again.' });
  }
  if (challenge.attempts >= 5) {
    otpChallenges.delete(email);
    return res.status(429).json({ success: false, message: 'Too many incorrect attempts. Request a new code.' });
  }

  const submittedHash = crypto.createHash('sha256').update(code).digest();
  if (!crypto.timingSafeEqual(submittedHash, challenge.codeHash)) {
    challenge.attempts += 1;
    return res.status(401).json({ success: false, message: 'That code is incorrect. Check the email and try again.' });
  }

  otpChallenges.delete(email);
  const user = users.find((candidate) => candidate.email === email);
  if (!user) {
    return res.status(401).json({ success: false, message: 'That code is invalid or expired. Request a new code and try again.' });
  }
  issueSession(res, user, 'You are signed in.');
});

// Get current user profile
router.get('/profile', (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ 
        error: 'No token provided',
        message: 'Authentication token is required' 
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    const user = users.find(user => user.id === decoded.userId);

    if (!user) {
      return res.status(404).json({ 
        error: 'User not found',
        message: 'User account not found' 
      });
    }

    // Remove password from response
    const { password: _, ...userWithoutPassword } = user;

    res.json({
      success: true,
      user: userWithoutPassword
    });

  } catch (error) {
    console.error('Profile error:', error);
    res.status(401).json({ 
      error: 'Invalid token',
      message: 'Authentication token is invalid or expired' 
    });
  }
});

// Update profile
router.put('/profile', async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ 
        error: 'No token provided',
        message: 'Authentication token is required' 
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    const userIndex = users.findIndex(user => user.id === decoded.userId);

    if (userIndex === -1) {
      return res.status(404).json({ 
        error: 'User not found',
        message: 'User account not found' 
      });
    }

    const { name, phone, profile } = req.body;

    // Update user data
    if (name) users[userIndex].name = name;
    if (phone) users[userIndex].phone = phone;
    if (profile) {
      users[userIndex].profile = { ...users[userIndex].profile, ...profile };
    }

    users[userIndex].updatedAt = new Date().toISOString();

    // Remove password from response
    const { password: _, ...userWithoutPassword } = users[userIndex];

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: userWithoutPassword
    });

  } catch (error) {
    console.error('Profile update error:', error);
    res.status(401).json({ 
      error: 'Invalid token',
      message: 'Authentication token is invalid or expired' 
    });
  }
});

module.exports = router;
