import './matura-mistakes.js';
import './wordset-import-core.js';
import pg from 'pg';
import crypto from 'crypto';
import { advanceVocabState, sanitizeVocabState, sanitizeWordSetKey, OWN_TIME_VOCAB_TEXT_MAX } from './own-time-vocab.js';
import { sanitizeTestPrepState } from './own-time-testprep.js';
import { OWN_TIME_PROFILE_LIMIT, OWN_TIME_DEFAULT_PROFILE_NAME, sanitizeOwnTimeProfileName, sanitizeOwnTimeAvatar, sanitizeOwnTimeProgress, ownTimeProgressSummary } from './own-time-profiles.js';

const { Pool } = pg;

let pool = null;

export function getPool() {
    if (!pool) {
        if (!process.env.DATABASE_URL) {
            throw new Error('DATABASE_URL is not set');
        }
        pool = new Pool({
            connectionString: process.env.DATABASE_URL,
            ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false },
        });
    }
    return pool;
}

export async function initDb() {
    const db = getPool();
    await db.query(`
        CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            google_id TEXT UNIQUE,
            email TEXT UNIQUE NOT NULL,
            name TEXT,
            picture TEXT,
            password_hash TEXT,
            access_source TEXT,
            access_until TIMESTAMPTZ,
            bmc_supporter_email TEXT,
            bmc_membership_id TEXT,
            visit_count INTEGER NOT NULL DEFAULT 0,
            last_visit_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);
    // Migrations for existing installs (Google-only → Google + email/password)
    await db.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS visit_count INTEGER NOT NULL DEFAULT 0`);
    await db.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS last_visit_at TIMESTAMPTZ`);
    await db.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT`);
    await db.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS matura_assess_last_at TIMESTAMPTZ`);
    await db.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS matura_assess_credits INTEGER NOT NULL DEFAULT 0`);
    await db.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS matura_assess_window_count INTEGER NOT NULL DEFAULT 0`);
    await db.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS worksheet_maker_credits INTEGER NOT NULL DEFAULT 0`);
    await db.query(`
        DO $$ BEGIN
            ALTER TABLE users ALTER COLUMN google_id DROP NOT NULL;
        EXCEPTION WHEN others THEN NULL;
        END $$;
    `);
    await db.query(`
        CREATE TABLE IF NOT EXISTS pending_bmc_payments (
            id SERIAL PRIMARY KEY,
            email TEXT NOT NULL,
            days INTEGER NOT NULL DEFAULT 7,
            membership_id TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);
    await db.query(`ALTER TABLE pending_bmc_payments ADD COLUMN IF NOT EXISTS matura_credits INTEGER NOT NULL DEFAULT 0`);
    await db.query(`ALTER TABLE pending_bmc_payments ADD COLUMN IF NOT EXISTS worksheet_credits INTEGER NOT NULL DEFAULT 0`);
    await db.query(`CREATE INDEX IF NOT EXISTS idx_pending_bmc_email ON pending_bmc_payments (LOWER(email))`);
    await db.query(`
        CREATE TABLE IF NOT EXISTS app_stats (
            key TEXT PRIMARY KEY,
            value BIGINT NOT NULL DEFAULT 0
        );
    `);
    await db.query(`
        INSERT INTO app_stats (key, value) VALUES ('site_visits', 0)
        ON CONFLICT (key) DO NOTHING
    `);
    await db.query(`
        CREATE TABLE IF NOT EXISTS session (
            sid VARCHAR NOT NULL COLLATE "default",
            sess JSON NOT NULL,
            expire TIMESTAMP(6) NOT NULL
        );
    `);
    await db.query(`
        DO $$ BEGIN
            ALTER TABLE session ADD CONSTRAINT session_pkey PRIMARY KEY (sid);
        EXCEPTION WHEN others THEN NULL;
        END $$;
    `);
    await db.query(`CREATE INDEX IF NOT EXISTS IDX_session_expire ON session (expire);`);

    await db.query(`
        CREATE TABLE IF NOT EXISTS analytics_page_visits (
            id SERIAL PRIMARY KEY,
            visitor_session_id TEXT NOT NULL,
            user_id INTEGER,
            page_key TEXT NOT NULL,
            started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            duration_ms INTEGER NOT NULL DEFAULT 0,
            ended_at TIMESTAMPTZ,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);
    await db.query(`CREATE INDEX IF NOT EXISTS idx_analytics_page_key ON analytics_page_visits (page_key)`);
    await db.query(`CREATE INDEX IF NOT EXISTS idx_analytics_started ON analytics_page_visits (started_at DESC)`);
    await db.query(`CREATE INDEX IF NOT EXISTS idx_analytics_visitor ON analytics_page_visits (visitor_session_id)`);

    // Word sets & progress tables
    await db.query(`
        CREATE TABLE IF NOT EXISTS word_sets (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            set_type TEXT NOT NULL DEFAULT 'vocab',
            test_direction TEXT NOT NULL DEFAULT 'def',
            item_count INTEGER NOT NULL DEFAULT 0,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);
    await db.query(`CREATE INDEX IF NOT EXISTS idx_word_sets_user ON word_sets (user_id)`);
    await db.query(`ALTER TABLE word_sets ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT ''`);
    await db.query(`ALTER TABLE word_sets ADD COLUMN IF NOT EXISTS class_name TEXT NOT NULL DEFAULT ''`);
    await db.query(`ALTER TABLE word_sets ADD COLUMN IF NOT EXISTS share_token TEXT`);
    await db.query(`CREATE INDEX IF NOT EXISTS idx_word_sets_user_cat ON word_sets (user_id, category)`);
    await db.query(`CREATE INDEX IF NOT EXISTS idx_word_sets_user_class ON word_sets (user_id, class_name)`);
    await db.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_word_sets_share_token ON word_sets (share_token) WHERE share_token IS NOT NULL`);

    await db.query(`
        CREATE TABLE IF NOT EXISTS word_set_items (
            id SERIAL PRIMARY KEY,
            set_id INTEGER NOT NULL REFERENCES word_sets(id) ON DELETE CASCADE,
            term TEXT NOT NULL,
            definition TEXT,
            position INTEGER NOT NULL DEFAULT 0
        );
    `);
    await db.query(`CREATE INDEX IF NOT EXISTS idx_word_set_items_set ON word_set_items (set_id)`);

    await db.query(`
        CREATE TABLE IF NOT EXISTS user_word_progress (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            word_set_item_id INTEGER NOT NULL REFERENCES word_set_items(id) ON DELETE CASCADE,
            status TEXT NOT NULL DEFAULT 'new',
            correct_count INTEGER NOT NULL DEFAULT 0,
            wrong_count INTEGER NOT NULL DEFAULT 0,
            last_seen_at TIMESTAMPTZ,
            mastered_at TIMESTAMPTZ,
            UNIQUE(user_id, word_set_item_id)
        );
    `);
    await db.query(`CREATE INDEX IF NOT EXISTS idx_uwp_user ON user_word_progress (user_id)`);

    await db.query(`
        CREATE TABLE IF NOT EXISTS user_game_sessions (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            game_key TEXT NOT NULL,
            word_set_id INTEGER REFERENCES word_sets(id) ON DELETE SET NULL,
            score INTEGER NOT NULL DEFAULT 0,
            points_earned INTEGER NOT NULL DEFAULT 0,
            duration_ms INTEGER NOT NULL DEFAULT 0,
            words_total INTEGER NOT NULL DEFAULT 0,
            words_mastered INTEGER NOT NULL DEFAULT 0,
            result JSONB,
            played_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);
    await db.query(`CREATE INDEX IF NOT EXISTS idx_ugs_user ON user_game_sessions (user_id)`);
    await db.query(`CREATE INDEX IF NOT EXISTS idx_ugs_game ON user_game_sessions (user_id, game_key)`);

    await db.query(`
        CREATE TABLE IF NOT EXISTS user_game_totals (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            game_key TEXT NOT NULL,
            sessions_count INTEGER NOT NULL DEFAULT 0,
            total_points INTEGER NOT NULL DEFAULT 0,
            best_score INTEGER NOT NULL DEFAULT 0,
            last_played_at TIMESTAMPTZ,
            UNIQUE(user_id, game_key)
        );
    `);
    await db.query(`CREATE INDEX IF NOT EXISTS idx_ugt_user ON user_game_totals (user_id)`);

    // Matura essay reviews — text + AI feedback only (never store uploaded images/PDFs)
    await db.query(`
        CREATE TABLE IF NOT EXISTS matura_essay_reviews (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            task_text TEXT NOT NULL DEFAULT '',
            essay_text TEXT NOT NULL DEFAULT '',
            total_score INTEGER NOT NULL DEFAULT 0,
            max_score INTEGER NOT NULL DEFAULT 13,
            review JSONB NOT NULL DEFAULT '{}'::jsonb,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);
    await db.query(`CREATE INDEX IF NOT EXISTS idx_matura_reviews_user ON matura_essay_reviews (user_id, created_at DESC)`);
    // One row per AI assessment run: lets the server grant 1 free "fixed transcription" recheck per original assessment.
    await db.query(`
        CREATE TABLE IF NOT EXISTS matura_assess_runs (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            essay_text TEXT NOT NULL DEFAULT '',
            root_id INTEGER,
            free_recheck_used BOOLEAN NOT NULL DEFAULT FALSE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);
    await db.query(`CREATE INDEX IF NOT EXISTS idx_matura_runs_user ON matura_assess_runs (user_id, id)`);

    // "Forgot password?" links — only a SHA-256 hash of each token is stored; single use, 1 hour expiry.
    await db.query(`
        CREATE TABLE IF NOT EXISTS password_reset_tokens (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            token_hash TEXT NOT NULL UNIQUE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            expires_at TIMESTAMPTZ NOT NULL,
            used_at TIMESTAMPTZ,
            request_ip TEXT
        );
    `);
    await db.query(`CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user ON password_reset_tokens (user_id)`);

    // In your own time — personalized practice coach profile + lesson history
    await db.query(`
        CREATE TABLE IF NOT EXISTS own_time_profiles (
            user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            age INTEGER,
            class_label TEXT NOT NULL DEFAULT '',
            cefr TEXT NOT NULL DEFAULT 'A2',
            interests JSONB NOT NULL DEFAULT '[]'::jsonb,
            task_prefs JSONB NOT NULL DEFAULT '[]'::jsonb,
            purpose TEXT NOT NULL DEFAULT '',
            intensity TEXT NOT NULL DEFAULT 'standard',
            instr_lang TEXT NOT NULL DEFAULT 'pl',
            topic TEXT NOT NULL DEFAULT '',
            vocab TEXT NOT NULL DEFAULT '',
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);
    await db.query(`
        CREATE TABLE IF NOT EXISTS own_time_lessons (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            lesson JSONB NOT NULL DEFAULT '{}'::jsonb,
            feedback JSONB NOT NULL DEFAULT '{}'::jsonb,
            duration_ms INTEGER NOT NULL DEFAULT 0,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);
    await db.query(`CREATE INDEX IF NOT EXISTS idx_own_time_lessons_user ON own_time_lessons (user_id, created_at DESC)`);
    // "Keep going" extra practice sets: one row per generated extra set (daily cap, Europe/Warsaw day).
    await db.query(`
        CREATE TABLE IF NOT EXISTS own_time_extra_log (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);
    await db.query(`CREATE INDEX IF NOT EXISTS idx_own_time_extra_log_user ON own_time_extra_log (user_id, created_at DESC)`);
    // Several named student profiles per account (each with its own history, daily lesson, extras and in-progress lesson).
    await db.query(`
        CREATE TABLE IF NOT EXISTS own_time_student_profiles (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            name TEXT NOT NULL DEFAULT '',
            is_active BOOLEAN NOT NULL DEFAULT FALSE,
            configured BOOLEAN NOT NULL DEFAULT TRUE,
            age INTEGER,
            class_label TEXT NOT NULL DEFAULT '',
            cefr TEXT NOT NULL DEFAULT 'A2',
            interests JSONB NOT NULL DEFAULT '[]'::jsonb,
            task_prefs JSONB NOT NULL DEFAULT '[]'::jsonb,
            purpose TEXT NOT NULL DEFAULT '',
            intensity TEXT NOT NULL DEFAULT 'standard',
            instr_lang TEXT NOT NULL DEFAULT 'pl',
            topic TEXT NOT NULL DEFAULT '',
            vocab TEXT NOT NULL DEFAULT '',
            progress JSONB,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);
    await db.query(`CREATE INDEX IF NOT EXISTS idx_own_time_student_profiles_user ON own_time_student_profiles (user_id, id)`);
    await db.query(`ALTER TABLE own_time_lessons ADD COLUMN IF NOT EXISTS profile_id INTEGER`);
    await db.query(`ALTER TABLE own_time_extra_log ADD COLUMN IF NOT EXISTS profile_id INTEGER`);
    await db.query(`ALTER TABLE own_time_student_profiles ADD COLUMN IF NOT EXISTS voice TEXT NOT NULL DEFAULT ''`);
    await db.query(`ALTER TABLE own_time_student_profiles ADD COLUMN IF NOT EXISTS avatar TEXT NOT NULL DEFAULT ''`);
    // Progress through an imported vocabulary list (indexes only): see own-time-vocab.js.
    await db.query(`ALTER TABLE own_time_student_profiles ADD COLUMN IF NOT EXISTS vocab_state JSONB`);
    // "Sprawdzian za X dni": test-prep plan state (own-time-testprep.js), per profile.
    await db.query(`ALTER TABLE own_time_student_profiles ADD COLUMN IF NOT EXISTS test_prep JSONB`);
    // Optional word-set key for In your own time: '' | numeric id | 'builtin:level'.
    await db.query(`ALTER TABLE own_time_student_profiles ADD COLUMN IF NOT EXISTS word_set_key TEXT NOT NULL DEFAULT ''`);
    await migrateOwnTimeProfiles(db);
}

/** Startup migration (idempotent): the old single profile becomes the user's default, active profile; old lessons/extras attach to it. */
export async function migrateOwnTimeProfiles(db = getPool()) {
    await db.query(`
        INSERT INTO own_time_student_profiles (user_id, name, is_active, configured, age, class_label, cefr, interests, task_prefs, purpose, intensity, instr_lang, topic, vocab, created_at, updated_at)
        SELECT p.user_id, '${OWN_TIME_DEFAULT_PROFILE_NAME}', TRUE, TRUE, p.age, p.class_label, p.cefr, p.interests, p.task_prefs, p.purpose, p.intensity, p.instr_lang, p.topic, p.vocab, p.updated_at, p.updated_at
        FROM own_time_profiles p
        WHERE NOT EXISTS (SELECT 1 FROM own_time_student_profiles s WHERE s.user_id = p.user_id)`);
    const attach = (table) => db.query(`
        UPDATE ${table} t SET profile_id = s.id
        FROM (SELECT DISTINCT ON (user_id) id, user_id FROM own_time_student_profiles ORDER BY user_id, is_active DESC, id) s
        WHERE t.profile_id IS NULL AND t.user_id = s.user_id`);
    await attach('own_time_lessons');
    await attach('own_time_extra_log');
}

/** Clear timed premium when the paid/admin period has ended (keeps access_until for history). */
export async function expireStaleAccess() {
    const db = getPool();
    await db.query(`
        UPDATE users
        SET access_source = NULL
        WHERE access_source IN ('bmc', 'admin')
          AND access_until IS NOT NULL
          AND access_until <= NOW()
    `);
}

export async function expireUserIfNeeded(user) {
    if (!user) return user;
    if (user.access_source !== 'bmc' && user.access_source !== 'admin') return user;
    if (!user.access_until) return user; // open-ended admin (or malformed BMC)
    if (new Date(user.access_until) > new Date()) return user;

    const db = getPool();
    const result = await db.query(
        `UPDATE users SET access_source = NULL WHERE id = $1 RETURNING *`,
        [user.id]
    );
    return result.rows[0] || user;
}

export async function upsertGoogleUser(profile) {
    const db = getPool();
    const googleId = profile.id;
    const email = (profile.emails?.[0]?.value || '').toLowerCase();
    const name = profile.displayName || email;
    const picture = profile.photos?.[0]?.value || null;

    if (!email) {
        throw new Error('Google account did not provide an email');
    }

    // Existing Google account
    const byGoogle = await db.query('SELECT * FROM users WHERE google_id = $1', [googleId]);
    if (byGoogle.rows[0]) {
        const result = await db.query(
            `UPDATE users SET email = $2, name = $3, picture = $4 WHERE google_id = $1 RETURNING *`,
            [googleId, email, name, picture]
        );
        return applyPendingBmcPayments(result.rows[0]);
    }

    // Link Google to an existing email/password account
    const byEmail = await db.query('SELECT * FROM users WHERE LOWER(email) = $1', [email]);
    if (byEmail.rows[0]) {
        if (byEmail.rows[0].google_id && byEmail.rows[0].google_id !== googleId) {
            throw new Error('This email is already linked to a different Google account');
        }
        const result = await db.query(
            `UPDATE users SET google_id = $1, name = COALESCE(NULLIF($2, ''), name), picture = COALESCE($3, picture)
             WHERE id = $4 RETURNING *`,
            [googleId, name, picture, byEmail.rows[0].id]
        );
        return applyPendingBmcPayments(result.rows[0]);
    }

    const result = await db.query(
        `INSERT INTO users (google_id, email, name, picture)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [googleId, email, name, picture]
    );
    return applyPendingBmcPayments(result.rows[0]);
}

export async function createLocalUser({ email, passwordHash, name }) {
    const db = getPool();
    const normalized = (email || '').toLowerCase().trim();
    if (!normalized) throw new Error('Email is required');
    if (!passwordHash) throw new Error('Password is required');

    const result = await db.query(
        `INSERT INTO users (email, password_hash, name, google_id)
         VALUES ($1, $2, $3, NULL)
         RETURNING *`,
        [normalized, passwordHash, name || normalized.split('@')[0]]
    );
    return applyPendingBmcPayments(result.rows[0]);
}

export async function getUserByEmail(email) {
    const db = getPool();
    const normalized = (email || '').toLowerCase().trim();
    if (!normalized) return null;
    const result = await db.query('SELECT * FROM users WHERE LOWER(email) = $1', [normalized]);
    return expireUserIfNeeded(result.rows[0] || null);
}

export async function getUserById(id) {
    const db = getPool();
    const result = await db.query('SELECT * FROM users WHERE id = $1', [id]);
    const user = await expireUserIfNeeded(result.rows[0] || null);
    if (!user) return null;
    return applyPendingBmcPayments(user);
}

export async function listUsers() {
    await expireStaleAccess();
    const db = getPool();
    const result = await db.query('SELECT * FROM users ORDER BY created_at DESC');
    return result.rows;
}

/**
 * Grant premium via admin Approve.
 * @param {number} id
 * @param {{ days?: number|null, accessUntil?: string|Date|null }} [opts]
 *   - omit days / accessUntil → open-ended (no auto-revoke)
 *   - days > 0 → revoke after that many days from now
 *   - accessUntil → absolute revoke timestamp
 */
export async function approveUser(id, { days = null, accessUntil = null } = {}) {
    const db = getPool();
    let until = null;
    if (accessUntil) {
        const d = new Date(accessUntil);
        if (Number.isNaN(d.getTime())) throw new Error('Invalid accessUntil date');
        if (d.getTime() <= Date.now()) throw new Error('Revoke time must be in the future');
        until = d;
    } else if (days != null && days !== '') {
        const n = Number(days);
        if (!Number.isFinite(n) || n <= 0) throw new Error('Days must be a positive number');
        until = new Date(Date.now() + n * 24 * 60 * 60 * 1000);
    }
    const result = await db.query(
        `UPDATE users SET access_source = 'admin', access_until = $2 WHERE id = $1 RETURNING *`,
        [id, until]
    );
    return result.rows[0] || null;
}

export async function revokeUser(id) {
    const db = getPool();
    const result = await db.query(
        `UPDATE users SET access_source = NULL, access_until = NULL, bmc_membership_id = NULL WHERE id = $1 RETURNING *`,
        [id]
    );
    return result.rows[0] || null;
}

/** Permanently delete a user account and cascade-owned data. Does not delete ADMIN_EMAIL. */
export async function deleteUser(id) {
    const db = getPool();
    const existing = await db.query('SELECT * FROM users WHERE id = $1', [id]);
    const user = existing.rows[0];
    if (!user) return null;
    if (isAdminEmail(user.email)) {
        throw new Error('Cannot delete the admin account.');
    }
    const email = (user.email || '').toLowerCase().trim();
    if (email) {
        await db.query(`DELETE FROM pending_bmc_payments WHERE LOWER(email) = $1`, [email]);
    }
    // Analytics has no FK — detach so rows stay for site stats without a dangling user id.
    await db.query(`UPDATE analytics_page_visits SET user_id = NULL WHERE user_id = $1`, [id]);
    const result = await db.query(`DELETE FROM users WHERE id = $1 RETURNING *`, [id]);
    return result.rows[0] || null;
}

async function queuePendingBmcPayment(email, {
    membershipId = null,
    days = 7,
    maturaCredits = 0,
    worksheetCredits = 0,
} = {}) {
    const db = getPool();
    const normalized = (email || '').toLowerCase().trim();
    const grantDays = Number.isFinite(Number(days)) && Number(days) > 0 ? Number(days) : 0;
    const credits = Math.max(0, Math.floor(Number(maturaCredits) || 0));
    const wmCredits = Math.max(0, Math.floor(Number(worksheetCredits) || 0));
    if (grantDays <= 0 && credits <= 0 && wmCredits <= 0) return;
    await db.query(
        `INSERT INTO pending_bmc_payments (email, days, membership_id, matura_credits, worksheet_credits)
         VALUES ($1, $2, $3, $4, $5)`,
        [normalized, grantDays || 0, membershipId, credits, wmCredits]
    );
}

/** Apply any BMC payments that arrived before the user registered. */
export async function applyPendingBmcPayments(user) {
    if (!user?.email) return user;
    const db = getPool();
    const normalized = user.email.toLowerCase().trim();
    const pending = await db.query(
        `SELECT * FROM pending_bmc_payments WHERE LOWER(email) = $1 ORDER BY created_at ASC`,
        [normalized]
    );
    if (!pending.rows.length) return user;

    let current = user;
    for (const row of pending.rows) {
        const credits = Math.max(0, Math.floor(Number(row.matura_credits) || 0));
        const worksheetCredits = Math.max(0, Math.floor(Number(row.worksheet_credits) || 0));
        const days = Math.max(0, Math.floor(Number(row.days) || 0));
        if (credits > 0) {
            current =
                (await grantMaturaAssessCreditsByEmail(normalized, {
                    credits,
                    membershipId: row.membership_id,
                    skipQueue: true,
                })) || current;
        }
        if (worksheetCredits > 0) {
            current =
                (await grantWorksheetMakerCreditsByEmail(normalized, {
                    credits: worksheetCredits,
                    membershipId: row.membership_id,
                    skipQueue: true,
                })) || current;
        }
        if (days > 0) {
            current =
                (await grantBmcAccessByEmail(normalized, {
                    membershipId: row.membership_id,
                    days,
                    skipQueue: true,
                })) || current;
        }
    }
    await db.query(`DELETE FROM pending_bmc_payments WHERE LOWER(email) = $1`, [normalized]);
    return current;
}

export async function grantBmcAccessByEmail(email, { membershipId = null, days = 7, skipQueue = false } = {}) {
    const db = getPool();
    const normalized = (email || '').toLowerCase().trim();
    if (!normalized) return null;

    const existing = await db.query('SELECT * FROM users WHERE LOWER(email) = $1', [normalized]);
    const user = existing.rows[0];
    if (!user) {
        if (!skipQueue) {
            await queuePendingBmcPayment(normalized, { membershipId, days });
        }
        return null;
    }

    // Manual admin Approve stays as-is — BMC must not overwrite it.
    if (user.access_source === 'admin') {
        return user;
    }

    const grantDays = Number.isFinite(Number(days)) && Number(days) > 0 ? Number(days) : 7;
    const now = Date.now();
    let base = now;
    if (user.access_source === 'bmc' && user.access_until) {
        const untilMs = new Date(user.access_until).getTime();
        if (untilMs > base) base = untilMs;
    }
    const accessUntil = new Date(base + grantDays * 24 * 60 * 60 * 1000);

    const result = await db.query(
        `UPDATE users SET
            access_source = 'bmc',
            access_until = $2,
            bmc_supporter_email = $1,
            bmc_membership_id = COALESCE($3, bmc_membership_id)
         WHERE LOWER(email) = $1
         RETURNING *`,
        [normalized, accessUntil, membershipId]
    );
    return result.rows[0] || null;
}

export async function revokeBmcAccessByEmail(email) {
    const db = getPool();
    const normalized = (email || '').toLowerCase().trim();
    const result = await db.query(
        `UPDATE users SET
            access_source = CASE WHEN access_source = 'admin' THEN 'admin' ELSE NULL END,
            access_until = CASE WHEN access_source = 'admin' THEN access_until ELSE NULL END,
            bmc_membership_id = CASE WHEN access_source = 'admin' THEN bmc_membership_id ELSE NULL END
         WHERE LOWER(email) = $1
         RETURNING *`,
        [normalized]
    );
    // Also clear pending grants on refund
    await db.query(`DELETE FROM pending_bmc_payments WHERE LOWER(email) = $1`, [normalized]);
    return result.rows[0] || null;
}

export function hasWritingAccess(user) {
    if (!user) return false;
    if (user.access_source === 'admin') {
        // Open-ended admin grant when access_until is null
        if (!user.access_until) return true;
        return new Date(user.access_until) > new Date();
    }
    if (user.access_source === 'bmc') {
        if (!user.access_until) return false; // timed BMC only — no open-ended BMC
        return new Date(user.access_until) > new Date();
    }
    return false;
}

/** active | expired | inactive */
export function getAccessStatus(user) {
    if (!user) return 'inactive';
    if (hasWritingAccess(user)) return 'active';
    if (user.access_until && new Date(user.access_until) <= new Date()) {
        return 'expired';
    }
    return 'inactive';
}

export async function recordSiteVisit() {
    const db = getPool();
    const result = await db.query(
        `UPDATE app_stats SET value = value + 1 WHERE key = 'site_visits' RETURNING value`
    );
    return Number(result.rows[0]?.value || 0);
}

export async function recordUserVisit(userId) {
    if (!userId) return null;
    const db = getPool();
    const result = await db.query(
        `UPDATE users
         SET visit_count = COALESCE(visit_count, 0) + 1,
             last_visit_at = NOW()
         WHERE id = $1
         RETURNING visit_count, last_visit_at`,
        [userId]
    );
    return result.rows[0] || null;
}

export async function getSiteVisitCount() {
    const db = getPool();
    const result = await db.query(`SELECT value FROM app_stats WHERE key = 'site_visits'`);
    return Number(result.rows[0]?.value || 0);
}

export function isAdminEmail(email) {
    const admin = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
    if (!admin || !email) return false;
    return email.toLowerCase().trim() === admin;
}

/**
 * Premium Matura criteria assessments: MATURA_ASSESS_FREE_PER_WINDOW free uses per 4-hour window,
 * or paid bonus credits. The window starts at the first free use (matura_assess_last_at);
 * matura_assess_window_count counts free uses inside it.
 */
export const MATURA_ASSESS_COOLDOWN_MS = 4 * 60 * 60 * 1000;
export const MATURA_ASSESS_FREE_PER_WINDOW = 2;
export const MATURA_ASSESS_PACK_CREDITS = 4;

/** Pure: free-slot state for a window start + count (legacy rows with count 0 inside a window count as 1 used). */
export function computeMaturaFreeWindow(lastAt, windowCount, nowMs = Date.now()) {
    const lastMs = lastAt ? new Date(lastAt).getTime() : 0;
    const inWindow = Boolean(lastMs) && !Number.isNaN(lastMs) && nowMs < lastMs + MATURA_ASSESS_COOLDOWN_MS;
    const used = inWindow
        ? Math.min(MATURA_ASSESS_FREE_PER_WINDOW, Math.max(1, Math.floor(Number(windowCount) || 0)))
        : 0;
    const freeRemaining = MATURA_ASSESS_FREE_PER_WINDOW - used;
    const windowEndsMs = inWindow ? lastMs + MATURA_ASSESS_COOLDOWN_MS : 0;
    return {
        inWindow,
        freeUsed: used,
        freeRemaining,
        freeLimit: MATURA_ASSESS_FREE_PER_WINDOW,
        retryAfterMs: freeRemaining > 0 || !inWindow ? 0 : Math.max(0, windowEndsMs - nowMs),
        windowEndsAt: inWindow ? new Date(windowEndsMs).toISOString() : null,
    };
}

export function getMaturaAssessCredits(user) {
    return Math.max(0, Math.floor(Number(user?.matura_assess_credits) || 0));
}

export function getMaturaAssessAvailability(user, { isAdmin = false } = {}) {
    if (!user) {
        return {
            limited: true,
            available: false,
            nextAvailableAt: null,
            retryAfterMs: 0,
            cooldownMs: MATURA_ASSESS_COOLDOWN_MS,
            freeLimit: MATURA_ASSESS_FREE_PER_WINDOW,
            freeRemaining: 0,
            creditsRemaining: 0,
            usingCredits: false,
        };
    }
    if (isAdmin || isAdminEmail(user.email)) {
        return {
            limited: false,
            available: true,
            nextAvailableAt: null,
            retryAfterMs: 0,
            cooldownMs: MATURA_ASSESS_COOLDOWN_MS,
            freeLimit: MATURA_ASSESS_FREE_PER_WINDOW,
            freeRemaining: MATURA_ASSESS_FREE_PER_WINDOW,
            creditsRemaining: getMaturaAssessCredits(user),
            usingCredits: false,
        };
    }

    const creditsRemaining = getMaturaAssessCredits(user);
    const win = computeMaturaFreeWindow(user.matura_assess_last_at, user.matura_assess_window_count);
    const retryAfterMs = win.retryAfterMs;
    const nextAvailableAt = retryAfterMs > 0 ? win.windowEndsAt : null;
    const cooldownOk = win.freeRemaining > 0;
    const usingCredits = !cooldownOk && creditsRemaining > 0;
    const available = cooldownOk || creditsRemaining > 0;

    return {
        limited: true,
        available,
        nextAvailableAt: available ? null : nextAvailableAt,
        retryAfterMs: available ? 0 : retryAfterMs,
        cooldownMs: MATURA_ASSESS_COOLDOWN_MS,
        freeLimit: MATURA_ASSESS_FREE_PER_WINDOW,
        freeUsed: win.freeUsed,
        freeRemaining: win.freeRemaining,
        windowEndsAt: win.windowEndsAt,
        creditsRemaining,
        usingCredits,
        // When blocked, still expose when free slot returns (for UI countdown + buy CTA)
        cooldownRetryAfterMs: retryAfterMs,
        cooldownNextAvailableAt: nextAvailableAt,
    };
}

/**
 * Record one Matura assessment use.
 * Prefers the free cooldown slot when available; otherwise burns a bonus credit.
 * When the last bonus credit is used, starts a fresh 4-hour cooldown.
 */
export async function recordMaturaAssessUsage(userId) {
    if (!userId) return null;
    const db = getPool();
    const client = await db.connect();
    try {
        await client.query('BEGIN');
        const locked = await client.query(
            `SELECT id, matura_assess_last_at, matura_assess_credits, matura_assess_window_count
             FROM users WHERE id = $1 FOR UPDATE`,
            [userId]
        );
        const row = locked.rows[0];
        if (!row) {
            await client.query('ROLLBACK');
            return null;
        }

        const credits = Math.max(0, Math.floor(Number(row.matura_assess_credits) || 0));
        const win = computeMaturaFreeWindow(row.matura_assess_last_at, row.matura_assess_window_count);
        const RET = 'RETURNING matura_assess_last_at, matura_assess_credits, matura_assess_window_count';

        let result;
        if (!win.inWindow) {
            // First free use opens a new 4-hour window.
            result = await client.query(
                `UPDATE users
                 SET matura_assess_last_at = NOW(), matura_assess_window_count = 1
                 WHERE id = $1
                 ${RET}`,
                [userId]
            );
        } else if (win.freeRemaining > 0) {
            // Another free use inside the same window (window start unchanged).
            result = await client.query(
                `UPDATE users
                 SET matura_assess_window_count = $2
                 WHERE id = $1
                 ${RET}`,
                [userId, win.freeUsed + 1]
            );
        } else if (credits > 0) {
            const nextCredits = credits - 1;
            result = await client.query(
                `UPDATE users
                 SET matura_assess_credits = $2,
                     matura_assess_last_at = CASE WHEN $2 = 0 THEN NOW() ELSE matura_assess_last_at END,
                     matura_assess_window_count = CASE WHEN $2 = 0 THEN $3 ELSE matura_assess_window_count END
                 WHERE id = $1
                 ${RET}`,
                [userId, nextCredits, MATURA_ASSESS_FREE_PER_WINDOW]
            );
        } else {
            await client.query('ROLLBACK');
            return null;
        }

        await client.query('COMMIT');
        return result.rows[0] || null;
    } catch (err) {
        try { await client.query('ROLLBACK'); } catch { /* ignore */ }
        throw err;
    } finally {
        client.release();
    }
}

export async function grantMaturaAssessCreditsByEmail(email, {
    credits = MATURA_ASSESS_PACK_CREDITS,
    membershipId = null,
    skipQueue = false,
} = {}) {
    const db = getPool();
    const normalized = (email || '').toLowerCase().trim();
    if (!normalized) return null;
    const add = Math.max(0, Math.floor(Number(credits) || 0));
    if (add <= 0) return null;

    const existing = await db.query('SELECT * FROM users WHERE LOWER(email) = $1', [normalized]);
    const user = existing.rows[0];
    if (!user) {
        if (!skipQueue) {
            await queuePendingBmcPayment(normalized, { membershipId, days: 0, maturaCredits: add });
        }
        return null;
    }

    const result = await db.query(
        `UPDATE users
         SET matura_assess_credits = COALESCE(matura_assess_credits, 0) + $2
         WHERE id = $1
         RETURNING *`,
        [user.id, add]
    );
    return result.rows[0] || null;
}

/** One BMC Extra purchase → one Worksheet Maker create. */
export const WORKSHEET_MAKER_PACK_CREDITS = 1;

export function getWorksheetMakerCredits(user) {
    return Math.max(0, Math.floor(Number(user?.worksheet_maker_credits) || 0));
}

export function getWorksheetMakerAvailability(user, { isAdmin = false } = {}) {
    if (isAdmin) {
        return {
            allowed: true,
            isAdmin: true,
            creditsRemaining: null,
            unlimited: true,
        };
    }
    if (!user) {
        return {
            allowed: false,
            isAdmin: false,
            creditsRemaining: 0,
            unlimited: false,
            reason: 'login_required',
        };
    }
    const creditsRemaining = getWorksheetMakerCredits(user);
    return {
        allowed: creditsRemaining > 0,
        isAdmin: false,
        creditsRemaining,
        unlimited: false,
        reason: creditsRemaining > 0 ? null : 'no_credits',
    };
}

export async function grantWorksheetMakerCreditsByEmail(email, {
    credits = WORKSHEET_MAKER_PACK_CREDITS,
    membershipId = null,
    skipQueue = false,
} = {}) {
    const db = getPool();
    const normalized = (email || '').toLowerCase().trim();
    if (!normalized) return null;
    const add = Math.max(0, Math.floor(Number(credits) || 0));
    if (add <= 0) return null;

    const existing = await db.query('SELECT * FROM users WHERE LOWER(email) = $1', [normalized]);
    const user = existing.rows[0];
    if (!user) {
        if (!skipQueue) {
            await queuePendingBmcPayment(normalized, { membershipId, days: 0, worksheetCredits: add });
        }
        return null;
    }

    const result = await db.query(
        `UPDATE users
         SET worksheet_maker_credits = COALESCE(worksheet_maker_credits, 0) + $2
         WHERE id = $1
         RETURNING *`,
        [user.id, add]
    );
    return result.rows[0] || null;
}

/** Consume one Worksheet Maker credit. Returns updated user row, or null if none left. */
export async function consumeWorksheetMakerCredit(userId) {
    const db = getPool();
    const id = Number(userId);
    if (!Number.isFinite(id) || id <= 0) return null;
    const result = await db.query(
        `UPDATE users
         SET worksheet_maker_credits = worksheet_maker_credits - 1
         WHERE id = $1 AND COALESCE(worksheet_maker_credits, 0) > 0
         RETURNING *`,
        [id]
    );
    return result.rows[0] || null;
}

export function publicUser(user) {
    if (!user) return null;
    return {
        id: user.id,
        email: user.email,
        name: user.name,
        picture: user.picture,
        hasPassword: Boolean(user.password_hash),
        hasGoogle: Boolean(user.google_id),
        accessSource: user.access_source,
        accessUntil: user.access_until,
        visitCount: Number(user.visit_count || 0),
        lastVisitAt: user.last_visit_at || null,
        status: getAccessStatus(user),
    };
}

/** Allowed analytics page keys (screens + home sections). */
export const ANALYTICS_PAGE_KEYS = new Set([
    'home',
    'setup',
    'flashcard',
    'bomb',
    'grid',
    'frank',
    'trans',
    'devil',
    'bloat',
    'tight',
    'vocab',
    'odyssey',
    'mission',
    'penalty-match',
    'wordpost',
    'hallway',
    'pe-boring',
    'pe-detail',
    'pe-link',
    'pe-exam',
    'pe-e8-gaps',
    'adv-gaps',
    'pe-dictation',
    'pe-colour',
    'pe-line',
    'section:cat-vocab',
    'section:cat-team',
    'section:cat-writing',
    'section:cat-worksheets',
    'section:cat-live',
    'section:primary-english',
]);

const SETUP_PREFIX = 'setup:';

export function normalizeAnalyticsPageKey(raw) {
    const key = String(raw || '').trim().toLowerCase();
    if (!key || key.length > 64) return null;
    if (ANALYTICS_PAGE_KEYS.has(key)) return key;
    if (key.startsWith(SETUP_PREFIX)) {
        const game = key.slice(SETUP_PREFIX.length);
        if (ANALYTICS_PAGE_KEYS.has(game) && game !== 'home' && game !== 'setup' && !game.startsWith('section:')) {
            return `${SETUP_PREFIX}${game}`;
        }
    }
    return null;
}

export async function startAnalyticsVisit({ visitorSessionId, userId = null, pageKey }) {
    const page = normalizeAnalyticsPageKey(pageKey);
    const sid = String(visitorSessionId || '').trim().slice(0, 80);
    if (!page || !sid) return null;

    const db = getPool();
    const result = await db.query(
        `INSERT INTO analytics_page_visits (visitor_session_id, user_id, page_key)
         VALUES ($1, $2, $3)
         RETURNING id, page_key, started_at, duration_ms`,
        [sid, userId || null, page]
    );
    return result.rows[0] || null;
}

export async function updateAnalyticsDwell({ visitId, visitorSessionId, durationMs }) {
    const id = Number(visitId);
    const sid = String(visitorSessionId || '').trim().slice(0, 80);
    const ms = Math.max(0, Math.min(Number(durationMs) || 0, 24 * 60 * 60 * 1000));
    if (!Number.isFinite(id) || id <= 0 || !sid) return null;

    const db = getPool();
    const result = await db.query(
        `UPDATE analytics_page_visits
         SET duration_ms = GREATEST(duration_ms, $3),
             updated_at = NOW()
         WHERE id = $1 AND visitor_session_id = $2
         RETURNING id, page_key, duration_ms`,
        [id, sid, ms]
    );
    return result.rows[0] || null;
}

export async function endAnalyticsVisit({ visitId, visitorSessionId, durationMs }) {
    const id = Number(visitId);
    const sid = String(visitorSessionId || '').trim().slice(0, 80);
    const ms = Math.max(0, Math.min(Number(durationMs) || 0, 24 * 60 * 60 * 1000));
    if (!Number.isFinite(id) || id <= 0 || !sid) return null;

    const db = getPool();
    const result = await db.query(
        `UPDATE analytics_page_visits
         SET duration_ms = GREATEST(duration_ms, $3),
             ended_at = NOW(),
             updated_at = NOW()
         WHERE id = $1 AND visitor_session_id = $2
         RETURNING id, page_key, duration_ms, ended_at`,
        [id, sid, ms]
    );
    return result.rows[0] || null;
}

// ==========================================
// WORD SETS CRUD
// ==========================================

export async function createWordSet(userId, { name, setType = 'vocab', testDirection = 'def', items = [], category = '', className = '' }) {
    const db = getPool();
    const trimName = (name || '').trim().slice(0, 80);
    if (!trimName) throw new Error('Set name is required');
    if (items.length > 500) throw new Error('Max 500 items per set');
    const cat = String(category || '').trim().slice(0, 80);
    const cls = String(className || '').trim().slice(0, 80);

    const setResult = await db.query(
        `INSERT INTO word_sets (user_id, name, set_type, test_direction, item_count, category, class_name)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
        [userId, trimName, setType === 'pe_terms' ? 'pe_terms' : 'vocab', testDirection === 'term' ? 'term' : 'def', items.length, cat, cls]
    );
    const ws = setResult.rows[0];

    for (let i = 0; i < items.length; i++) {
        const term = (items[i].term || '').trim().slice(0, 200);
        const def = (items[i].definition || items[i].def || '').trim().slice(0, 500) || null;
        if (!term) continue;
        await db.query(
            `INSERT INTO word_set_items (set_id, term, definition, position) VALUES ($1, $2, $3, $4)`,
            [ws.id, term, def, i]
        );
    }
    return ws;
}

export async function listWordSets(userId) {
    const db = getPool();
    const result = await db.query(
        `SELECT ws.*,
            COALESCE(
                (SELECT COUNT(*) FILTER (WHERE uwp.status = 'mastered')
                 FROM word_set_items wsi
                 LEFT JOIN user_word_progress uwp ON uwp.word_set_item_id = wsi.id AND uwp.user_id = ws.user_id
                 WHERE wsi.set_id = ws.id), 0
            )::int AS mastered_count
         FROM word_sets ws
         WHERE ws.user_id = $1
         ORDER BY ws.updated_at DESC`,
        [userId]
    );
    return result.rows;
}

export async function getWordSet(setId, userId) {
    const db = getPool();
    const setResult = await db.query('SELECT * FROM word_sets WHERE id = $1 AND user_id = $2', [setId, userId]);
    const ws = setResult.rows[0];
    if (!ws) return null;

    const itemsResult = await db.query(
        `SELECT wsi.*, uwp.status AS progress_status, uwp.correct_count, uwp.wrong_count, uwp.mastered_at
         FROM word_set_items wsi
         LEFT JOIN user_word_progress uwp ON uwp.word_set_item_id = wsi.id AND uwp.user_id = $2
         WHERE wsi.set_id = $1
         ORDER BY wsi.position`,
        [setId, userId]
    );
    return { ...ws, items: itemsResult.rows };
}

export async function updateWordSet(setId, userId, { name, testDirection, items, category, className }) {
    const db = getPool();
    const client = await db.connect();
    try {
        await client.query('BEGIN');
        const existing = await client.query(
            'SELECT * FROM word_sets WHERE id = $1 AND user_id = $2 FOR UPDATE',
            [setId, userId]
        );
        if (!existing.rows[0]) {
            await client.query('ROLLBACK');
            return null;
        }

        const updates = [];
        const vals = [];
        let idx = 1;
        if (name !== undefined) {
            const trimName = (name || '').trim().slice(0, 80);
            if (!trimName) throw new Error('Set name is required');
            updates.push(`name = $${idx++}`);
            vals.push(trimName);
        }
        if (testDirection !== undefined) {
            updates.push(`test_direction = $${idx++}`);
            vals.push(testDirection === 'term' ? 'term' : 'def');
        }
        if (category !== undefined) {
            updates.push(`category = $${idx++}`);
            vals.push(String(category || '').trim().slice(0, 80));
        }
        if (className !== undefined) {
            updates.push(`class_name = $${idx++}`);
            vals.push(String(className || '').trim().slice(0, 80));
        }

        if (items !== undefined) {
            if (!Array.isArray(items)) throw new Error('Items must be a list');
            const cleaned = [];
            for (const item of items) {
                const term = (item.term || '').trim().slice(0, 200);
                const definition = (item.definition || item.def || '').trim().slice(0, 500) || null;
                if (!term) continue;
                cleaned.push({
                    id: Number(item.id) > 0 ? Number(item.id) : null,
                    term,
                    definition
                });
            }
            if (cleaned.length < 1) throw new Error('At least 1 item required');
            if (cleaned.length > WORD_SET_ITEM_CAP) throw new Error('Max 500 items per set');

            const current = await client.query(
                'SELECT id, term FROM word_set_items WHERE set_id = $1',
                [setId]
            );
            const byId = new Map(current.rows.map((row) => [row.id, row]));
            const byTerm = new Map();
            for (const row of current.rows) {
                const key = String(row.term || '').toLowerCase();
                if (!byTerm.has(key)) byTerm.set(key, row);
            }

            const kept = new Set();
            let pos = 0;
            for (const item of cleaned) {
                let row = item.id && byId.has(item.id) ? byId.get(item.id) : null;
                if (!row) {
                    const cand = byTerm.get(item.term.toLowerCase());
                    if (cand && !kept.has(cand.id)) row = cand;
                }
                if (row && !kept.has(row.id)) {
                    await client.query(
                        'UPDATE word_set_items SET term = $1, definition = $2, position = $3 WHERE id = $4 AND set_id = $5',
                        [item.term, item.definition, pos, row.id, setId]
                    );
                    kept.add(row.id);
                } else {
                    const ins = await client.query(
                        `INSERT INTO word_set_items (set_id, term, definition, position)
                         VALUES ($1, $2, $3, $4) RETURNING id`,
                        [setId, item.term, item.definition, pos]
                    );
                    kept.add(ins.rows[0].id);
                }
                pos += 1;
            }

            const toDelete = current.rows.filter((row) => !kept.has(row.id)).map((row) => row.id);
            if (toDelete.length) {
                await client.query(
                    'DELETE FROM word_set_items WHERE set_id = $1 AND id = ANY($2::int[])',
                    [setId, toDelete]
                );
            }

            updates.push(`item_count = $${idx++}`);
            vals.push(pos);
        }

        updates.push('updated_at = NOW()');
        vals.push(setId, userId);
        const result = await client.query(
            `UPDATE word_sets SET ${updates.join(', ')} WHERE id = $${idx++} AND user_id = $${idx} RETURNING *`,
            vals
        );
        await client.query('COMMIT');
        return result.rows[0] || null;
    } catch (err) {
        try { await client.query('ROLLBACK'); } catch { /* ignore */ }
        throw err;
    } finally {
        client.release();
    }
}

export async function deleteWordSet(setId, userId) {
    const db = getPool();
    const result = await db.query('DELETE FROM word_sets WHERE id = $1 AND user_id = $2 RETURNING id', [setId, userId]);
    return result.rowCount > 0;
}

const WORD_SET_ITEM_CAP = 500;

/**
 * Find or create a named set for this user, then add items that are not
 * already in it (matched on term, case-insensitive). Existing terms keep
 * their row so flashcard progress is not wiped. New formal equivalents are
 * appended to the definition with " / ".
 */
export async function appendWordSetItems(userId, { name, items = [], setType = 'vocab', testDirection = 'def' }) {
    const db = getPool();
    const trimName = (name || '').trim().slice(0, 80);
    if (!trimName) throw new Error('Set name is required');
    if (!Array.isArray(items) || items.length < 1) throw new Error('At least 1 item required');
    if (items.length > WORD_SET_ITEM_CAP) throw new Error('Max 500 items per set');

    const incoming = [];
    const seenIn = new Set();
    for (const item of items) {
        const term = (item.term || '').trim().slice(0, 200);
        const definition = (item.definition || item.def || '').trim().slice(0, 500);
        if (!term) continue;
        const key = term.toLowerCase();
        if (seenIn.has(key)) continue;
        seenIn.add(key);
        incoming.push({ term, definition });
    }
    if (!incoming.length) throw new Error('At least 1 item required');

    let ws = (await db.query(
        'SELECT * FROM word_sets WHERE user_id = $1 AND LOWER(name) = LOWER($2)',
        [userId, trimName]
    )).rows[0];

    if (!ws) {
        const created = await createWordSet(userId, {
            name: trimName,
            setType,
            testDirection,
            items: incoming
        });
        return { set: created, added: incoming.length, itemCount: incoming.length };
    }

    const existing = await db.query(
        'SELECT id, term, definition, position FROM word_set_items WHERE set_id = $1 ORDER BY position',
        [ws.id]
    );
    const byTerm = new Map();
    let maxPos = -1;
    for (const row of existing.rows) {
        byTerm.set(String(row.term || '').toLowerCase(), row);
        if (row.position > maxPos) maxPos = row.position;
    }

    let added = 0;
    let count = existing.rows.length;

    for (const item of incoming) {
        const key = item.term.toLowerCase();
        const prev = byTerm.get(key);
        if (prev) {
            const oldDef = (prev.definition || '').trim();
            const neu = item.definition;
            if (neu && oldDef && !oldDef.toLowerCase().includes(neu.toLowerCase())) {
                const merged = (oldDef + ' / ' + neu).slice(0, 500);
                await db.query('UPDATE word_set_items SET definition = $1 WHERE id = $2', [merged, prev.id]);
                prev.definition = merged;
            } else if (neu && !oldDef) {
                await db.query('UPDATE word_set_items SET definition = $1 WHERE id = $2', [neu, prev.id]);
                prev.definition = neu;
            }
            continue;
        }
        if (count >= WORD_SET_ITEM_CAP) continue;
        maxPos += 1;
        count += 1;
        added += 1;
        const ins = await db.query(
            `INSERT INTO word_set_items (set_id, term, definition, position)
             VALUES ($1, $2, $3, $4) RETURNING id, term, definition, position`,
            [ws.id, item.term, item.definition || null, maxPos]
        );
        byTerm.set(key, ins.rows[0]);
    }

    const updated = await db.query(
        `UPDATE word_sets SET item_count = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
        [count, ws.id]
    );
    return { set: updated.rows[0], added, itemCount: count };
}

/**
 * Append reviewed import cards to an owned set (by id) as consecutive cards after the
 * current last card. Terms already in the set are skipped and reported, never merged.
 * Returns null when the set does not exist or belongs to someone else.
 */
export async function appendItemsToWordSet(setId, userId, items = []) {
    const { planAppend } = globalThis.WordSetImportCore;
    const db = getPool();
    const client = await db.connect();
    try {
        await client.query('BEGIN');
        const ws = (await client.query(
            'SELECT * FROM word_sets WHERE id = $1 AND user_id = $2 FOR UPDATE',
            [setId, userId]
        )).rows[0];
        if (!ws) { await client.query('ROLLBACK'); return null; }
        const existing = await client.query('SELECT term, position FROM word_set_items WHERE set_id = $1', [setId]);
        const plan = planAppend(existing.rows, items, WORD_SET_ITEM_CAP);
        const added = [];
        for (const it of plan.toInsert) {
            const ins = await client.query(
                `INSERT INTO word_set_items (set_id, term, definition, position)
                 VALUES ($1, $2, $3, $4) RETURNING id, term, definition, position`,
                [setId, it.term, it.definition, it.position]
            );
            added.push(ins.rows[0]);
        }
        const updated = await client.query(
            'UPDATE word_sets SET item_count = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
            [plan.itemCount, setId]
        );
        await client.query('COMMIT');
        return { set: updated.rows[0], added, skipped: plan.skipped, itemCount: plan.itemCount };
    } catch (err) {
        try { await client.query('ROLLBACK'); } catch { /* ignore */ }
        throw err;
    } finally {
        client.release();
    }
}

export async function loadWordSetForGame(setId, userId) {
    const db = getPool();
    const ws = await db.query('SELECT * FROM word_sets WHERE id = $1 AND user_id = $2', [setId, userId]);
    if (!ws.rows[0]) return null;
    const items = await db.query(
        'SELECT term, definition FROM word_set_items WHERE set_id = $1 ORDER BY position', [setId]
    );
    return { set: ws.rows[0], items: items.rows };
}

function newShareToken() {
    return crypto.randomBytes(18).toString('base64url');
}

/** Enable or refresh a share link for a set owned by userId. */
export async function enableWordSetShare(setId, userId, { rotate = false } = {}) {
    const db = getPool();
    const existing = await db.query(
        'SELECT id, share_token FROM word_sets WHERE id = $1 AND user_id = $2',
        [setId, userId]
    );
    const row = existing.rows[0];
    if (!row) return null;
    if (row.share_token && !rotate) {
        return row;
    }
    for (let attempt = 0; attempt < 5; attempt++) {
        const token = newShareToken();
        try {
            const result = await db.query(
                `UPDATE word_sets
                 SET share_token = $1, updated_at = NOW()
                 WHERE id = $2 AND user_id = $3
                 RETURNING id, name, share_token, item_count`,
                [token, setId, userId]
            );
            return result.rows[0] || null;
        } catch (err) {
            if (err?.code === '23505') continue; // unique collision — retry
            throw err;
        }
    }
    throw new Error('Could not create a unique share link');
}

export async function revokeWordSetShare(setId, userId) {
    const db = getPool();
    const result = await db.query(
        `UPDATE word_sets
         SET share_token = NULL, updated_at = NOW()
         WHERE id = $1 AND user_id = $2
         RETURNING id, name, share_token`,
        [setId, userId]
    );
    return result.rows[0] || null;
}

/** Public read of a shared set — no owner id or progress. */
export async function getSharedWordSetByToken(token) {
    const normalized = String(token || '').trim();
    if (!normalized || normalized.length > 80) return null;
    const db = getPool();
    const setResult = await db.query(
        `SELECT id, name, item_count, test_direction, set_type
         FROM word_sets
         WHERE share_token = $1`,
        [normalized]
    );
    const ws = setResult.rows[0];
    if (!ws) return null;
    const items = await db.query(
        'SELECT term, definition FROM word_set_items WHERE set_id = $1 ORDER BY position',
        [ws.id]
    );
    return {
        name: ws.name,
        itemCount: Number(ws.item_count || items.rows.length),
        testDirection: ws.test_direction,
        setType: ws.set_type,
        items: items.rows.map((r) => ({
            term: r.term,
            definition: r.definition || '',
        })),
    };
}

// ==========================================
// GAME PROGRESS
// ==========================================

const VALID_GAME_KEYS = new Set([
    'flashcards', 'memory_flip', 'word_repair', 'speed_match', 'bomb', 'grid', 'odyssey', 'mission', 'auction', 'penalty_match', 'live_host',
    'pe_boring', 'pe_detail', 'pe_link', 'pe_exam', 'pe_e8_gaps', 'pe_dictation', 'pe_colour', 'pe_line', 'pe_topic',
    'frank', 'trans', 'devil', 'bloat', 'tight', 'vocab_upgrade', 'matura', 'adv_gaps', 'own_time',
]);

export async function recordGameSession(userId, { gameKey, wordSetId, score = 0, pointsEarned = 0, durationMs = 0, wordsTotal = 0, wordsMastered = 0, result = null }) {
    if (!VALID_GAME_KEYS.has(gameKey)) throw new Error('Invalid game key');
    const db = getPool();

    await db.query(
        `INSERT INTO user_game_sessions (user_id, game_key, word_set_id, score, points_earned, duration_ms, words_total, words_mastered, result)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [userId, gameKey, wordSetId || null, score, pointsEarned, Math.min(durationMs, 86400000), wordsTotal, wordsMastered, result ? JSON.stringify(result) : null]
    );

    await db.query(
        `INSERT INTO user_game_totals (user_id, game_key, sessions_count, total_points, best_score, last_played_at)
         VALUES ($1, $2, 1, $3, $4, NOW())
         ON CONFLICT (user_id, game_key)
         DO UPDATE SET
            sessions_count = user_game_totals.sessions_count + 1,
            total_points = user_game_totals.total_points + EXCLUDED.total_points,
            best_score = GREATEST(user_game_totals.best_score, EXCLUDED.best_score),
            last_played_at = NOW()`,
        [userId, gameKey, pointsEarned, score]
    );
}

export async function updateWordProgress(userId, updates) {
    const db = getPool();
    for (const u of updates) {
        const { wordSetItemId, correct } = u;
        if (!wordSetItemId) continue;
        const status = correct ? 'mastered' : 'learning';
        await db.query(
            `INSERT INTO user_word_progress (user_id, word_set_item_id, status, correct_count, wrong_count, last_seen_at, mastered_at)
             VALUES ($1, $2, $3, $4, $5, NOW(), $6)
             ON CONFLICT (user_id, word_set_item_id)
             DO UPDATE SET
                status = CASE WHEN $7 THEN 'mastered' ELSE
                    CASE WHEN user_word_progress.status = 'mastered' THEN 'mastered' ELSE 'learning' END
                END,
                correct_count = user_word_progress.correct_count + $4,
                wrong_count = user_word_progress.wrong_count + $5,
                last_seen_at = NOW(),
                mastered_at = CASE WHEN $7 AND user_word_progress.mastered_at IS NULL THEN NOW() ELSE user_word_progress.mastered_at END`,
            [userId, wordSetItemId, status, correct ? 1 : 0, correct ? 0 : 1, correct ? new Date() : null, correct]
        );
    }
}

export async function getProgressSummary(userId) {
    const db = getPool();
    const totals = await db.query(
        `SELECT game_key, sessions_count, total_points, best_score, last_played_at
         FROM user_game_totals WHERE user_id = $1 ORDER BY last_played_at DESC`, [userId]
    );
    const sets = await db.query(
        `SELECT ws.id, ws.name, ws.item_count, ws.set_type,
            COUNT(uwp.id) FILTER (WHERE uwp.status = 'mastered')::int AS mastered,
            COUNT(uwp.id) FILTER (WHERE uwp.status = 'learning')::int AS learning
         FROM word_sets ws
         LEFT JOIN word_set_items wsi ON wsi.set_id = ws.id
         LEFT JOIN user_word_progress uwp ON uwp.word_set_item_id = wsi.id AND uwp.user_id = $1
         WHERE ws.user_id = $1
         GROUP BY ws.id ORDER BY ws.updated_at DESC`, [userId]
    );
    const recentSessions = await db.query(
        `SELECT game_key, score, points_earned, played_at
         FROM user_game_sessions WHERE user_id = $1
         ORDER BY played_at DESC LIMIT 20`, [userId]
    );
    const maturaProgress = await getMaturaProgressSummary(userId);
    return {
        gameTotals: totals.rows,
        wordSets: sets.rows,
        recentSessions: recentSessions.rows,
        maturaProgress,
    };
}

const sanitizeMaturaMistakes = (list) => globalThis.MaturaMistakes.sanitizeMistakes(list);

/** Strip anything that looks like file/binary payload before persisting a Matura review. */
export function sanitizeMaturaReviewPayload(raw = {}) {
    const review = raw.review && typeof raw.review === 'object' ? raw.review : raw;
    const clean = {
        totalScore: Number(review.totalScore ?? raw.totalScore ?? 0) || 0,
        maxScore: Number(review.maxScore ?? raw.maxScore ?? 13) || 13,
        overallComment: review.overallComment ?? null,
        criteria: Array.isArray(review.criteria) ? review.criteria : [],
        strengths: review.strengths ?? [],
        improvements: review.improvements ?? [],
        conciseness: Array.isArray(review.conciseness)
            ? review.conciseness.map((s) => String(s || '').trim()).filter(Boolean)
            : [],
        markedTranscript: typeof review.markedTranscript === 'string' ? review.markedTranscript : '',
        mistakes: sanitizeMaturaMistakes(review.mistakes),
        assessmentId: Number.isInteger(Number(review.assessmentId)) && Number(review.assessmentId) > 0 ? Number(review.assessmentId) : null,
        transcribedEssay: typeof review.transcribedEssay === 'string'
            ? review.transcribedEssay
            : (typeof raw.essayText === 'string' ? raw.essayText : ''),
    };
    // Hard reject any accidental image/data-url fields
    delete clean.images;
    delete clean.image;
    delete clean.pdf;
    delete clean.files;
    delete clean.dataUrl;
    return clean;
}

export async function saveMaturaEssayReview(userId, { taskText = '', essayText = '', totalScore = 0, maxScore = 13, review }) {
    const db = getPool();
    const cleanReview = sanitizeMaturaReviewPayload({ ...review, totalScore, maxScore, essayText });
    const score = Number(cleanReview.totalScore) || 0;
    const max = Number(cleanReview.maxScore) || 13;
    const task = String(taskText || '').slice(0, 20000);
    const essay = String(essayText || cleanReview.transcribedEssay || '').slice(0, 100000);

    const result = await db.query(
        `INSERT INTO matura_essay_reviews (user_id, task_text, essay_text, total_score, max_score, review)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb)
         RETURNING id, total_score, max_score, created_at`,
        [userId, task, essay, score, max, JSON.stringify(cleanReview)]
    );
    return result.rows[0];
}

/** Replace a saved review in place (used after a transcription-fix recheck). Returns null if not the user's. */
export async function updateMaturaEssayReview(userId, id, { taskText = '', essayText = '', totalScore = 0, maxScore = 13, review }) {
    const db = getPool();
    const cleanReview = sanitizeMaturaReviewPayload({ ...review, totalScore, maxScore, essayText });
    const result = await db.query(
        `UPDATE matura_essay_reviews
         SET task_text = $3, essay_text = $4, total_score = $5, max_score = $6, review = $7::jsonb
         WHERE user_id = $1 AND id = $2
         RETURNING id, total_score, max_score, created_at`,
        [
            userId, Number(id) || 0, String(taskText || '').slice(0, 20000),
            String(essayText || cleanReview.transcribedEssay || '').slice(0, 100000),
            Number(cleanReview.totalScore) || 0, Number(cleanReview.maxScore) || 13, JSON.stringify(cleanReview),
        ]
    );
    return result.rows[0] || null;
}

/* ---- Matura assessment runs + free transcription-fix recheck ---- */
export async function recordMaturaAssessRun(userId, { essayText = '', rootId = null } = {}) {
    const db = getPool();
    const r = await db.query(
        `INSERT INTO matura_assess_runs (user_id, essay_text, root_id) VALUES ($1, $2, $3) RETURNING id`,
        [userId, String(essayText || '').slice(0, 100000), rootId ? Number(rootId) : null]
    );
    return r.rows[0]?.id ?? null;
}

export async function getMaturaAssessRun(userId, id) {
    const n = Number(id);
    if (!userId || !Number.isInteger(n) || n <= 0) return null;
    const db = getPool();
    const r = await db.query(
        `SELECT id, user_id, essay_text, root_id, free_recheck_used FROM matura_assess_runs WHERE user_id = $1 AND id = $2`,
        [userId, n]
    );
    return r.rows[0] || null;
}

/** Atomically use the single free recheck of an original assessment. True if this call got it. */
export async function claimMaturaFreeRecheck(userId, rootId) {
    const db = getPool();
    const r = await db.query(
        `UPDATE matura_assess_runs SET free_recheck_used = TRUE
         WHERE user_id = $1 AND id = $2 AND free_recheck_used = FALSE RETURNING id`,
        [userId, Number(rootId) || 0]
    );
    return r.rowCount > 0;
}

/** Give the free recheck back (the AI call failed). */
export async function releaseMaturaFreeRecheck(userId, rootId) {
    const db = getPool();
    await db.query(
        `UPDATE matura_assess_runs SET free_recheck_used = FALSE WHERE user_id = $1 AND id = $2`,
        [userId, Number(rootId) || 0]
    );
}

/**
 * Pure: is a recheck of `run` with `editedText` eligible for the free recheck?
 * `root` is the original assessment row (run itself when run.root_id is null).
 */
export function planMaturaRecheck({ run, root, editedText }) {
    if (!run || !root) return { eligible: false, reason: 'unknown_assessment', rootId: null, similarity: 0 };
    const fix = globalThis.MaturaMistakes.checkTranscriptionFix(run.essay_text, editedText);
    if (!fix.ok) return { eligible: false, reason: fix.reason, rootId: root.id, similarity: fix.similarity };
    if (root.free_recheck_used) return { eligible: false, reason: 'already_used', rootId: root.id, similarity: fix.similarity };
    return { eligible: true, reason: 'ok', rootId: root.id, similarity: fix.similarity };
}

export async function listMaturaEssayReviews(userId, { limit = 50 } = {}) {
    const db = getPool();
    const lim = Math.max(1, Math.min(Number(limit) || 50, 100));
    const result = await db.query(
        `SELECT id, total_score, max_score, created_at,
                LEFT(task_text, 160) AS task_preview,
                LEFT(essay_text, 120) AS essay_preview
         FROM matura_essay_reviews
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT $2`,
        [userId, lim]
    );
    return result.rows;
}

export async function getMaturaEssayReview(userId, reviewId) {
    const db = getPool();
    const result = await db.query(
        `SELECT id, task_text, essay_text, total_score, max_score, review, created_at
         FROM matura_essay_reviews
         WHERE user_id = $1 AND id = $2`,
        [userId, reviewId]
    );
    return result.rows[0] || null;
}

export async function deleteMaturaEssayReview(userId, reviewId) {
    const db = getPool();
    const result = await db.query(
        `DELETE FROM matura_essay_reviews WHERE user_id = $1 AND id = $2 RETURNING id`,
        [userId, reviewId]
    );
    return result.rows[0] || null;
}

export async function getMaturaProgressSummary(userId) {
    const db = getPool();
    const series = await db.query(
        `SELECT id, total_score, max_score, created_at
         FROM matura_essay_reviews
         WHERE user_id = $1
         ORDER BY created_at ASC
         LIMIT 100`,
        [userId]
    );
    const rows = series.rows;
    if (!rows.length) {
        return { count: 0, bestScore: 0, averageScore: 0, latestScore: null, previousScore: null, delta: null, series: [] };
    }
    const scores = rows.map(r => Number(r.total_score) || 0);
    const bestScore = Math.max(...scores);
    const averageScore = Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
    const latestScore = scores[scores.length - 1];
    const previousScore = scores.length > 1 ? scores[scores.length - 2] : null;
    const delta = previousScore == null ? null : latestScore - previousScore;
    return {
        count: rows.length,
        bestScore,
        averageScore,
        latestScore,
        previousScore,
        delta,
        series: rows.map(r => ({
            id: r.id,
            score: Number(r.total_score) || 0,
            maxScore: Number(r.max_score) || 13,
            createdAt: r.created_at,
        })),
    };
}

export async function getGamePopularityStats({ days = 30 } = {}) {
    const db = getPool();
    const windowDays = Math.max(1, Math.min(Number(days) || 30, 365));

    const result = await db.query(
        `SELECT
            page_key,
            COUNT(*)::int AS visits,
            COUNT(DISTINCT visitor_session_id)::int AS unique_visitors,
            COUNT(*) FILTER (WHERE user_id IS NOT NULL)::int AS logged_in_visits,
            COUNT(*) FILTER (WHERE user_id IS NULL)::int AS anonymous_visits,
            COALESCE(SUM(duration_ms), 0)::bigint AS total_dwell_ms,
            COALESCE(AVG(duration_ms), 0)::float AS avg_dwell_ms,
            COALESCE(MAX(duration_ms), 0)::int AS max_dwell_ms,
            MAX(started_at) AS last_visit_at
         FROM analytics_page_visits
         WHERE started_at >= NOW() - make_interval(days => $1::int)
         GROUP BY page_key
         ORDER BY visits DESC, total_dwell_ms DESC`,
        [windowDays]
    );

    const totalsResult = await db.query(
        `SELECT
            COUNT(*)::int AS visits,
            COUNT(DISTINCT visitor_session_id)::int AS unique_visitors,
            COUNT(*) FILTER (WHERE user_id IS NOT NULL)::int AS logged_in_visits,
            COUNT(*) FILTER (WHERE user_id IS NULL)::int AS anonymous_visits,
            COALESCE(SUM(duration_ms), 0)::bigint AS total_dwell_ms
         FROM analytics_page_visits
         WHERE started_at >= NOW() - make_interval(days => $1::int)`,
        [windowDays]
    );

    return {
        days: windowDays,
        totals: totalsResult.rows[0] || {
            visits: 0,
            unique_visitors: 0,
            logged_in_visits: 0,
            anonymous_visits: 0,
            total_dwell_ms: 0,
        },
        pages: result.rows,
    };
}

// ==========================================
// IN YOUR OWN TIME
// ==========================================

const OWN_TIME_CEFR = new Set(['A0', 'A1', 'A2', 'B1', 'B2', 'C1']);
const OWN_TIME_INTENSITY = new Set(['light', 'standard', 'stretch']);
const OWN_TIME_TASK_TYPES = new Set(['writing', 'drill', 'uoe', 'reading', 'vocab']);

function normalizeOwnTimeStringList(value, { maxItems = 12, maxLen = 80 } = {}) {
    const arr = Array.isArray(value)
        ? value
        : String(value || '').split(/[,;\n]+/);
    const out = [];
    const seen = new Set();
    for (const raw of arr) {
        const s = String(raw || '').trim().slice(0, maxLen);
        if (!s) continue;
        const key = s.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(s);
        if (out.length >= maxItems) break;
    }
    return out;
}

export function defaultOwnTimeInstrLang(age, cefr) {
    const a = Number(age);
    const c = String(cefr || '').toUpperCase();
    if ((Number.isFinite(a) && a >= 15) || ['B1', 'B2', 'C1', 'C2'].includes(c)) {
        return 'pl'; // still Polish until the student opts into English
    }
    return 'pl';
}

export function ownTimeCanOfferEnglish(age, cefr) {
    const a = Number(age);
    const c = String(cefr || '').toUpperCase();
    return (Number.isFinite(a) && a >= 15) || ['B1', 'B2', 'C1', 'C2'].includes(c);
}

function rowToOwnTimeProfile(row) {
    if (!row) return null;
    return {
        id: row.id != null ? Number(row.id) : null,
        name: String(row.name || ''),
        age: row.age == null ? null : Number(row.age),
        classLabel: String(row.class_label || ''),
        cefr: String(row.cefr || 'A2'),
        interests: Array.isArray(row.interests) ? row.interests : [],
        taskPrefs: Array.isArray(row.task_prefs) ? row.task_prefs : [],
        purpose: String(row.purpose || ''),
        intensity: String(row.intensity || 'standard'),
        instrLang: row.instr_lang === 'en' ? 'en' : 'pl',
        topic: String(row.topic || ''),
        vocab: String(row.vocab || ''),
        wordSetKey: sanitizeWordSetKey(row.word_set_key),
        voice: String(row.voice || ''),
        avatar: sanitizeOwnTimeAvatar(row.avatar),
        vocabState: sanitizeVocabState(row.vocab_state),
        testPrep: sanitizeTestPrepState(row.test_prep),
        updatedAt: row.updated_at || null,
        canOfferEnglish: ownTimeCanOfferEnglish(row.age, row.cefr),
    };
}

/** Active student profile row (falls back to the first one and marks it active). */
async function activeOwnTimeRow(userId) {
    const db = getPool();
    let r = await db.query(`SELECT * FROM own_time_student_profiles WHERE user_id = $1 ORDER BY is_active DESC, id LIMIT 1`, [userId]);
    const row = r.rows[0] || null;
    if (row && !row.is_active) {
        await db.query(`UPDATE own_time_student_profiles SET is_active = (id = $2) WHERE user_id = $1`, [userId, row.id]);
        row.is_active = true;
    }
    return row;
}

/** Active profile (null until the student has filled one in). */
export async function getOwnTimeProfile(userId) {
    if (!userId) return null;
    const row = await activeOwnTimeRow(userId);
    return row && row.configured ? rowToOwnTimeProfile(row) : null;
}

/** Id of the active profile (or of a given profile owned by the user). */
export async function resolveOwnTimeProfileId(userId, profileId) {
    const db = getPool();
    if (profileId != null && profileId !== '') {
        const r = await db.query(`SELECT id FROM own_time_student_profiles WHERE user_id = $1 AND id = $2`, [userId, Number(profileId) || 0]);
        return r.rows[0] ? Number(r.rows[0].id) : null;
    }
    const row = await activeOwnTimeRow(userId);
    return row ? Number(row.id) : null;
}

export async function listOwnTimeProfiles(userId, { limit = OWN_TIME_PROFILE_LIMIT } = {}) {
    const db = getPool();
    await activeOwnTimeRow(userId);
    const r = await db.query(`SELECT * FROM own_time_student_profiles WHERE user_id = $1 ORDER BY id`, [userId]);
    return {
        profiles: r.rows.map((row) => ({
            ...rowToOwnTimeProfile(row),
            configured: !!row.configured,
            active: !!row.is_active,
            progress: ownTimeProgressSummary(row.progress),
        })),
        activeId: Number((r.rows.find((x) => x.is_active) || {}).id) || null,
        limit,
    };
}

/** Create a named profile (becomes active; settings filled in next). Returns { ok, profile } or { ok:false, code }. */
export async function createOwnTimeProfile(userId, body = {}, { limit = OWN_TIME_PROFILE_LIMIT } = {}) {
    const db = getPool();
    const name = sanitizeOwnTimeProfileName(body.name);
    if (!name) return { ok: false, code: 'name_required' };
    const client = await db.connect();
    try {
        await client.query('BEGIN');
        await client.query(`SELECT pg_advisory_xact_lock(hashtext('own_time_profiles'), $1)`, [userId]);
        const c = await client.query(`SELECT COUNT(*)::int AS n FROM own_time_student_profiles WHERE user_id = $1`, [userId]);
        if (c.rows[0].n >= limit) { await client.query('ROLLBACK'); return { ok: false, code: 'limit' }; }
        await client.query(`UPDATE own_time_student_profiles SET is_active = FALSE WHERE user_id = $1`, [userId]);
        const r = await client.query(
            `INSERT INTO own_time_student_profiles (user_id, name, is_active, configured) VALUES ($1, $2, TRUE, FALSE) RETURNING *`,
            [userId, name]);
        await client.query('COMMIT');
        return { ok: true, profile: { ...rowToOwnTimeProfile(r.rows[0]), configured: false, active: true } };
    } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
    } finally {
        client.release();
    }
}

export async function renameOwnTimeProfile(userId, profileId, name) {
    const clean = sanitizeOwnTimeProfileName(name);
    if (!clean) return { ok: false, code: 'name_required' };
    const r = await getPool().query(`UPDATE own_time_student_profiles SET name = $3, updated_at = NOW() WHERE user_id = $1 AND id = $2 RETURNING id`, [userId, Number(profileId) || 0, clean]);
    return r.rows[0] ? { ok: true } : { ok: false, code: 'not_found' };
}

/** Delete a profile with its history, extras and saved progress; another profile becomes active. */
export async function deleteOwnTimeProfile(userId, profileId) {
    const db = getPool();
    const id = Number(profileId) || 0;
    const r = await db.query(`DELETE FROM own_time_student_profiles WHERE user_id = $1 AND id = $2 RETURNING is_active`, [userId, id]);
    if (!r.rows[0]) return { ok: false, code: 'not_found' };
    await db.query(`DELETE FROM own_time_lessons WHERE user_id = $1 AND profile_id = $2`, [userId, id]);
    await db.query(`DELETE FROM own_time_extra_log WHERE user_id = $1 AND profile_id = $2`, [userId, id]);
    await activeOwnTimeRow(userId);
    return { ok: true };
}

export async function activateOwnTimeProfile(userId, profileId) {
    const db = getPool();
    const id = Number(profileId) || 0;
    const own = await db.query(`SELECT id FROM own_time_student_profiles WHERE user_id = $1 AND id = $2`, [userId, id]);
    if (!own.rows[0]) return { ok: false, code: 'not_found' };
    await db.query(`UPDATE own_time_student_profiles SET is_active = (id = $2) WHERE user_id = $1`, [userId, id]);
    return { ok: true };
}

export async function getOwnTimeProgress(userId, profileId) {
    const r = await getPool().query(`SELECT progress FROM own_time_student_profiles WHERE user_id = $1 AND id = $2`, [userId, Number(profileId) || 0]);
    return r.rows[0]?.progress || null;
}

/** Save (or clear with null) the in-progress lesson of one profile. */
export async function saveOwnTimeProgress(userId, profileId, progress) {
    const clean = progress == null ? null : sanitizeOwnTimeProgress(progress);
    const r = await getPool().query(
        `UPDATE own_time_student_profiles SET progress = $3::jsonb WHERE user_id = $1 AND id = $2 RETURNING id`,
        [userId, Number(profileId) || 0, clean == null ? null : JSON.stringify(clean)]);
    return { ok: !!r.rows[0], saved: !!clean };
}

export function sanitizeOwnTimeProfileInput(body = {}) {
    const ageRaw = Number(body.age);
    const age = Number.isFinite(ageRaw) ? Math.max(6, Math.min(99, Math.round(ageRaw))) : null;
    let cefr = String(body.cefr || 'A2').toUpperCase();
    if (!OWN_TIME_CEFR.has(cefr)) cefr = 'A2';
    let intensity = String(body.intensity || 'standard').toLowerCase();
    if (!OWN_TIME_INTENSITY.has(intensity)) intensity = 'standard';
    let instrLang = String(body.instrLang || body.instr_lang || defaultOwnTimeInstrLang(age, cefr)).toLowerCase();
    if (instrLang !== 'en') instrLang = 'pl';
    if (instrLang === 'en' && !ownTimeCanOfferEnglish(age, cefr)) instrLang = 'pl';
    const taskPrefs = normalizeOwnTimeStringList(body.taskPrefs || body.task_prefs, { maxItems: 6, maxLen: 24 })
        .map((t) => t.toLowerCase())
        .filter((t) => OWN_TIME_TASK_TYPES.has(t));
    return {
        age,
        classLabel: String(body.classLabel || body.class_label || '').trim().slice(0, 80),
        cefr,
        interests: normalizeOwnTimeStringList(body.interests, { maxItems: 12, maxLen: 60 }),
        taskPrefs: taskPrefs.length ? taskPrefs : ['writing', 'vocab'],
        purpose: String(body.purpose || '').trim().slice(0, 200),
        intensity,
        instrLang,
        topic: String(body.topic || '').trim().slice(0, 200),
        vocab: String(body.vocab || '').trim().slice(0, OWN_TIME_VOCAB_TEXT_MAX),
        wordSetKey: sanitizeWordSetKey(body.wordSetKey != null ? body.wordSetKey : body.word_set_key),
        // Read-aloud voice name (speechSynthesis); null = not sent → keep the saved one.
        voice: body.voice === undefined || body.voice === null ? null : sanitizeOwnTimeVoice(body.voice),
        // Full-profile edit: name / avatar are optional (null = keep the saved value).
        name: body.name === undefined || body.name === null ? null : (sanitizeOwnTimeProfileName(body.name) || null),
        avatar: body.avatar === undefined || body.avatar === null ? null : sanitizeOwnTimeAvatar(body.avatar),
    };
}

/** Voice names are free text from the browser: printable, short. */
export function sanitizeOwnTimeVoice(v) {
    return String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120);
}

/** Save settings of the active profile (creates the default profile for a brand-new student). */
export async function upsertOwnTimeProfile(userId, body, profileId = null) {
    const p = sanitizeOwnTimeProfileInput(body);
    const db = getPool();
    let id = await resolveOwnTimeProfileId(userId, profileId);
    if (!id) {
        const ins = await db.query(
            `INSERT INTO own_time_student_profiles (user_id, name, is_active, configured) VALUES ($1, $2, TRUE, FALSE) RETURNING id`,
            [userId, sanitizeOwnTimeProfileName(body?.name, OWN_TIME_DEFAULT_PROFILE_NAME)]);
        id = ins.rows[0].id;
    }
    const r = await db.query(
        `UPDATE own_time_student_profiles SET
            configured = TRUE, age = $3, class_label = $4, cefr = $5, interests = $6::jsonb, task_prefs = $7::jsonb,
            purpose = $8, intensity = $9, instr_lang = $10, topic = $11,
            vocab_state = CASE WHEN vocab IS DISTINCT FROM $12 THEN NULL ELSE vocab_state END,
            test_prep = CASE WHEN vocab IS DISTINCT FROM $12 THEN NULL ELSE test_prep END, vocab = $12, voice = COALESCE($13, voice),
            name = COALESCE($14, name), avatar = COALESCE($15, avatar), word_set_key = $16, updated_at = NOW()
         WHERE user_id = $1 AND id = $2
         RETURNING *`,
        [
            userId, id, p.age, p.classLabel, p.cefr,
            JSON.stringify(p.interests), JSON.stringify(p.taskPrefs),
            p.purpose, p.intensity, p.instrLang, p.topic, p.vocab, p.voice, p.name, p.avatar, p.wordSetKey,
        ]
    );
    return rowToOwnTimeProfile(r.rows[0]);
}

export async function listOwnTimeLessons(userId, { limit = 20, profileId = null } = {}) {
    if (!userId) return [];
    const db = getPool();
    const lim = Math.max(1, Math.min(Number(limit) || 20, 50));
    const pid = await resolveOwnTimeProfileId(userId, profileId);
    const r = await db.query(
        `SELECT id, lesson, feedback, duration_ms, created_at
         FROM own_time_lessons
         WHERE user_id = $1 AND profile_id IS NOT DISTINCT FROM $3
         ORDER BY created_at DESC
         LIMIT $2`,
        [userId, lim, pid]
    );
    return r.rows.map((row) => ({
        id: row.id,
        lesson: row.lesson || {},
        feedback: row.feedback || {},
        durationMs: Number(row.duration_ms) || 0,
        createdAt: row.created_at,
    }));
}

const OWN_TIME_TODAY_SQL = `(created_at AT TIME ZONE 'Europe/Warsaw')::date = (NOW() AT TIME ZONE 'Europe/Warsaw')::date`;

/** Today's status: main lesson done? how many extra sets used? (extras never count as the daily lesson) */
export async function getOwnTimeToday(userId, limit, profileId = null) {
    const db = getPool();
    const pid = await resolveOwnTimeProfileId(userId, profileId);
    const [main, extras] = await Promise.all([
        db.query(`SELECT COUNT(*)::int AS n FROM own_time_lessons WHERE user_id = $1 AND profile_id IS NOT DISTINCT FROM $2 AND COALESCE(lesson->>'extra', 'false') <> 'true' AND ${OWN_TIME_TODAY_SQL}`, [userId, pid]),
        db.query(`SELECT COUNT(*)::int AS n FROM own_time_extra_log WHERE user_id = $1 AND profile_id IS NOT DISTINCT FROM $2 AND ${OWN_TIME_TODAY_SQL}`, [userId, pid]),
    ]);
    const used = extras.rows[0].n;
    return { lessonDone: main.rows[0].n > 0, lessonsToday: main.rows[0].n, extrasUsed: used, extrasLimit: limit, extrasLeft: Math.max(0, limit - used) };
}

/** Reserve one extra set for today; returns { ok, id, used } — ok=false when the daily cap is already reached. */
export async function reserveOwnTimeExtra(userId, limit, profileId = null) {
    const db = getPool();
    const pid = await resolveOwnTimeProfileId(userId, profileId);
    const ins = await db.query(`INSERT INTO own_time_extra_log (user_id, profile_id) VALUES ($1, $2) RETURNING id`, [userId, pid]);
    const id = ins.rows[0].id;
    const c = await db.query(`SELECT COUNT(*)::int AS n FROM own_time_extra_log WHERE user_id = $1 AND profile_id IS NOT DISTINCT FROM $3 AND id <= $2 AND ${OWN_TIME_TODAY_SQL}`, [userId, id, pid]);
    if (c.rows[0].n > limit) {
        await db.query(`DELETE FROM own_time_extra_log WHERE id = $1`, [id]);
        return { ok: false, used: limit };
    }
    return { ok: true, id, used: c.rows[0].n };
}

export async function releaseOwnTimeExtra(id) {
    if (!id) return;
    await getPool().query(`DELETE FROM own_time_extra_log WHERE id = $1`, [id]);
}

function softTweakOwnTimeProfile(profile, feedback) {
    if (!profile || !feedback) return null;
    const level = String(feedback.levelOk || feedback.level || '').toLowerCase();
    let intensity = profile.intensity || 'standard';
    const order = ['light', 'standard', 'stretch'];
    let idx = order.indexOf(intensity);
    if (idx < 0) idx = 1;
    if (level === 'too_hard' || level === 'hard') idx = Math.max(0, idx - 1);
    if (level === 'too_easy' || level === 'easy') idx = Math.min(order.length - 1, idx + 1);
    const next = { ...profile, intensity: order[idx] };
    // All selected "Chcę ćwiczyć" focuses go to the front of the preferred task types.
    const focuses = (Array.isArray(feedback.focusNexts) && feedback.focusNexts.length ? feedback.focusNexts : (feedback.focusNext ? [feedback.focusNext] : []))
        .map((f) => String(f).toLowerCase()).filter((f) => OWN_TIME_FOCUS_KEYS.includes(f));
    if (focuses.length) next.taskPrefs = [...focuses, ...(profile.taskPrefs || []).filter((t) => !focuses.includes(t))].slice(0, 6);
    return next;
}

/** Student chose free topics after finishing the imported list (or goes back to it with 'list'). */
export async function setOwnTimeVocabFree(userId, profileId, free) {
    const db = getPool();
    const pid = await resolveOwnTimeProfileId(userId, profileId);
    if (!pid) return null;
    const r = await db.query(`SELECT vocab_state FROM own_time_student_profiles WHERE user_id = $1 AND id = $2`, [userId, pid]);
    const st = sanitizeVocabState(r.rows[0]?.vocab_state);
    if (!st) return rowToOwnTimeProfile((await db.query(`SELECT * FROM own_time_student_profiles WHERE id = $1`, [pid])).rows[0]);
    st.free = !!free;
    const u = await db.query(`UPDATE own_time_student_profiles SET vocab_state = $3::jsonb, updated_at = NOW() WHERE user_id = $1 AND id = $2 RETURNING *`, [userId, pid, JSON.stringify(st)]);
    return rowToOwnTimeProfile(u.rows[0]);
}

/** "Sprawdzian za X dni": read the active (or given) profile with its raw test-prep state. */
export async function getOwnTimeTestPrep(userId, profileId) {
    const db = getPool();
    const pid = await resolveOwnTimeProfileId(userId, profileId);
    if (!pid) return null;
    const r = await db.query(`SELECT * FROM own_time_student_profiles WHERE user_id = $1 AND id = $2`, [userId, pid]);
    const row = r.rows[0];
    return row ? { profileId: pid, profile: rowToOwnTimeProfile(row), state: sanitizeTestPrepState(row.test_prep) } : null;
}

/** Store (or clear with null) the test-prep state of a profile. */
export async function setOwnTimeTestPrep(userId, profileId, state) {
    const db = getPool();
    const pid = await resolveOwnTimeProfileId(userId, profileId);
    if (!pid) return null;
    const clean = state ? sanitizeTestPrepState(state) : null;
    const u = await db.query(`UPDATE own_time_student_profiles SET test_prep = $3::jsonb, updated_at = NOW() WHERE user_id = $1 AND id = $2 RETURNING *`,
        [userId, pid, clean ? JSON.stringify(clean) : null]);
    return rowToOwnTimeProfile(u.rows[0]);
}

const OWN_TIME_FOCUS_KEYS = ['drill', 'uoe', 'reading', 'writing', 'vocab'];
/** Feedback as stored: known keys only; "Chcę ćwiczyć" may hold several focuses (focusNexts), focusNext = the first. */
export function sanitizeOwnTimeFeedback(f) {
    const src = f && typeof f === 'object' ? f : {};
    const pick = (v, allowed, dflt) => (allowed.includes(String(v)) ? String(v) : dflt);
    const list = (Array.isArray(src.focusNexts) ? src.focusNexts : (src.focusNext ? [src.focusNext] : []))
        .map((x) => String(x || '').toLowerCase()).filter((x) => OWN_TIME_FOCUS_KEYS.includes(x));
    const focusNexts = [...new Set(list)];
    return {
        levelOk: pick(src.levelOk, ['too_easy', 'ok', 'too_hard'], 'ok'),
        modeNext: pick(src.modeNext, ['new', 'revise'], 'new'),
        focusNext: focusNexts[0] || '',
        focusNexts,
        note: String(src.note || '').slice(0, 500),
    };
}

export async function saveOwnTimeLesson(userId, { lesson = {}, feedback = {}, durationMs = 0, profileId = null } = {}) {
    const db = getPool();
    const pid = await resolveOwnTimeProfileId(userId, profileId);
    const cleanLesson = lesson && typeof lesson === 'object' ? lesson : {};
    const cleanFeedback = sanitizeOwnTimeFeedback(feedback);
    const dur = Math.max(0, Math.min(Number(durationMs) || 0, 86400000));
    const r = await db.query(
        `INSERT INTO own_time_lessons (user_id, lesson, feedback, duration_ms, profile_id)
         VALUES ($1, $2::jsonb, $3::jsonb, $4, $5)
         RETURNING id, created_at, duration_ms`,
        [userId, JSON.stringify(cleanLesson), JSON.stringify(cleanFeedback), dur, pid]
    );
    // The lesson is finished: drop that profile's saved in-progress state.
    if (pid) await db.query(`UPDATE own_time_student_profiles SET progress = NULL WHERE user_id = $1 AND id = $2`, [userId, pid]);
    // A set built from an imported list moves the list progress on (new → next unused part, revise → next covered items).
    if (pid && cleanLesson.vocabPlan && typeof cleanLesson.vocabPlan === 'object') {
        const cur = await db.query(`SELECT vocab_state FROM own_time_student_profiles WHERE user_id = $1 AND id = $2`, [userId, pid]);
        const next = advanceVocabState(cur.rows[0]?.vocab_state, cleanLesson.vocabPlan, cleanFeedback.modeNext);
        if (next) await db.query(`UPDATE own_time_student_profiles SET vocab_state = $3::jsonb WHERE user_id = $1 AND id = $2`, [userId, pid, JSON.stringify(next)]);
    }

    const pr = pid ? await db.query(`SELECT * FROM own_time_student_profiles WHERE user_id = $1 AND id = $2`, [userId, pid]) : { rows: [] };
    const profile = pr.rows[0] ? rowToOwnTimeProfile(pr.rows[0]) : null;
    // Extra "Keep going" sets don't re-tune intensity/focus (only the daily lesson's feedback does).
    const tweaked = cleanLesson.extra === true ? null : softTweakOwnTimeProfile(profile, cleanFeedback);
    if (tweaked) {
        await upsertOwnTimeProfile(userId, {
            age: tweaked.age,
            classLabel: tweaked.classLabel,
            cefr: tweaked.cefr,
            interests: tweaked.interests,
            taskPrefs: tweaked.taskPrefs,
            purpose: tweaked.purpose,
            intensity: tweaked.intensity,
            instrLang: tweaked.instrLang,
            topic: tweaked.topic,
            vocab: tweaked.vocab,
        }, pid);
    }

    return {
        id: r.rows[0].id,
        createdAt: r.rows[0].created_at,
        durationMs: Number(r.rows[0].duration_ms) || 0,
        profile: pid ? rowToOwnTimeProfile((await db.query(`SELECT * FROM own_time_student_profiles WHERE id = $1`, [pid])).rows[0]) : null,
    };
}
