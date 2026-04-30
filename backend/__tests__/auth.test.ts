/**
 * Auth route tests
 *
 * Supabase and nodemailer are mocked so no real DB or SMTP calls are made.
 * Run with: npm test
 */

// ── Mocks (must be before imports) ──────────────────────────────────────────
jest.mock('../supabase', () => ({
  supabase: {
    from: jest.fn(),
  },
}));

jest.mock('../email', () => ({
  sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
}));

import request from 'supertest';
import express from 'express';
import authRouter from '../auth';
import { supabase } from '../supabase';

// ── Test app (no rate limiter to keep tests fast) ────────────────────────────
const app = express();
app.use(express.json());
app.use('/auth', authRouter);

// ── Helpers ──────────────────────────────────────────────────────────────────
process.env.JWT_SECRET = 'test-secret-key-for-jest';
process.env.FRONTEND_URL = 'http://localhost:3000';

const mockFrom = supabase.from as jest.Mock;

function mockChain(overrides: Record<string, jest.Mock> = {}) {
  const chain: Record<string, jest.Mock> = {
    select: jest.fn().mockReturnThis(),
    insert: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    delete: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    single: jest.fn().mockResolvedValue({ data: null, error: null }),
    ...overrides,
  };
  // Make each method return the chain so calls can be chained
  Object.keys(chain).forEach((k) => {
    if (k !== 'single') chain[k].mockReturnValue(chain);
  });
  return chain;
}

// ── /auth/signup ─────────────────────────────────────────────────────────────
describe('POST /auth/signup', () => {
  it('returns 400 when email is missing', async () => {
    const res = await request(app).post('/auth/signup').send({ password: 'password123' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/email/i);
  });

  it('returns 400 when password is too short', async () => {
    const res = await request(app).post('/auth/signup').send({ email: 'a@b.com', password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/6 characters/i);
  });

  it('returns 400 for invalid email format', async () => {
    const res = await request(app).post('/auth/signup').send({ email: 'notanemail', password: 'password123' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/invalid email/i);
  });

  it('returns 409 when email is already registered', async () => {
    const chain = mockChain({ single: jest.fn().mockResolvedValue({ data: { id: 'existing-id' }, error: null }) });
    mockFrom.mockReturnValue(chain);

    const res = await request(app).post('/auth/signup').send({ email: 'exists@b.com', password: 'password123' });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already registered/i);
  });

  it('creates account and returns token', async () => {
    // First call: check existing (not found), second call: insert new user
    mockFrom
      .mockReturnValueOnce(mockChain({ single: jest.fn().mockResolvedValue({ data: null, error: null }) }))
      .mockReturnValueOnce(mockChain({ single: jest.fn().mockResolvedValue({ data: { id: 'new-id', email: 'new@b.com' }, error: null }) }));

    const res = await request(app).post('/auth/signup').send({ email: 'new@b.com', password: 'securePass!' });
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('token');
    expect(res.body.user.email).toBe('new@b.com');
  });
});

// ── /auth/login ──────────────────────────────────────────────────────────────
describe('POST /auth/login', () => {
  it('returns 400 when fields are missing', async () => {
    const res = await request(app).post('/auth/login').send({ email: 'a@b.com' });
    expect(res.status).toBe(400);
  });

  it('returns 401 for unknown email', async () => {
    mockFrom.mockReturnValue(mockChain({ single: jest.fn().mockResolvedValue({ data: null, error: null }) }));
    const res = await request(app).post('/auth/login').send({ email: 'unknown@b.com', password: 'pass' });
    expect(res.status).toBe(401);
  });

  it('returns 401 for wrong password', async () => {
    // bcrypt hash of "correctpassword"
    const bcrypt = require('bcryptjs');
    const hash = await bcrypt.hash('correctpassword', 1);
    mockFrom.mockReturnValue(mockChain({
      single: jest.fn().mockResolvedValue({ data: { id: 'uid', email: 'u@b.com', password: hash }, error: null }),
    }));
    const res = await request(app).post('/auth/login').send({ email: 'u@b.com', password: 'wrongpassword' });
    expect(res.status).toBe(401);
  });

  it('returns 200 with token on correct credentials', async () => {
    const bcrypt = require('bcryptjs');
    const hash = await bcrypt.hash('mypassword', 1);
    mockFrom.mockReturnValue(mockChain({
      single: jest.fn().mockResolvedValue({ data: { id: 'uid', email: 'u@b.com', password: hash }, error: null }),
    }));
    const res = await request(app).post('/auth/login').send({ email: 'u@b.com', password: 'mypassword' });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
  });
});

// ── /auth/forgot-password ────────────────────────────────────────────────────
describe('POST /auth/forgot-password', () => {
  it('returns 400 when email is missing', async () => {
    const res = await request(app).post('/auth/forgot-password').send({});
    expect(res.status).toBe(400);
  });

  it('returns 200 (generic) even when email not found', async () => {
    mockFrom.mockReturnValue(mockChain({ single: jest.fn().mockResolvedValue({ data: null, error: null }) }));
    const res = await request(app).post('/auth/forgot-password').send({ email: 'ghost@b.com' });
    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/if an account/i);
  });

  it('sends reset email and returns 200 when user exists', async () => {
    const { sendPasswordResetEmail } = require('../email');
    mockFrom.mockReturnValue(mockChain({
      single: jest.fn().mockResolvedValue({ data: { id: 'uid', email: 'real@b.com' }, error: null }),
    }));
    const res = await request(app).post('/auth/forgot-password').send({ email: 'real@b.com' });
    expect(res.status).toBe(200);
    expect(sendPasswordResetEmail).toHaveBeenCalledWith('real@b.com', expect.any(String));
  });
});

// ── /auth/reset-password ─────────────────────────────────────────────────────
describe('POST /auth/reset-password', () => {
  it('returns 400 when token is missing', async () => {
    const res = await request(app).post('/auth/reset-password').send({ password: 'newpass1' });
    expect(res.status).toBe(400);
  });

  it('returns 400 for invalid token', async () => {
    const res = await request(app).post('/auth/reset-password').send({ token: 'bad-token', password: 'newpass1' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/invalid or expired/i);
  });
});
