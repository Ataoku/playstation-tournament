import { createHmac, timingSafeEqual } from 'node:crypto'
import { deleteCookie, getCookie, setCookie } from '@tanstack/react-start/server'

/**
 * Basit yönetici oturumu. Şifre ADMIN_PASSWORD ortam değişkeninden okunur;
 * oturum çerezi bu şifreyle imzalanır, şifre değişince tüm oturumlar düşer.
 */
const COOKIE = 'turnuva_admin'
const MAX_AGE = 60 * 60 * 24 * 30 // 30 gün

function secret() {
  return process.env.ADMIN_PASSWORD ?? ''
}

function sign(payload: string) {
  return createHmac('sha256', `turnuva:${secret()}`).update(payload).digest('hex')
}

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a)
  const bb = Buffer.from(b)
  return ab.length === bb.length && timingSafeEqual(ab, bb)
}

export function isPasswordConfigured() {
  return secret().length > 0
}

export function checkPassword(password: string) {
  if (!isPasswordConfigured()) return false
  const a = createHmac('sha256', 'pw').update(password).digest('hex')
  const b = createHmac('sha256', 'pw').update(secret()).digest('hex')
  return safeEqual(a, b)
}

export function startSession() {
  const expires = Date.now() + MAX_AGE * 1000
  const payload = `admin.${expires}`
  setCookie(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: !import.meta.env.DEV,
    path: '/',
    maxAge: MAX_AGE,
  })
}

export function endSession() {
  deleteCookie(COOKIE, { path: '/' })
}

export function isAdminRequest() {
  if (!isPasswordConfigured()) return false
  const raw = getCookie(COOKIE)
  if (!raw) return false
  const parts = raw.split('.')
  if (parts.length !== 3) return false
  const [role, expires, sig] = parts
  if (role !== 'admin' || Number(expires) < Date.now()) return false
  return safeEqual(sig, sign(`${role}.${expires}`))
}

export function requireAdmin() {
  if (!isAdminRequest()) {
    throw new Error('Bu işlem için yönetici girişi gerekli.')
  }
}
