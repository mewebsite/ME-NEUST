/**
 * ME BoardPrep - Secure Firebase Authentication & Real-Time Cloud Firestore Engine
 * Powered by Firebase Auth + Cloud Firestore SDK + Firestore Security Rules
 * Project ID: me-neust-website-v2
 */

(function() {
  const originalFetch = (typeof window !== 'undefined' && window.fetch) ? window.fetch.bind(window) : fetch;

  const FIREBASE_CONFIG = {
    projectId: "me-neust-website-v2",
    appId: "1:358554783327:web:0fd5fd7aa7aca7c93a15ea",
    storageBucket: "me-neust-website-v2.firebasestorage.app",
    apiKey: "AIzaSyDh1Mz-H59ERmcf2-ndKoFWd0gy7OafU4k",
    authDomain: "me-neust-website-v2.firebaseapp.com",
    messagingSenderId: "358554783327",
    measurementId: "G-0GB77M7X4G"
  };

  const STORAGE_KEYS = {
    USERS: 'me_users_data',
    ATTEMPTS: 'me_attempts_data',
    QUIZZES: 'me_quizzes_data',
    QUIZ_SETS: 'me_quiz_sets_data',
    QUESTIONS: 'me_questions_data',
    CURRENT_USER: 'me_current_user',
    DELETED_QUIZZES: 'me_deleted_quiz_ids',
    DELETED_USERS: 'me_deleted_user_ids',
    DELETED_QUESTIONS: 'me_deleted_question_ids'
  };

  const CORE_MODULES = [
    'Module 1 - Power Plant Elements',
    'Module 2 - Power Plant Design',
    'Module 3 - Industrial Plant Engineering',
    'Module 4 - Industrial Plant Design',
    'Module 5 - Refrigeration Engineering',
    'Module 6 - Air Conditioning'
  ];

  // Baseline licensure board prep assessments
  const SEED_QUIZZES = [
    {
      id: "qz_01",
      title: "Module 1: Power Plant Engineering Comprehensive Quiz",
      description: "Official faculty assessment covering Thermodynamics, Heat Transfer, Steam/Gas Turbines, and Boilers.",
      module: "Module 1 - Power Plant Elements",
      questionCount: 50,
      durationMins: 50,
      passingScorePct: 70,
      status: "published",
      selectionMode: "random",
      specificQuestionIds: [],
      createdBy: "Dr. Roberto Santos, PE",
      createdDate: "2026-07-28"
    },
    {
      id: "qz_02",
      title: "Module 2: Thermal Cycles & Power Plant Design Quiz",
      description: "Assessment on Rankine, Brayton, and Combined Cycles, Hydroelectric systems, and Chimney Sizing.",
      module: "Module 2 - Power Plant Design",
      questionCount: 50,
      durationMins: 50,
      passingScorePct: 70,
      status: "published",
      selectionMode: "random",
      specificQuestionIds: [],
      createdBy: "Dr. Roberto Santos, PE",
      createdDate: "2026-07-30"
    },
    {
      id: "qz_03",
      title: "Refrigeration & Air Conditioning Board Exam Practice Quiz",
      description: "Vapor compression cycles, Absorption systems, Psychrometric chart analysis, and COP calculations.",
      module: "Module 5 - Refrigeration Engineering",
      questionCount: 30,
      durationMins: 30,
      passingScorePct: 75,
      status: "published",
      selectionMode: "random",
      specificQuestionIds: [],
      createdBy: "Dr. Roberto Santos, PE",
      createdDate: "2026-08-01"
    },
    {
      id: "qz_04",
      title: "Full Licensure Exam Simulation Mock Board Quiz",
      description: "Comprehensive 100-question mixed assessment across all 6 Mechanical Engineering Licensure modules.",
      module: "",
      questionCount: 100,
      durationMins: 100,
      passingScorePct: 70,
      status: "published",
      selectionMode: "random",
      specificQuestionIds: [],
      createdBy: "Dr. Roberto Santos, PE",
      createdDate: "2026-08-02"
    },
    {
      id: "qz_1785725408616",
      title: "Combined Power Plant & Refrigeration Block Exam",
      description: "Faculty quiz combining Module 1 (Power Plant) and Module 5 (Refrigeration)",
      module: "Module 1 - Power Plant Elements, Module 5 - Refrigeration Engineering",
      questionCount: 30,
      durationMins: 30,
      passingScorePct: 75,
      status: "published",
      selectionMode: "random",
      specificQuestionIds: [],
      createdBy: "Dr. Roberto Santos, PE",
      createdDate: "2026-08-03"
    },
    {
      id: "qz_1785726123836",
      title: "Hand-Picked Special Exam Paper",
      description: "Faculty selected exact items #1, #5, #10, #15",
      module: "Module 1 - Power Plant Elements",
      questionCount: 4,
      durationMins: 20,
      passingScorePct: 75,
      status: "published",
      selectionMode: "manual",
      specificQuestionIds: ["1", "5", "10", "15"],
      createdBy: "Dr. Roberto Santos, PE",
      createdDate: "2026-08-03"
    }
  ];

  if (typeof window !== 'undefined') {
    window.INITIAL_QUIZZES = SEED_QUIZZES;
  }

  // --- FIREBASE SDK INITIALIZATION ---
  let firebaseApp = null;
  let auth = null;
  let db = null;
  let authReadyPromise = Promise.resolve(null);

  function initFirebase() {
    if (typeof firebase === 'undefined' || !firebase.initializeApp) {
      console.error('[Firebase Security] Firebase SDK not loaded.');
      return;
    }
    firebaseApp = firebase.apps.length > 0 ? firebase.app() : firebase.initializeApp(FIREBASE_CONFIG);
    auth = firebase.auth(firebaseApp);
    db = firebase.firestore(firebaseApp);

    try {
      db.enablePersistence({ synchronizeTabs: true }).catch(() => {});
    } catch (e) {}

    authReadyPromise = new Promise((resolve) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(auth.currentUser);
        }
      }, 4000);
      const unsub = auth.onAuthStateChanged((u) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          unsub();
          resolve(u);
        }
      });
    });

    auth.onAuthStateChanged((fbUser) => {
      if (!fbUser) {
        stopRealtimeListeners();
      }
    });
  }

  initFirebase();

  function getSecondaryAuth() {
    const secondaryName = 'AdminUserProvisioner';
    const existing = firebase.apps.find(a => a.name === secondaryName);
    const secApp = existing || firebase.initializeApp(FIREBASE_CONFIG, secondaryName);
    return firebase.auth(secApp);
  }

  // --- LOCAL STORAGE & SANITIZATION HELPERS ---
  function getLocal(key, fallback = []) {
    try {
      const stored = localStorage.getItem(key);
      return stored ? JSON.parse(stored) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function setLocal(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {}
  }

  function clearSessionCaches() {
    try {
      localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
      localStorage.removeItem(STORAGE_KEYS.USERS);
      localStorage.removeItem(STORAGE_KEYS.ATTEMPTS);
    } catch (e) {}
  }

  // Never allow password or passwordHash in memory, localStorage, or Firestore writes
  function sanitizeUser(u) {
    if (!u || typeof u !== 'object') return null;
    const { password, passwordHash, _id, ...safe } = u;
    if (!safe.id && _id) safe.id = _id;
    if (safe.accessExpiresAt && typeof safe.accessExpiresAt.toDate === 'function') {
      safe.accessExpiresAt = safe.accessExpiresAt.toDate().toISOString();
    } else if (safe.accessExpiresAt && typeof safe.accessExpiresAt.seconds === 'number') {
      safe.accessExpiresAt = new Date(safe.accessExpiresAt.seconds * 1000).toISOString();
    }
    if (!safe.accessExpiresDate && safe.accessExpiresAt) {
      const d = new Date(safe.accessExpiresAt);
      if (!isNaN(d.getTime())) {
        safe.accessExpiresDate = new Date(d.getTime() + 8 * 3600 * 1000).toISOString().slice(0, 10);
      }
    }
    return safe;
  }

  function normalizeLoginEmail(rawEmail) {
    const e = String(rawEmail || '').toLowerCase().trim();
    if (e === 'admin1@boardprep.edu.ph') return 'admin@me-prep.edu.ph';
    if (e === 'admin3@boardprep.edu.ph') return 'admin2@me-prep.edu.ph';
    if (e === 'admin4@boardprep.edu.ph') return 'admin3@me-prep.edu.ph';
    return e;
  }

  function mapAuthError(err) {
    const code = (err && err.code) || '';
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found' ||
      code === 'auth/invalid-login-credentials'
    ) {
      return 'Invalid email or password.';
    }
    if (code === 'auth/email-already-in-use') {
      return 'An account with this email already exists.';
    }
    if (code === 'auth/weak-password') {
      return 'Password must be at least 6 characters long.';
    }
    if (code === 'auth/invalid-email') {
      return 'Please enter a valid email address.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Too many failed attempts. Please wait a moment and try again.';
    }
    if (code === 'auth/requires-recent-login') {
      return 'For security, please sign out and sign back in before changing your password.';
    }
    return (err && err.message) || 'Authentication request failed.';
  }

  function normalizeModule(rawModule) {
    if (!rawModule) return CORE_MODULES[0];
    const mStr = String(rawModule).toLowerCase();
    if (mStr.includes('module 1')) return 'Module 1 - Power Plant Elements';
    if (mStr.includes('module 2')) return 'Module 2 - Power Plant Design';
    if (mStr.includes('module 3')) return 'Module 3 - Industrial Plant Engineering';
    if (mStr.includes('module 4')) return 'Module 4 - Industrial Plant Design';
    if (mStr.includes('module 5')) return 'Module 5 - Refrigeration Engineering';
    if (mStr.includes('module 6')) return 'Module 6 - Air Conditioning';
    return CORE_MODULES[0];
  }

  function isTestUser(u) {
    if (!u) return true;
    const email = (u.email || '').toLowerCase().trim();
    const id = u.id || '';
    if (id === 'usr_admin_1' || id === 'usr_admin_3' || id === 'usr_admin_4') return true;
    if (email === 'admin1@boardprep.edu.ph' || email === 'admin3@boardprep.edu.ph' || email === 'admin4@boardprep.edu.ph') return true;
    return (
      email.includes('teststudent') ||
      email.includes('test_') ||
      email === 'dsds@gmail.com'
    );
  }

  function isTestAttempt(a) {
    if (!a) return true;
    const email = (a.studentEmail || '').toLowerCase().trim();
    return (
      email.includes('teststudent') ||
      email.includes('test_') ||
      email === 'dsds@gmail.com'
    );
  }

  function extractAttemptScore(a) {
    if (!a) return 0;
    if (a.score !== undefined && a.score !== null && !isNaN(parseInt(a.score, 10))) {
      return parseInt(a.score, 10);
    }
    if (a.correctAnswers !== undefined && a.correctAnswers !== null && !isNaN(parseInt(a.correctAnswers, 10))) {
      return parseInt(a.correctAnswers, 10);
    }
    if (a.moduleBreakdown && typeof a.moduleBreakdown === 'object') {
      let sum = 0;
      let found = false;
      Object.values(a.moduleBreakdown).forEach(m => {
        if (m && typeof m === 'object') {
          const val = m.correct !== undefined ? m.correct : m.score;
          if (val !== undefined && val !== null && !isNaN(parseInt(val, 10))) {
            sum += parseInt(val, 10);
            found = true;
          }
        }
      });
      if (found) return sum;
    }
    return 0;
  }

  function extractAttemptTotal(a) {
    if (!a) return 0;
    if (a.totalQuestions !== undefined && a.totalQuestions !== null && !isNaN(parseInt(a.totalQuestions, 10))) {
      return parseInt(a.totalQuestions, 10);
    }
    if (a.total !== undefined && a.total !== null && !isNaN(parseInt(a.total, 10))) {
      return parseInt(a.total, 10);
    }
    if (a.moduleBreakdown && typeof a.moduleBreakdown === 'object') {
      let sum = 0;
      let found = false;
      Object.values(a.moduleBreakdown).forEach(m => {
        if (m && typeof m === 'object' && m.total !== undefined && m.total !== null && !isNaN(parseInt(m.total, 10))) {
          sum += parseInt(m.total, 10);
          found = true;
        }
      });
      if (found && sum > 0) return sum;
    }
    return 0;
  }

  function extractAttemptPercentage(a, scoreVal, totalVal) {
    if (a && a.percentage !== undefined && a.percentage !== null && !isNaN(parseFloat(a.percentage))) {
      return Math.round(parseFloat(a.percentage));
    }
    if (a && a.scorePct !== undefined && a.scorePct !== null && !isNaN(parseFloat(a.scorePct))) {
      return Math.round(parseFloat(a.scorePct));
    }
    return totalVal > 0 ? Math.round((scoreVal / totalVal) * 100) : 0;
  }

  function normalizeAttempt(a, users = []) {
    if (!a) return null;
    const scoreVal = extractAttemptScore(a);
    const totalVal = extractAttemptTotal(a);
    const pct = extractAttemptPercentage(a, scoreVal, totalVal);

    const matchingUser = users.find(u => u.id === a.studentId || (u.email && a.studentEmail && u.email.toLowerCase() === a.studentEmail.toLowerCase()));
    const studentName = (a.studentName && a.studentName !== 'Student')
      ? a.studentName
      : (matchingUser ? matchingUser.fullName : (a.studentName || 'Student Reviewee'));
    const studentEmail = a.studentEmail || (matchingUser ? matchingUser.email : '');
    const school = a.school || (matchingUser ? matchingUser.school : 'NEUST');

    return {
      ...a,
      score: scoreVal,
      correctAnswers: scoreVal,
      totalQuestions: totalVal,
      percentage: pct,
      scorePct: pct,
      passed: a.passed !== undefined && a.passed !== null ? !!a.passed : (pct >= 70),
      studentName,
      studentEmail,
      school,
      timeSpentSeconds: a.timeSpentSeconds || 60,
      submittedAt: a.submittedAt || new Date().toISOString()
    };
  }

  function computeMergedQuizzes(cloudQuizzes, deletedIds, role) {
    const deletedSet = new Set(deletedIds || []);
    const active = [];
    const seen = new Set();

    (cloudQuizzes || []).forEach(q => {
      if (q && q.id && !deletedSet.has(q.id)) {
        if (role === 'admin' || q.status === 'published') {
          active.push(q);
          seen.add(q.id);
        }
      }
    });

    SEED_QUIZZES.forEach(sq => {
      if (!deletedSet.has(sq.id) && !seen.has(sq.id)) {
        if (role === 'admin' || sq.status === 'published') {
          active.push(sq);
          seen.add(sq.id);
        }
      }
    });

    return active;
  }

  // --- AUTHENTICATED REAL-TIME CLOUD FIRESTORE LISTENERS ---
  let activeListenerUid = null;
  let activeListenerRole = null;
  let unsubscribeFns = [];



  // =========================================================================
  // SITE ACCESS EXPIRATION DATE HELPERS (Asia/Manila PHT End-of-Day)
  // =========================================================================
  function normalizeExpiryDateStr(raw) {
    if (raw === null || raw === undefined) return '';
    const s = String(raw).trim();
    if (!s) return '';
    const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
    return m ? m[1] : '';
  }

  function extractExpiryDateFromUser(u) {
    if (!u || typeof u !== 'object') return '';
    const direct = normalizeExpiryDateStr(u.accessExpiresDate);
    if (direct) return direct;
    const rawTs = u.accessExpiresAt;
    if (!rawTs) return '';
    let ms = NaN;
    if (typeof rawTs.toMillis === 'function') ms = rawTs.toMillis();
    else if (typeof rawTs.seconds === 'number') ms = rawTs.seconds * 1000;
    else if (typeof rawTs._seconds === 'number') ms = rawTs._seconds * 1000;
    else if (typeof rawTs === 'string' || typeof rawTs === 'number') ms = Date.parse(rawTs);
    if (!isFinite(ms)) return '';
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Manila',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).formatToParts(new Date(ms));
      const y = parts.find(p => p.type === 'year')?.value;
      const mo = parts.find(p => p.type === 'month')?.value;
      const d = parts.find(p => p.type === 'day')?.value;
      if (y && mo && d) return `${y}-${mo}-${d}`;
    } catch (e) {}
    return new Date(ms + 8 * 3600 * 1000).toISOString().slice(0, 10);
  }

  function buildExpiryFirestorePatch(rawDateStr) {
    const cleanDate = normalizeExpiryDateStr(rawDateStr);
    if (!cleanDate) {
      return { accessExpiresDate: '', accessExpiresAt: null };
    }
    const endOfDayPH = new Date(`${cleanDate}T23:59:59+08:00`);
    const ts = (typeof firebase !== 'undefined' && firebase.firestore && firebase.firestore.Timestamp)
      ? firebase.firestore.Timestamp.fromDate(endOfDayPH)
      : endOfDayPH;
    return { accessExpiresDate: cleanDate, accessExpiresAt: ts };
  }

  function computeAccessExpiryState(user) {
    const todayKey = getTodayKeyPH();
    if (!user || user.role === 'admin') {
      return { hasExpiry: false, expiresDate: '', isExpired: false, daysLeft: Infinity };
    }
    const expiresDate = extractExpiryDateFromUser(user);
    if (!expiresDate) {
      return { hasExpiry: false, expiresDate: '', isExpired: false, daysLeft: Infinity };
    }
    const expMs = Date.parse(`${expiresDate}T23:59:59+08:00`);
    const nowMs = Date.now();
    const isExpired = isFinite(expMs) ? nowMs > expMs : expiresDate < todayKey;
    const todayStartMs = Date.parse(`${todayKey}T00:00:00+08:00`);
    const expDayStartMs = Date.parse(`${expiresDate}T00:00:00+08:00`);
    const daysLeft = (isFinite(todayStartMs) && isFinite(expDayStartMs))
      ? Math.round((expDayStartMs - todayStartMs) / 86400000)
      : 0;
    return { hasExpiry: true, expiresDate, isExpired, daysLeft };
  }

  // =========================================================================
  // DAILY ACTIVE USAGE QUOTA ENGINE (Asia/Manila PHT Midnight Reset)
  // =========================================================================
  const QUOTA_LOCAL_KEY = 'me_daily_usage_local';
  const QUOTA_WARN_KEY = 'me_daily_quota_warns';

  function getTodayKeyPH() {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Manila',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).formatToParts(new Date());
      const y = parts.find(p => p.type === 'year')?.value;
      const m = parts.find(p => p.type === 'month')?.value;
      const d = parts.find(p => p.type === 'day')?.value;
      if (y && m && d) return `${y}-${m}-${d}`;
    } catch (e) {}
    const phNow = new Date(Date.now() + 8 * 3600 * 1000);
    return phNow.toISOString().slice(0, 10);
  }

  function getSecondsUntilMidnightPH() {
    const phMs = Date.now() + 8 * 3600 * 1000;
    const secsIntoDay = Math.floor((phMs / 1000) % 86400);
    return Math.max(1, 86400 - secsIntoDay);
  }

  function clampDailyLimitMinutes(val) {
    if (val === null || val === undefined || val === '') return 0;
    const n = parseInt(val, 10);
    if (isNaN(n) || n <= 0) return 0;
    return Math.min(1440, n);
  }

  function readLocalQuotaCache(uid, dateKey) {
    try {
      const raw = JSON.parse(localStorage.getItem(QUOTA_LOCAL_KEY) || 'null');
      if (raw && raw.uid === uid && raw.dateKey === dateKey && typeof raw.usedSeconds === 'number') {
        return Math.max(0, Math.min(86400, Math.floor(raw.usedSeconds)));
      }
    } catch (e) {}
    return 0;
  }

  function writeLocalQuotaCache(uid, dateKey, usedSeconds) {
    try {
      localStorage.setItem(QUOTA_LOCAL_KEY, JSON.stringify({
        uid,
        dateKey,
        usedSeconds: Math.max(0, Math.min(86400, Math.floor(usedSeconds)))
      }));
    } catch (e) {}
  }

  function computeDailyQuotaState(user, localOverrideSeconds = null) {
    const today = getTodayKeyPH();
    if (!user || user.role === 'admin') {
      return {
        isLimited: false,
        limitMinutes: 0,
        limitSeconds: 0,
        usedSeconds: 0,
        remainingSeconds: Infinity,
        dateKey: today,
        isExhausted: false,
        secondsUntilReset: getSecondsUntilMidnightPH()
      };
    }
    const limitMinutes = clampDailyLimitMinutes(user.dailyLimitMinutes);
    const serverUsed = (user.dailyUsageDate === today)
      ? Math.max(0, Math.min(86400, parseInt(user.dailyUsageSeconds, 10) || 0))
      : 0;
    const usedSeconds = localOverrideSeconds !== null
      ? Math.max(0, Math.min(86400, Math.floor(localOverrideSeconds)))
      : Math.max(serverUsed, readLocalQuotaCache(user.id, today));

    if (limitMinutes <= 0) {
      return {
        isLimited: false,
        limitMinutes: 0,
        limitSeconds: 0,
        usedSeconds,
        remainingSeconds: Infinity,
        dateKey: today,
        isExhausted: false,
        secondsUntilReset: getSecondsUntilMidnightPH()
      };
    }

    const limitSeconds = limitMinutes * 60;
    const remainingSeconds = Math.max(0, limitSeconds - usedSeconds);
    return {
      isLimited: true,
      limitMinutes,
      limitSeconds,
      usedSeconds,
      remainingSeconds,
      dateKey: today,
      isExhausted: remainingSeconds <= 0,
      secondsUntilReset: getSecondsUntilMidnightPH()
    };
  }

  let quotaTracker = {
    uid: null,
    user: null,
    dateKey: null,
    usedSeconds: 0,
    lastFlushedSeconds: 0,
    lastFlushedDate: null,
    intervalId: null,
    flushing: false,
    state: computeDailyQuotaState(null)
  };

  function emitQuotaUpdate() {
    quotaTracker.state = computeDailyQuotaState(quotaTracker.user, quotaTracker.user ? quotaTracker.usedSeconds : null);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('me_quota_update', { detail: { ...quotaTracker.state } }));
    }
    return quotaTracker.state;
  }

  function maybeShowQuotaWarning(state) {
    if (!state.isLimited || !quotaTracker.uid || typeof window === 'undefined' || !window.showToast) return;
    const key = `${quotaTracker.uid}_${state.dateKey}`;
    let warned = {};
    try { warned = JSON.parse(sessionStorage.getItem(QUOTA_WARN_KEY) || '{}'); } catch (e) {}
    const marks = warned[key] || {};
    let changed = false;

    if (state.remainingSeconds === 0 && !marks.m0) {
      marks.m0 = true; changed = true;
      window.showToast('⏳ Your daily active usage limit has been reached. Access resets at 12:00 AM PHT.', 'error', 6000);
    } else if (state.remainingSeconds > 0 && state.remainingSeconds <= 60 && !marks.m1) {
      marks.m1 = true; changed = true;
      window.showToast('⚠️ Less than 1 minute remaining in your daily usage quota!', 'warning', 5000);
    } else if (state.remainingSeconds > 60 && state.remainingSeconds <= 300 && !marks.m5) {
      marks.m5 = true; changed = true;
      window.showToast('⏳ 5 minutes remaining in your daily active usage quota.', 'warning', 4500);
    } else if (state.remainingSeconds > 300 && state.remainingSeconds <= 900 && !marks.m15) {
      marks.m15 = true; changed = true;
      window.showToast('⏳ 15 minutes remaining in your daily active usage quota.', 'info', 4000);
    }

    if (changed) {
      warned[key] = marks;
      try { sessionStorage.setItem(QUOTA_WARN_KEY, JSON.stringify(warned)); } catch (e) {}
    }
  }

  async function flushDailyUsageToFirestore(force = false) {
    if (!db || !auth || !auth.currentUser || !quotaTracker.uid || !quotaTracker.user) return;
    if (quotaTracker.user.role === 'admin') return;
    if (quotaTracker.flushing) return;
    if (!force && quotaTracker.usedSeconds === quotaTracker.lastFlushedSeconds && quotaTracker.dateKey === quotaTracker.lastFlushedDate) {
      return;
    }

    const uid = quotaTracker.uid;
    const dateKey = quotaTracker.dateKey || getTodayKeyPH();
    const usedSeconds = Math.max(0, Math.min(86400, Math.floor(quotaTracker.usedSeconds)));
    quotaTracker.flushing = true;
    try {
      await db.collection('users').doc(uid).update({
        dailyUsageDate: dateKey,
        dailyUsageSeconds: usedSeconds,
        updatedAt: new Date().toISOString()
      });
      quotaTracker.lastFlushedSeconds = usedSeconds;
      quotaTracker.lastFlushedDate = dateKey;
      const cached = getLocal(STORAGE_KEYS.CURRENT_USER, null);
      if (cached && cached.id === uid) {
        cached.dailyUsageDate = dateKey;
        cached.dailyUsageSeconds = usedSeconds;
        setLocal(STORAGE_KEYS.CURRENT_USER, cached);
      }
    } catch (err) {
      console.warn('[Daily Quota] Sync skipped:', err && err.message);
    } finally {
      quotaTracker.flushing = false;
    }
  }

  function stopQuotaTracker(flushFirst = false) {
    if (flushFirst) {
      flushDailyUsageToFirestore(true);
    }
    if (quotaTracker.intervalId) {
      clearInterval(quotaTracker.intervalId);
      quotaTracker.intervalId = null;
    }
    quotaTracker.uid = null;
    quotaTracker.user = null;
    quotaTracker.dateKey = null;
    quotaTracker.usedSeconds = 0;
    quotaTracker.lastFlushedSeconds = 0;
    quotaTracker.lastFlushedDate = null;
    emitQuotaUpdate();
  }

  function syncQuotaTracker(user, fromServerSnapshot = false) {
    if (!user || !user.id || user.role === 'admin') {
      stopQuotaTracker(false);
      return quotaTracker.state;
    }

    const today = getTodayKeyPH();
    const serverDate = user.dailyUsageDate || '';
    const serverUsed = (serverDate === today)
      ? Math.max(0, Math.min(86400, parseInt(user.dailyUsageSeconds, 10) || 0))
      : 0;
    const limitMinutes = clampDailyLimitMinutes(user.dailyLimitMinutes);
    const sameUserAndDay = quotaTracker.uid === user.id && quotaTracker.dateKey === today;

    let nextUsed = serverUsed;
    if (fromServerSnapshot && sameUserAndDay) {
      // Honor admin resets immediately when server value drops below local counter; otherwise keep max
      if (serverUsed < quotaTracker.lastFlushedSeconds || (serverUsed === 0 && serverDate === today && quotaTracker.usedSeconds > 0)) {
        nextUsed = serverUsed;
        quotaTracker.lastFlushedSeconds = serverUsed;
        quotaTracker.lastFlushedDate = today;
      } else {
        nextUsed = Math.max(quotaTracker.usedSeconds, serverUsed);
      }
    } else if (sameUserAndDay) {
      nextUsed = Math.max(quotaTracker.usedSeconds, serverUsed);
    } else {
      const localFloor = readLocalQuotaCache(user.id, today);
      nextUsed = (serverUsed === 0 && serverDate === today && fromServerSnapshot)
        ? 0
        : Math.max(serverUsed, localFloor);
      quotaTracker.lastFlushedSeconds = serverUsed;
      quotaTracker.lastFlushedDate = serverDate === today ? today : null;
    }

    quotaTracker.uid = user.id;
    quotaTracker.user = user;
    quotaTracker.dateKey = today;
    quotaTracker.usedSeconds = nextUsed;
    writeLocalQuotaCache(user.id, today, nextUsed);

    if (limitMinutes > 0 && !quotaTracker.intervalId) {
      quotaTracker.intervalId = setInterval(() => {
        if (!quotaTracker.user || quotaTracker.user.role === 'admin') return;
        const nowDay = getTodayKeyPH();
        if (nowDay !== quotaTracker.dateKey) {
          // Automatic midnight PHT reset while session is open
          quotaTracker.dateKey = nowDay;
          quotaTracker.usedSeconds = 0;
          quotaTracker.lastFlushedSeconds = -1;
          quotaTracker.lastFlushedDate = null;
          writeLocalQuotaCache(quotaTracker.uid, nowDay, 0);
          flushDailyUsageToFirestore(true);
          const resetState = emitQuotaUpdate();
          if (typeof window !== 'undefined' && window.showToast) {
            window.showToast('🌅 New day started! Your daily active usage quota has been reset.', 'success', 4500);
          }
          return;
        }

        const currentLimitSecs = clampDailyLimitMinutes(quotaTracker.user.dailyLimitMinutes) * 60;
        if (currentLimitSecs <= 0) {
          emitQuotaUpdate();
          return;
        }

        const expState = computeAccessExpiryState(quotaTracker.user);
        const isVisible = (typeof document === 'undefined') || document.visibilityState === 'visible';
        if (isVisible && !expState.isExpired && quotaTracker.usedSeconds < currentLimitSecs) {
          quotaTracker.usedSeconds += 1;
          writeLocalQuotaCache(quotaTracker.uid, nowDay, quotaTracker.usedSeconds);
          const st = emitQuotaUpdate();
          maybeShowQuotaWarning(st);

          if (st.isExhausted || (quotaTracker.usedSeconds - quotaTracker.lastFlushedSeconds) >= 30) {
            flushDailyUsageToFirestore(st.isExhausted);
          }
        } else {
          // Still update countdown to midnight when exhausted
          emitQuotaUpdate();
        }
      }, 1000);
    } else if (limitMinutes <= 0 && quotaTracker.intervalId) {
      clearInterval(quotaTracker.intervalId);
      quotaTracker.intervalId = null;
    }

    const st = emitQuotaUpdate();
    maybeShowQuotaWarning(st);
    return st;
  }

  if (typeof window !== 'undefined') {
    window.meGetDailyQuota = () => ({ ...quotaTracker.state });
    window.meGetAccessExpiry = (u) => computeAccessExpiryState(u || getLocal(STORAGE_KEYS.CURRENT_USER, null));
    window.meGetTodayKeyPH = getTodayKeyPH;
    window.meGetSecondsUntilMidnightPH = getSecondsUntilMidnightPH;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushDailyUsageToFirestore(false);
    });
    window.addEventListener('pagehide', () => flushDailyUsageToFirestore(false));
  }

  function stopRealtimeListeners() {
    unsubscribeFns.forEach(fn => {
      try { fn(); } catch (e) {}
    });
    unsubscribeFns = [];
    activeListenerUid = null;
    activeListenerRole = null;
  }

  function startRealtimeListeners(currentUser) {
    if (!db || !currentUser || !currentUser.id) return;
    if (activeListenerUid === currentUser.id && activeListenerRole === currentUser.role && unsubscribeFns.length > 0) {
      return;
    }

    stopRealtimeListeners();
    activeListenerUid = currentUser.id;
    activeListenerRole = currentUser.role;

    const isAdmin = currentUser.role === 'admin';
    let latestCloudQuizzes = null;
    let latestDeletedQuizIds = getLocal(STORAGE_KEYS.DELETED_QUIZZES, []);

    const syncQuizCacheAndNotify = () => {
      if (latestCloudQuizzes === null) return;
      const merged = computeMergedQuizzes(latestCloudQuizzes, latestDeletedQuizIds, currentUser.role);
      setLocal(STORAGE_KEYS.QUIZZES, merged);
      window.dispatchEvent(new CustomEvent('me_live_update', { detail: { type: 'QUIZ_UPDATE' } }));
    };

    // 1. Deleted Quizzes Listener
    unsubscribeFns.push(
      db.collection('deleted_quizzes').onSnapshot(snap => {
        latestDeletedQuizIds = snap.docs.map(d => d.id);
        setLocal(STORAGE_KEYS.DELETED_QUIZZES, latestDeletedQuizIds);
        syncQuizCacheAndNotify();
      }, err => console.warn('[Firestore Live] deleted_quizzes listener error:', err.message))
    );

    // 2. Quizzes Listener (Admins watch all; students watch published)
    const quizzesQuery = isAdmin
      ? db.collection('quizzes')
      : db.collection('quizzes').where('status', '==', 'published');

    unsubscribeFns.push(
      quizzesQuery.onSnapshot(snap => {
        latestCloudQuizzes = snap.docs.map(d => ({ ...d.data(), id: d.id }));
        syncQuizCacheAndNotify();
      }, err => console.warn('[Firestore Live] quizzes listener error:', err.message))
    );

    // 3. Attempts Listener (Admins watch all; students watch only their own)
    const attemptsQuery = isAdmin
      ? db.collection('attempts')
      : db.collection('attempts').where('studentId', '==', currentUser.id);

    unsubscribeFns.push(
      attemptsQuery.onSnapshot(snap => {
        const users = getLocal(STORAGE_KEYS.USERS, [currentUser]);
        const list = snap.docs
          .map(d => ({ ...d.data(), id: d.id }))
          .filter(a => !isTestAttempt(a))
          .map(a => normalizeAttempt(a, users))
          .filter(Boolean)
          .sort((a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0));
        setLocal(STORAGE_KEYS.ATTEMPTS, list);
        window.dispatchEvent(new CustomEvent('me_live_update', { detail: { type: 'ATTEMPT_UPDATE' } }));
      }, err => console.warn('[Firestore Live] attempts listener error:', err.message))
    );

    // 4. Users Listener (Admins watch all users; students watch only their own profile doc)
    if (isAdmin) {
      unsubscribeFns.push(
        db.collection('users').onSnapshot(snap => {
          const users = snap.docs
            .map(d => sanitizeUser({ ...d.data(), id: d.id }))
            .filter(u => u && !isTestUser(u));
          setLocal(STORAGE_KEYS.USERS, users);
          const me = users.find(u => u.id === currentUser.id);
          if (me) setLocal(STORAGE_KEYS.CURRENT_USER, me);
          window.dispatchEvent(new CustomEvent('me_live_update', { detail: { type: 'USER_UPDATE' } }));
        }, err => console.warn('[Firestore Live] users listener error:', err.message))
      );
      // 5. Quiz Sets A-Z Listener (Admin-only answer keys & rotating sets)
      unsubscribeFns.push(
        db.collection('quiz_sets').onSnapshot(snap => {
          const sets = snap.docs.map(d => ({ ...d.data(), id: d.id }));
          setLocal(STORAGE_KEYS.QUIZ_SETS, sets);
          window.dispatchEvent(new CustomEvent('me_live_update', { detail: { type: 'QUIZ_SET_UPDATE' } }));
          window.dispatchEvent(new CustomEvent('me_quiz_sets_updated', { detail: { sets } }));
        }, err => console.warn('[Firestore Live] quiz_sets listener error:', err.message))
      );
    } else {
      unsubscribeFns.push(
        db.collection('users').doc(currentUser.id).onSnapshot(docSnap => {
          if (!docSnap.exists) return;
          const me = sanitizeUser({ ...docSnap.data(), id: docSnap.id });
          if (me.status !== 'active') {
            auth.signOut().catch(() => {});
            clearSessionCaches();
            return;
          }
          setLocal(STORAGE_KEYS.CURRENT_USER, me);
          setLocal(STORAGE_KEYS.USERS, [me]);
          syncQuotaTracker(me, true);
          window.dispatchEvent(new CustomEvent('me_user_profile_updated', { detail: { user: me } }));
        }, err => console.warn('[Firestore Live] profile listener error:', err.message))
      );
    }
  }

  // --- AUTHORITATIVE FIRESTORE DATA ACCESSORS ---
  async function getAuthenticatedProfile() {
    await authReadyPromise;
    if (!auth || !auth.currentUser || !db) return null;
    try {
      const snap = await db.collection('users').doc(auth.currentUser.uid).get();
      if (!snap.exists) return null;
      const user = sanitizeUser({ ...snap.data(), id: snap.id });
      if (user.status !== 'active') return null;
      setLocal(STORAGE_KEYS.CURRENT_USER, user);
      startRealtimeListeners(user);
      syncQuotaTracker(user, true);
      return user;
    } catch (e) {
      console.warn('[Firestore Auth] Could not fetch user profile:', e.message);
      return getLocal(STORAGE_KEYS.CURRENT_USER, null);
    }
  }

  async function fetchUsersForAdmin(forceServer = false) {
    const opts = forceServer ? { source: 'server' } : undefined;
    try {
      const [usersSnap, delSnap] = await Promise.all([
        opts ? db.collection('users').get(opts) : db.collection('users').get(),
        opts ? db.collection('deleted_users').get(opts) : db.collection('deleted_users').get()
      ]);
      const deletedIds = new Set(delSnap.docs.map(d => d.id));
      setLocal(STORAGE_KEYS.DELETED_USERS, Array.from(deletedIds));

      const users = usersSnap.docs
        .map(d => sanitizeUser({ ...d.data(), id: d.id }))
        .filter(u => u && !isTestUser(u) && !deletedIds.has(u.id));
      setLocal(STORAGE_KEYS.USERS, users);
      return users;
    } catch (e) {
      console.warn('[Firestore] Fallback to cached users:', e.message);
      return getLocal(STORAGE_KEYS.USERS, []);
    }
  }

  async function fetchAttemptsForUser(currentUser, forceServer = false) {
    if (!currentUser || !currentUser.id) return [];
    const opts = forceServer ? { source: 'server' } : undefined;
    const isAdmin = currentUser.role === 'admin';
    try {
      const q = isAdmin
        ? db.collection('attempts')
        : db.collection('attempts').where('studentId', '==', currentUser.id);
      const snap = opts ? await q.get(opts) : await q.get();
      const users = isAdmin ? getLocal(STORAGE_KEYS.USERS, [currentUser]) : [currentUser];
      const list = snap.docs
        .map(d => ({ ...d.data(), id: d.id }))
        .filter(a => !isTestAttempt(a))
        .map(a => normalizeAttempt(a, users))
        .filter(Boolean)
        .sort((a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0));
      setLocal(STORAGE_KEYS.ATTEMPTS, list);
      return list;
    } catch (e) {
      console.warn('[Firestore] Fallback to cached attempts:', e.message);
      const cached = getLocal(STORAGE_KEYS.ATTEMPTS, []);
      return isAdmin ? cached : cached.filter(a => a.studentId === currentUser.id);
    }
  }

  async function fetchQuizzesForUser(currentUser, forceServer = false) {
    const role = (currentUser && currentUser.role) || 'student';
    const isAdmin = role === 'admin';
    const opts = forceServer ? { source: 'server' } : undefined;
    try {
      const q = isAdmin
        ? db.collection('quizzes')
        : db.collection('quizzes').where('status', '==', 'published');
      const [quizSnap, delSnap] = await Promise.all([
        opts ? q.get(opts) : q.get(),
        opts ? db.collection('deleted_quizzes').get(opts) : db.collection('deleted_quizzes').get()
      ]);
      const deletedIds = delSnap.docs.map(d => d.id);
      setLocal(STORAGE_KEYS.DELETED_QUIZZES, deletedIds);
      const cloudQuizzes = quizSnap.docs.map(d => ({ ...d.data(), id: d.id }));
      const merged = computeMergedQuizzes(cloudQuizzes, deletedIds, role);
      setLocal(STORAGE_KEYS.QUIZZES, merged);
      return merged;
    } catch (e) {
      console.warn('[Firestore] Fallback to cached quizzes:', e.message);
      const deletedIds = getLocal(STORAGE_KEYS.DELETED_QUIZZES, []);
      const cached = getLocal(STORAGE_KEYS.QUIZZES, SEED_QUIZZES);
      return computeMergedQuizzes(cached, deletedIds, role);
    }
  }

  function calculateAdaptiveAnalyticsSync(student, studentAttempts) {
    const studentId = (student && student.id) || 'usr_anon';
    const simAttempts = studentAttempts.filter(a => a.quizId === 'board_exam_simulation');

    const isDiagnosticCompleted = !!(student && student.diagnosticCompleted);
    const simulationPassed = !!(student && student.simulationPassed);
    const latestSimAttempt = simAttempts.length > 0 ? simAttempts[0] : null;
    const lastSimFailed = latestSimAttempt && !latestSimAttempt.passed;
    const failedSimTime = lastSimFailed ? new Date(latestSimAttempt.submittedAt).getTime() : 0;

    const moduleStats = {};
    CORE_MODULES.forEach(mod => {
      moduleStats[mod] = { totalAttempts: 0, correctCount: 0, percentage: 0 };
    });

    studentAttempts.forEach(att => {
      if (att.moduleBreakdown && att.quizId !== 'board_exam_simulation') {
        const attTime = new Date(att.submittedAt).getTime();
        if (!lastSimFailed || attTime > failedSimTime) {
          Object.keys(att.moduleBreakdown).forEach(rawMod => {
            const normalized = normalizeModule(rawMod);
            if (moduleStats[normalized]) {
              moduleStats[normalized].totalAttempts += att.moduleBreakdown[rawMod].total || 0;
              moduleStats[normalized].correctCount += att.moduleBreakdown[rawMod].correct || 0;
            }
          });
        }
      }
    });

    let sumPercentages = 0;
    let countedModules = 0;
    const moduleList = [];
    const weaknesses = [];

    CORE_MODULES.forEach(mod => {
      const stat = moduleStats[mod];
      const pct = stat.totalAttempts > 0 ? Math.round((stat.correctCount / stat.totalAttempts) * 100) : 0;
      stat.percentage = pct;
      sumPercentages += pct;
      countedModules++;

      moduleList.push({
        module: mod,
        percentage: pct,
        totalAttempts: stat.totalAttempts,
        correctCount: stat.correctCount
      });

      if (pct < 75) {
        weaknesses.push({
          module: mod,
          proficiencyScore: pct,
          suggestedAction: pct === 0 ? 'Needs Initial Diagnostic / Practice' : 'Requires Targeted Remediation'
        });
      }
    });

    weaknesses.sort((a, b) => a.proficiencyScore - b.proficiencyScore);

    let readinessIndex = 0;
    if (simulationPassed) {
      readinessIndex = 100;
    } else if (lastSimFailed) {
      const postFailSmartQuizzes = studentAttempts.filter(a => {
        const t = new Date(a.submittedAt).getTime();
        return t > failedSimTime && a.quizId && a.quizId.startsWith('smart_quiz_');
      });

      if (postFailSmartQuizzes.length === 0) {
        readinessIndex = 0;
      } else {
        readinessIndex = Math.min(74, Math.round(sumPercentages / (countedModules || 1)));
      }
    } else if (isDiagnosticCompleted) {
      readinessIndex = Math.round(sumPercentages / (countedModules || 1));
    }

    const canTakeSimulation = isDiagnosticCompleted && readinessIndex >= 75;

    return {
      studentId,
      readinessIndex,
      isDiagnosticCompleted,
      simulationPassed,
      canTakeSimulation,
      lastSimFailed,
      modules: moduleList,
      weaknesses,
      totalQuizzesTaken: studentAttempts.length
    };
  }

  function sanitizeQuestionBreakdown(rawList) {
    if (!Array.isArray(rawList) || rawList.length === 0) return [];
    return rawList.slice(0, 500).map((item, idx) => {
      if (!item || typeof item !== 'object') return null;
      return {
        num: Math.max(1, parseInt(item.num, 10) || (idx + 1)),
        questionId: String(item.questionId || item.id || '').slice(0, 64),
        topic: String(item.topic || 'General').slice(0, 160),
        module: String(item.module || 'General').slice(0, 120),
        studentAnswer: String(item.studentAnswer || '').slice(0, 20),
        correctAnswer: String(item.correctAnswer || '').slice(0, 20),
        isCorrect: !!item.isCorrect
      };
    }).filter(Boolean);
  }

  function buildValidatedAttemptDoc(id, currentUser, body, overrides = {}) {
    const totalVal = Math.min(500, Math.max(1, parseInt(overrides.totalQuestions !== undefined ? overrides.totalQuestions : extractAttemptTotal(body), 10) || 1));
    const rawScore = parseInt(overrides.score !== undefined ? overrides.score : extractAttemptScore(body), 10) || 0;
    const scoreVal = Math.min(totalVal, Math.max(0, rawScore));
    const pct = Math.min(100, Math.max(0, Number(overrides.percentage !== undefined ? overrides.percentage : extractAttemptPercentage(body, scoreVal, totalVal)) || 0));
    const passed = overrides.passed !== undefined ? !!overrides.passed : (body.passed !== undefined && body.passed !== null ? !!body.passed : (pct >= 70));
    const timeSecs = Math.min(86400, Math.max(0, parseInt(overrides.timeSpentSeconds !== undefined ? overrides.timeSpentSeconds : (body.timeSpentSeconds || 60), 10) || 60));

    const isAdminRecordingForStudent = currentUser && currentUser.role === 'admin' && body && body.studentId && String(body.studentId).trim() !== '';
    const cleanQuestionBreakdown = sanitizeQuestionBreakdown(overrides.questionBreakdown || (body && body.questionBreakdown));

    return {
      id: String(id).slice(0, 128),
      studentId: String(isAdminRecordingForStudent ? body.studentId : currentUser.id).slice(0, 128),
      studentName: String(
        isAdminRecordingForStudent
          ? (body.studentName || 'Scanned Student')
          : ((currentUser.fullName && currentUser.fullName !== 'Student') ? currentUser.fullName : (body.studentName || 'Student Reviewee'))
      ).slice(0, 200),
      studentEmail: String(isAdminRecordingForStudent ? (body.studentEmail || '') : (currentUser.email || body.studentEmail || '')).slice(0, 254),
      school: String(isAdminRecordingForStudent ? (body.school || 'NEUST') : (currentUser.school || body.school || 'NEUST')).slice(0, 250),
      quizId: String(overrides.quizId || body.quizId || 'custom_quiz').slice(0, 128),
      quizTitle: String(overrides.quizTitle || body.quizTitle || 'Board Prep Quiz').slice(0, 300),
      totalQuestions: totalVal,
      score: scoreVal,
      correctAnswers: scoreVal,
      percentage: pct,
      scorePct: pct,
      passed,
      timeSpentSeconds: timeSecs,
      submittedAt: new Date().toISOString(),
      moduleBreakdown: overrides.moduleBreakdown || body.moduleBreakdown || {},
      ...(cleanQuestionBreakdown.length > 0 ? { questionBreakdown: cleanQuestionBreakdown } : {})
    };
  }

  async function fetchQuizSetsForAdmin(forceServer = false) {
    const opts = forceServer ? { source: 'server' } : undefined;
    try {
      const snap = opts ? await db.collection('quiz_sets').get(opts) : await db.collection('quiz_sets').get();
      const sets = snap.docs.map(d => ({ ...d.data(), id: d.id }));
      setLocal(STORAGE_KEYS.QUIZ_SETS, sets);
      return sets;
    } catch (e) {
      console.warn('[Firestore] Fallback to cached quiz_sets:', e.message);
      return getLocal(STORAGE_KEYS.QUIZ_SETS, []);
    }
  }

  // Force live sync trigger from UI Refresh Live Data button
  if (typeof window !== 'undefined') {
    window.addEventListener('me_force_live_sync', async () => {
      const currentUser = await getAuthenticatedProfile();
      if (!currentUser) return;
      await Promise.all([
        fetchQuizzesForUser(currentUser, true),
        fetchAttemptsForUser(currentUser, true),
        currentUser.role === 'admin' ? fetchUsersForAdmin(true) : Promise.resolve(),
        currentUser.role === 'admin' ? fetchQuizSetsForAdmin(true) : Promise.resolve()
      ]);
      window.dispatchEvent(new CustomEvent('me_live_update', { detail: { type: 'FORCED_SERVER_SYNC' } }));
    });

    // Offline Service Worker Registration (moved from inline HTML for strict CSP compliance)
    if ('serviceWorker' in navigator) {
      const hadController = !!navigator.serviceWorker.controller;
      let updateNotified = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || updateNotified) return;
        updateNotified = true;
        console.log('[Service Worker] New version installed — it will be used on the next visit.');
        if (window.showToast) window.showToast('A new version is ready and will apply on your next visit.', 'info');
      });

      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
          .then(reg => console.log('[Service Worker] Active & Registered:', reg.scope))
          .catch(err => console.warn('[Service Worker] Registration error:', err));
      });
    }

    // Global Anti-Copy / Anti-Paste / Anti-Selection Protection
    const blockClipboardEvent = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.clipboardData && typeof e.clipboardData.setData === 'function') {
        try { e.clipboardData.setData('text/plain', ''); } catch (_) {}
      }
      return false;
    };

    ['copy', 'cut', 'paste', 'contextmenu', 'dragstart'].forEach((evtName) => {
      document.addEventListener(evtName, blockClipboardEvent, true);
      window.addEventListener(evtName, blockClipboardEvent, true);
    });

    document.addEventListener('selectstart', (e) => {
      const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
      if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
    }, true);

    document.addEventListener('keydown', (e) => {
      const key = (e.key || '').toLowerCase();
      const ctrlOrCmd = e.ctrlKey || e.metaKey;
      if (
        (ctrlOrCmd && ['c', 'x', 'v', 'a', 's', 'u', 'p'].includes(key)) ||
        (e.ctrlKey && e.key === 'Insert') ||
        (e.shiftKey && (e.key === 'Insert' || e.key === 'Delete'))
      ) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
    }, true);

    // =========================================================================
    // Silent Anti-Screenshot & Anti-Screen-Recording Protection (No UI Popup)
    // =========================================================================
    let captureCooldownTimer = null;

    const wipeSystemClipboard = () => {
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText('').catch(() => {});
        }
      } catch (_) {}
    };

    const flashSilentCaptureBlock = (holdMs = 500) => {
      if (document.body) {
        document.body.classList.add('screen-capture-blocked');
      }
      if (captureCooldownTimer) clearTimeout(captureCooldownTimer);
      captureCooldownTimer = setTimeout(() => {
        if (document.body) document.body.classList.remove('screen-capture-blocked');
      }, holdMs);
    };

    // 1. Disable Web Screen Capture / Screen Recording API (getDisplayMedia)
    const blockDisplayMedia = () =>
      Promise.reject(new DOMException('Screen recording is disabled.', 'NotAllowedError'));

    try {
      if (navigator.mediaDevices) {
        Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', {
          value: blockDisplayMedia,
          configurable: false,
          writable: false
        });
      }
      if ('getDisplayMedia' in navigator) {
        Object.defineProperty(navigator, 'getDisplayMedia', {
          value: blockDisplayMedia,
          configurable: false,
          writable: false
        });
      }
    } catch (_) {}

    // 2. Block Canvas-based Screenshot Extensions (toDataURL / toBlob)
    try {
      if (typeof HTMLCanvasElement !== 'undefined') {
        HTMLCanvasElement.prototype.toDataURL = function () {
          return 'data:,';
        };
        HTMLCanvasElement.prototype.toBlob = function (cb) {
          if (typeof cb === 'function') cb(null);
        };
      }
    } catch (_) {}

    // 3. Silently Intercept Screenshot & Screen Recording Keyboard Shortcuts
    const isScreenshotOrRecordingKey = (e) => {
      const key = (e.key || '').toLowerCase();
      const code = (e.code || '').toLowerCase();
      const keyCode = e.keyCode || e.which;

      if (key === 'printscreen' || code === 'printscreen' || keyCode === 44) return true;
      if (key === 'f12' || keyCode === 123) return true;
      if (e.metaKey && e.shiftKey && (key === 's' || key === 'r')) return true;
      if (e.metaKey && e.altKey && (key === 'r' || key === 'g')) return true;
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && ['3', '4', '5', '6', '#', '$', '%', '^', 's', 'i', 'j', 'c', 'k'].includes(key)) {
        return true;
      }
      return false;
    };

    const handleCaptureKey = (e) => {
      if (isScreenshotOrRecordingKey(e)) {
        e.preventDefault();
        e.stopPropagation();
        wipeSystemClipboard();
        flashSilentCaptureBlock(500);
        return false;
      }
    };

    window.addEventListener('keydown', handleCaptureKey, true);
    window.addEventListener('keyup', handleCaptureKey, true);
    document.addEventListener('keydown', handleCaptureKey, true);
    document.addEventListener('keyup', handleCaptureKey, true);
  }

  // --- INTERCEPT /api/* REQUESTS WITH FIREBASE AUTH & FIRESTORE ---
  window.fetch = async function(url, options = {}) {
    const urlStr = typeof url === 'string' ? url : (url.url || '');

    if (!urlStr.includes('/api/')) {
      return originalFetch(url, options);
    }

    const method = (options.method || 'GET').toUpperCase();
    let body = {};
    if (options.body) {
      try {
        body = typeof options.body === 'string' ? JSON.parse(options.body) : options.body;
      } catch (e) {}
    }

    function jsonResponse(data, status = 200) {
      return new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // 0. LOGOUT
    if (urlStr.includes('/api/auth/logout') && method === 'POST') {
      stopQuotaTracker(true);
      stopRealtimeListeners();
      clearSessionCaches();
      if (auth) {
        try { await auth.signOut(); } catch (e) {}
      }
      return jsonResponse({ message: 'Signed out successfully' });
    }

    // 1. REGISTER (Firebase Authentication + Pending Student Profile)
    if (urlStr.includes('/api/auth/register') && method === 'POST') {
      const { fullName, studentNumber, section, email, password, school } = body;
      const cleanName = String(fullName || '').trim();
      const cleanStudentNumber = String(studentNumber || '').trim().slice(0, 60);
      const cleanSection = String(section || '').trim().slice(0, 60);
      const cleanEmail = String(email || '').toLowerCase().trim();
      if (!cleanName || !cleanStudentNumber || !cleanSection || !cleanEmail || !password) {
        return jsonResponse({ error: 'Full name, student number, student section, email, and password are required.' }, 400);
      }
      if (String(password).length < 6) {
        return jsonResponse({ error: 'Password must be at least 6 characters long.' }, 400);
      }

      try {
        stopRealtimeListeners();
        const cred = await auth.createUserWithEmailAndPassword(cleanEmail, password);
        try {
          await cred.user.updateProfile({ displayName: cleanName.slice(0, 200) });
        } catch (e) {}

        const newUser = {
          id: cred.user.uid,
          fullName: cleanName.slice(0, 200),
          studentNumber: cleanStudentNumber,
          section: cleanSection,
          email: cleanEmail,
          role: 'student',
          status: 'pending',
          createdDate: new Date().toISOString().split('T')[0],
          school: String(school || 'NEUST').trim().slice(0, 250) || 'NEUST',
          targetExamDate: '2026-10-15',
          diagnosticCompleted: false,
          simulationPassed: false
        };

        await db.collection('users').doc(cred.user.uid).set(newUser);
        await auth.signOut();
        clearSessionCaches();

        return jsonResponse({
          message: 'Registration submitted successfully! Your account is currently awaiting administrator approval. You will be able to log in once an administrator approves your registration.',
          pending: true,
          user: newUser
        });
      } catch (err) {
        return jsonResponse({ error: mapAuthError(err) }, 400);
      }
    }

    // 2. LOGIN (Firebase Authentication + Active Approval Enforcement)
    if (urlStr.includes('/api/auth/login') && method === 'POST') {
      const { email, password } = body;
      const cleanEmail = normalizeLoginEmail(email);
      if (!cleanEmail || !password) {
        return jsonResponse({ error: 'Email and password are required.' }, 400);
      }

      try {
        stopRealtimeListeners();
        const cred = await auth.signInWithEmailAndPassword(cleanEmail, password);
        const snap = await db.collection('users').doc(cred.user.uid).get();

        if (!snap.exists) {
          await auth.signOut();
          clearSessionCaches();
          return jsonResponse({ error: 'Account profile not found or has been removed by an administrator.' }, 403);
        }

        const user = sanitizeUser({ ...snap.data(), id: snap.id });

        if (user.role === 'student' && user.status === 'pending') {
          await auth.signOut();
          clearSessionCaches();
          return jsonResponse({
            error: 'Your account is currently awaiting administrator approval. Please wait for an administrator to verify and activate your registration before logging in.',
            pending: true
          }, 403);
        }

        if (user.status === 'deactivated' || user.status === 'rejected') {
          await auth.signOut();
          clearSessionCaches();
          return jsonResponse({
            error: 'This account has been deactivated or rejected by an administrator. Please contact your instructor or administrator for assistance.',
            deactivated: true
          }, 403);
        }

        setLocal(STORAGE_KEYS.CURRENT_USER, user);
        startRealtimeListeners(user);
        syncQuotaTracker(user, true);
        const idToken = await cred.user.getIdToken();

        return jsonResponse({ message: 'Login successful', token: idToken, user });
      } catch (err) {
        return jsonResponse({ error: mapAuthError(err) }, 401);
      }
    }

    // 3. CURRENT SESSION (GET /api/auth/me)
    if (urlStr.includes('/api/auth/me')) {
      const user = await getAuthenticatedProfile();
      if (!user) {
        clearSessionCaches();
        return jsonResponse({ error: 'Session expired or unauthorized' }, 401);
      }
      return jsonResponse({ user });
    }

    // All remaining endpoints require an active Firebase-authenticated user
    const currentUser = await getAuthenticatedProfile();
    if (!currentUser) {
      return jsonResponse({ error: 'Unauthorized. Please sign in to continue.' }, 401);
    }

    // 3.5 PROFILE UPDATE (PUT /api/auth/profile)
    if (urlStr.includes('/api/auth/profile') && method === 'PUT') {
      const { fullName, studentNumber, section, school, targetExamDate, newPassword } = body;

      if (newPassword) {
        if (String(newPassword).length < 6) {
          return jsonResponse({ error: 'New password must be at least 6 characters long.' }, 400);
        }
        try {
          await auth.currentUser.updatePassword(String(newPassword));
        } catch (err) {
          return jsonResponse({ error: mapAuthError(err) }, 400);
        }
      }

      const updates = { updatedAt: new Date().toISOString() };
      if (fullName && String(fullName).trim()) updates.fullName = String(fullName).trim().slice(0, 200);
      if (studentNumber !== undefined) updates.studentNumber = String(studentNumber || '').trim().slice(0, 60);
      if (section !== undefined) updates.section = String(section || '').trim().slice(0, 60);
      if (school !== undefined) updates.school = String(school || '').trim().slice(0, 250);
      if (targetExamDate) updates.targetExamDate = String(targetExamDate).trim().slice(0, 40);

      try {
        await db.collection('users').doc(currentUser.id).update(updates);
        const updatedUser = sanitizeUser({ ...currentUser, ...updates });
        setLocal(STORAGE_KEYS.CURRENT_USER, updatedUser);
        return jsonResponse({ message: 'Profile updated successfully', user: updatedUser });
      } catch (err) {
        return jsonResponse({ error: 'Failed to update profile: ' + err.message }, 500);
      }
    }

    // 4. ADMIN USER MANAGEMENT (/api/users)
    if (urlStr.includes('/api/users')) {
      if (currentUser.role !== 'admin') {
        return jsonResponse({ error: 'Access denied. Administrator privileges required.' }, 403);
      }

      const cleanUrl = urlStr.split('?')[0].replace(/\/+$/, '');
      const parts = cleanUrl.split('/api/users');
      const subPath = parts[1] ? parts[1].replace(/^\//, '') : '';
      const subSegments = subPath ? subPath.split('/') : [];
      const userId = subPath && subPath !== 'full' && subPath !== 'bulk-daily-limit' && subPath !== 'bulk-expiration' ? decodeURIComponent(subSegments[0]) : (body && body.id);

      // POST /api/users/bulk-expiration (Apply site access expiration date to all or section-filtered student accounts)
      if (method === 'POST' && subPath === 'bulk-expiration') {
        const expPatch = buildExpiryFirestorePatch(body.accessExpiresDate);
        const targetSection = String(body.section || '').trim().toLowerCase();
        const users = await fetchUsersForAdmin(true);
        const students = users.filter(u => {
          if (!u || u.role === 'admin') return false;
          if (targetSection) {
            return String(u.section || '').trim().toLowerCase() === targetSection;
          }
          return true;
        });
        const nowIso = new Date().toISOString();
        let updatedCount = 0;
        try {
          for (let i = 0; i < students.length; i += 400) {
            const batch = db.batch();
            const chunk = students.slice(i, i + 400);
            chunk.forEach(stu => {
              batch.update(db.collection('users').doc(stu.id), {
                ...expPatch,
                updatedAt: nowIso
              });
              updatedCount++;
            });
            await batch.commit();
          }
          const scopeText = targetSection ? `student(s) in section "${body.section}"` : 'student account(s)';
          return jsonResponse({
            message: expPatch.accessExpiresDate
              ? `Site access expiration set to ${expPatch.accessExpiresDate} for ${updatedCount} ${scopeText}.`
              : `Cleared site access expiration (No Expiry) for ${updatedCount} ${scopeText}.`,
            updatedCount,
            accessExpiresDate: expPatch.accessExpiresDate
          });
        } catch (err) {
          return jsonResponse({ error: 'Failed to apply bulk expiration date: ' + err.message }, 500);
        }
      }

      // POST /api/users/bulk-daily-limit (Apply daily limit to all student accounts)
      if (method === 'POST' && subPath === 'bulk-daily-limit') {
        const mins = clampDailyLimitMinutes(body.dailyLimitMinutes);
        const resetUsage = !!body.resetDailyUsage;
        const users = await fetchUsersForAdmin(true);
        const students = users.filter(u => u && u.role !== 'admin');
        const todayKey = getTodayKeyPH();
        const nowIso = new Date().toISOString();
        let updatedCount = 0;
        try {
          for (let i = 0; i < students.length; i += 400) {
            const batch = db.batch();
            const chunk = students.slice(i, i + 400);
            chunk.forEach(stu => {
              const patch = { dailyLimitMinutes: mins, updatedAt: nowIso };
              if (resetUsage) {
                patch.dailyUsageSeconds = 0;
                patch.dailyUsageDate = todayKey;
              }
              batch.update(db.collection('users').doc(stu.id), patch);
              updatedCount++;
            });
            await batch.commit();
          }
          return jsonResponse({
            message: mins > 0
              ? `Daily limit of ${mins} min/day applied to ${updatedCount} student account(s).`
              : `Removed daily usage limit (Unlimited) for ${updatedCount} student account(s).`,
            updatedCount,
            dailyLimitMinutes: mins
          });
        } catch (err) {
          return jsonResponse({ error: 'Failed to apply bulk daily limit: ' + err.message }, 500);
        }
      }

      // POST /api/users/:id/reset-usage (Reset a student's active usage time for today)
      if (method === 'POST' && subSegments.length >= 2 && subSegments[1] === 'reset-usage' && userId) {
        try {
          const todayKey = getTodayKeyPH();
          await db.collection('users').doc(userId).update({
            dailyUsageSeconds: 0,
            dailyUsageDate: todayKey,
            updatedAt: new Date().toISOString()
          });
          return jsonResponse({ message: "Student's daily usage counter has been reset to 0 for today." });
        } catch (err) {
          return jsonResponse({ error: 'Failed to reset daily usage: ' + err.message }, 500);
        }
      }

      if (method === 'GET') {
        const [users, attempts] = await Promise.all([
          fetchUsersForAdmin(),
          fetchAttemptsForUser(currentUser)
        ]);
        const enrichedUsers = users.map(u => {
          const uAttempts = attempts.filter(a => a && (a.studentId === u.id || (u.email && a.studentEmail && u.email.toLowerCase() === a.studentEmail.toLowerCase())));
          const lastAtt = uAttempts[0];
          const analytics = calculateAdaptiveAnalyticsSync(u, uAttempts);
          const passedCount = uAttempts.filter(a => a.passed).length;
          const failedCount = uAttempts.length - passedCount;
          const avgScore = uAttempts.length > 0
            ? Math.round(uAttempts.reduce((acc, a) => acc + (a.percentage !== undefined ? a.percentage : (a.scorePct || a.score || 0)), 0) / uAttempts.length)
            : 0;

          return {
            ...u,
            attempts: uAttempts,
            stats: {
              totalAttempts: uAttempts.length,
              passedCount,
              failedCount,
              avgScore
            },
            readinessIndex: analytics.readinessIndex,
            totalQuizzesTaken: uAttempts.length,
            lastActive: lastAtt ? lastAtt.submittedAt : u.createdDate || 'Never'
          };
        });
        return jsonResponse({ users: enrichedUsers });
      }

      if (method === 'POST') {
        const { fullName, studentNumber, section, email, password, school, targetExamDate, dailyLimitMinutes, accessExpiresDate } = body;
        const cleanDailyLimit = clampDailyLimitMinutes(dailyLimitMinutes);
        const cleanExpiryDate = normalizeExpiryDateStr(accessExpiresDate);
        const expPatch = cleanExpiryDate ? buildExpiryFirestorePatch(cleanExpiryDate) : {};
        const cleanName = String(fullName || '').trim();
        const cleanStudentNumber = String(studentNumber || '').trim().slice(0, 60);
        const cleanSection = String(section || '').trim().slice(0, 60);
        const cleanEmail = String(email || '').toLowerCase().trim();
        if (!cleanName || !cleanEmail || !password) {
          return jsonResponse({ error: 'Full name, email, and password are required.' }, 400);
        }
        if (String(password).length < 6) {
          return jsonResponse({ error: 'Password must be at least 6 characters long.' }, 400);
        }

        try {
          const secAuth = getSecondaryAuth();
          const cred = await secAuth.createUserWithEmailAndPassword(cleanEmail, String(password));
          try { await cred.user.updateProfile({ displayName: cleanName.slice(0, 200) }); } catch (e) {}
          const newUid = cred.user.uid;
          await secAuth.signOut();

          const newUser = {
            id: newUid,
            fullName: cleanName.slice(0, 200),
            ...(cleanStudentNumber ? { studentNumber: cleanStudentNumber } : {}),
            ...(cleanSection ? { section: cleanSection } : {}),
            email: cleanEmail,
            role: 'student',
            status: 'active',
            school: String(school || 'NEUST').trim().slice(0, 250) || 'NEUST',
            createdDate: new Date().toISOString().split('T')[0],
            targetExamDate: String(targetExamDate || '2026-10-15').slice(0, 40),
            diagnosticCompleted: false,
            simulationPassed: false,
            ...(cleanDailyLimit > 0 ? { dailyLimitMinutes: cleanDailyLimit } : {}),
            ...(cleanExpiryDate ? expPatch : {})
          };

          await db.collection('users').doc(newUid).set(newUser);
          return jsonResponse({ message: 'User account created successfully', user: newUser });
        } catch (err) {
          return jsonResponse({ error: mapAuthError(err) }, 400);
        }
      }

      if (method === 'PUT') {
        const id = userId;
        if (!id) return jsonResponse({ error: 'User ID is required' }, 400);

        const users = await fetchUsersForAdmin();
        const target = users.find(u => u.id === id);
        if (!target) return jsonResponse({ error: 'User not found' }, 404);

        if (body.role === 'admin' && target.role !== 'admin') {
          const adminCount = users.filter(u => u.role === 'admin').length;
          if (adminCount >= 4) {
            return jsonResponse({ error: 'Maximum limit of 4 administrators reached. Only 4 admin accounts are allowed on this platform.' }, 400);
          }
        }

        const updates = { updatedAt: new Date().toISOString() };
        if (body.fullName && String(body.fullName).trim()) updates.fullName = String(body.fullName).trim().slice(0, 200);
        if (body.studentNumber !== undefined) updates.studentNumber = String(body.studentNumber || '').trim().slice(0, 60);
        if (body.section !== undefined) updates.section = String(body.section || '').trim().slice(0, 60);
        if (body.role && ['student', 'admin'].includes(body.role)) updates.role = body.role;
        if (body.status && ['pending', 'active', 'deactivated', 'rejected'].includes(body.status)) updates.status = body.status;
        if (body.school !== undefined) updates.school = String(body.school || '').trim().slice(0, 250);
        if (body.targetExamDate) updates.targetExamDate = String(body.targetExamDate).trim().slice(0, 40);
        if (body.dailyLimitMinutes !== undefined) {
          updates.dailyLimitMinutes = clampDailyLimitMinutes(body.dailyLimitMinutes);
        }
        if (body.resetDailyUsage) {
          updates.dailyUsageSeconds = 0;
          updates.dailyUsageDate = getTodayKeyPH();
        }
        if (body.accessExpiresDate !== undefined) {
          Object.assign(updates, buildExpiryFirestorePatch(body.accessExpiresDate));
        }

        try {
          await db.collection('users').doc(id).update(updates);
          const updatedUser = sanitizeUser({ ...target, ...updates });
          return jsonResponse({ message: 'User updated successfully', user: updatedUser });
        } catch (err) {
          return jsonResponse({ error: 'Failed to update user: ' + err.message }, 500);
        }
      }

      if (method === 'DELETE') {
        const id = userId;
        if (!id) return jsonResponse({ error: 'User ID is required' }, 400);
        if (currentUser.id === id) {
          return jsonResponse({ error: 'You cannot delete your own active administrator account.' }, 400);
        }
        const users = await fetchUsersForAdmin();
        const targetUser = users.find(u => u.id === id);
        if (targetUser && targetUser.role === 'admin') {
          return jsonResponse({ error: 'System Protection: Administrator accounts cannot be deleted directly to maintain platform stability.' }, 400);
        }

        try {
          await db.collection('deleted_users').doc(id).set({
            id: String(id).slice(0, 128),
            deletedAt: new Date().toISOString(),
            deletedBy: String(currentUser.email || currentUser.fullName || 'admin').slice(0, 254)
          });
          await db.collection('users').doc(id).delete();
          return jsonResponse({ message: 'User account permanently deleted successfully' });
        } catch (err) {
          return jsonResponse({ error: 'Failed to delete user: ' + err.message }, 500);
        }
      }
    }

    // 5. ATTEMPTS LIST (GET /api/attempts)
    if (urlStr.includes('/api/attempts') && method === 'GET') {
      const attempts = await fetchAttemptsForUser(currentUser);
      return jsonResponse({ attempts });
    }

    // 6. RECORD ATTEMPT (POST /api/attempts)
    if (urlStr.includes('/api/attempts') && method === 'POST') {
      const attemptId = `att_${Date.now()}`;
      const newAttempt = buildValidatedAttemptDoc(attemptId, currentUser, body);

      try {
        await db.collection('attempts').doc(attemptId).set(newAttempt);
        const localAttempts = getLocal(STORAGE_KEYS.ATTEMPTS, []);
        localAttempts.unshift(newAttempt);
        setLocal(STORAGE_KEYS.ATTEMPTS, localAttempts);
        return jsonResponse({ message: 'Quiz attempt recorded in Cloud Database', attempt: newAttempt });
      } catch (err) {
        return jsonResponse({ error: 'Failed to save attempt: ' + err.message }, 500);
      }
    }

    // Enforce Site Access Expiration Date & Daily Active Usage Quota on study/exam endpoints for students
    if (currentUser.role !== 'admin') {
      const expState = computeAccessExpiryState(currentUser);
      const qState = syncQuotaTracker(currentUser, false);
      const isQuotaProtectedEndpoint =
        (urlStr.includes('/api/questions') && method === 'GET' && !urlStr.includes('/api/questions/stats')) ||
        urlStr.includes('/api/adaptive/diagnostic/start') ||
        urlStr.includes('/api/adaptive/smart-quiz/start') ||
        urlStr.includes('/api/adaptive/simulation/start');
      if (expState.isExpired && isQuotaProtectedEndpoint) {
        return jsonResponse({
          error: `Your site usage access expired on ${expState.expiresDate}. Please contact your administrator to renew your account.`,
          accessExpired: true,
          expiresDate: expState.expiresDate
        }, 403);
      }
      if (qState.isExhausted && isQuotaProtectedEndpoint) {
        return jsonResponse({
          error: 'Your daily active usage limit has been reached. Access resets automatically at 12:00 AM PHT.',
          quotaExceeded: true,
          quota: qState
        }, 403);
      }
    }

    // 7. DIAGNOSTIC START
    if (urlStr.includes('/api/adaptive/diagnostic/start') && method === 'POST') {
      const questions = (window.INITIAL_QUESTIONS || []).filter(q => q.ID !== 'Total' && q.QuestionText && q.QuestionText.trim() !== '');
      let diagnosticQuestions = [];
      CORE_MODULES.forEach(mod => {
        const modQuestions = questions.filter(q => normalizeModule(q.Module) === mod);
        const sample = [...modQuestions].sort(() => 0.5 - Math.random()).slice(0, 17);
        diagnosticQuestions = diagnosticQuestions.concat(sample);
      });
      diagnosticQuestions = diagnosticQuestions.slice(0, 100);
      return jsonResponse({
        quizId: 'diagnostic_assessment',
        title: 'Diagnostic Benchmark Exam (100 Questions)',
        durationMins: 90,
        passingScorePct: 75,
        totalQuestions: diagnosticQuestions.length,
        questions: diagnosticQuestions
      });
    }

    // 8. DIAGNOSTIC SUBMIT
    if (urlStr.includes('/api/adaptive/diagnostic/submit') && method === 'POST') {
      const { userAnswers = {}, timeSpentSeconds, questionDetails } = body;
      const questions = questionDetails || [];
      let correct = 0;
      const moduleBreakdown = {};

      questions.forEach(q => {
        const isCorrect = String(userAnswers[q.ID] || '').trim().toUpperCase() === String(q.CorrectAnswer || '').trim().toUpperCase();
        if (isCorrect) correct++;
        const mod = normalizeModule(q.Module);
        if (!moduleBreakdown[mod]) moduleBreakdown[mod] = { total: 0, correct: 0 };
        moduleBreakdown[mod].total++;
        if (isCorrect) moduleBreakdown[mod].correct++;
      });

      const total = questions.length || 100;
      const scorePct = Math.round((correct / total) * 100);
      const passed = scorePct >= 75;
      const attemptId = `att_diag_${Date.now()}`;

      const attempt = buildValidatedAttemptDoc(attemptId, currentUser, body, {
        quizId: 'diagnostic_assessment',
        quizTitle: 'Comprehensive Licensure Diagnostic Exam',
        totalQuestions: total,
        score: correct,
        percentage: scorePct,
        passed,
        timeSpentSeconds,
        moduleBreakdown
      });

      try {
        await db.collection('attempts').doc(attemptId).set(attempt);
        await db.collection('users').doc(currentUser.id).update({
          diagnosticCompleted: true,
          diagnosticScore: correct,
          diagnosticDate: new Date().toISOString().split('T')[0],
          updatedAt: new Date().toISOString()
        });
        setLocal(STORAGE_KEYS.CURRENT_USER, { ...currentUser, diagnosticCompleted: true, diagnosticScore: correct });
        return jsonResponse({ message: 'Diagnostic Exam recorded in Cloud Database', attempt });
      } catch (err) {
        return jsonResponse({ error: 'Failed to record diagnostic exam: ' + err.message }, 500);
      }
    }

    // 9. ADAPTIVE ANALYTICS
    if (urlStr.includes('/api/adaptive/analytics')) {
      const myAttempts = (await fetchAttemptsForUser(currentUser)).filter(a => a.studentId === currentUser.id);
      const analytics = calculateAdaptiveAnalyticsSync(currentUser, myAttempts);
      return jsonResponse(analytics);
    }

    // 10. SMART QUIZ FETCH
    if (urlStr.includes('/api/adaptive/smart-quiz') && method === 'GET') {
      const myAttempts = (await fetchAttemptsForUser(currentUser)).filter(a => a.studentId === currentUser.id);
      const analytics = calculateAdaptiveAnalyticsSync(currentUser, myAttempts);

      const questions = (window.INITIAL_QUESTIONS || []).filter(q => q.ID !== 'Total' && q.QuestionText && q.QuestionText.trim() !== '');
      const weakModules = analytics.weaknesses.map(w => w.module);
      const targetWeakness = weakModules.length > 0 ? weakModules[0] : CORE_MODULES[0];
      const targetQuestions = questions.filter(q => normalizeModule(q.Module) === targetWeakness);
      const quizQuestions = [...targetQuestions].sort(() => 0.5 - Math.random()).slice(0, 15);

      return jsonResponse({
        quizId: `smart_quiz_${Date.now()}`,
        title: `Targeted Remediation Smart Quiz: ${targetWeakness}`,
        targetModule: targetWeakness,
        durationMins: 20,
        passingScorePct: 75,
        totalQuestions: quizQuestions.length,
        questions: quizQuestions
      });
    }

    // 11. SMART QUIZ SUBMIT
    if (urlStr.includes('/api/adaptive/smart-quiz/submit') && method === 'POST') {
      const { userAnswers = {}, timeSpentSeconds, questionDetails, targetModule } = body;
      const questions = questionDetails || [];
      let correct = 0;
      const moduleBreakdown = {};

      questions.forEach(q => {
        const isCorrect = String(userAnswers[q.ID] || '').trim().toUpperCase() === String(q.CorrectAnswer || '').trim().toUpperCase();
        if (isCorrect) correct++;
        const mod = normalizeModule(q.Module);
        if (!moduleBreakdown[mod]) moduleBreakdown[mod] = { total: 0, correct: 0 };
        moduleBreakdown[mod].total++;
        if (isCorrect) moduleBreakdown[mod].correct++;
      });

      const total = questions.length || 15;
      const scorePct = Math.round((correct / total) * 100);
      const passed = scorePct >= 75;
      const attemptId = `att_smart_${Date.now()}`;

      const attempt = buildValidatedAttemptDoc(attemptId, currentUser, body, {
        quizId: `smart_quiz_${Date.now()}`,
        quizTitle: `Targeted Smart Quiz - ${targetModule || 'Remediation'}`,
        totalQuestions: total,
        score: correct,
        percentage: scorePct,
        passed,
        timeSpentSeconds,
        moduleBreakdown
      });

      try {
        await db.collection('attempts').doc(attemptId).set(attempt);
        const myAttempts = [attempt, ...(await fetchAttemptsForUser(currentUser)).filter(a => a.studentId === currentUser.id && a.id !== attemptId)];
        const analytics = calculateAdaptiveAnalyticsSync(currentUser, myAttempts);
        return jsonResponse({ message: 'Smart-Quiz saved to Cloud Database and Readiness Recalculated.', attempt, analytics });
      } catch (err) {
        return jsonResponse({ error: 'Failed to save Smart-Quiz: ' + err.message }, 500);
      }
    }

    // 12. SIMULATION START
    if (urlStr.includes('/api/adaptive/simulation/start') && method === 'POST') {
      const myAttempts = (await fetchAttemptsForUser(currentUser)).filter(a => a.studentId === currentUser.id);
      const analytics = calculateAdaptiveAnalyticsSync(currentUser, myAttempts);

      if (!analytics.canTakeSimulation) {
        return jsonResponse({ error: 'You must attain a minimum 75% Board Readiness Index to unlock the Simulated Licensure Exam.' }, 403);
      }
      const questions = (window.INITIAL_QUESTIONS || []).filter(q => q.ID !== 'Total' && q.QuestionText && q.QuestionText.trim() !== '');
      const simQuestions = [...questions].sort(() => 0.5 - Math.random()).slice(0, 100);
      return jsonResponse({
        quizId: 'board_exam_simulation',
        title: 'Full Licensure Examination Simulation',
        durationMins: 240,
        passingScorePct: 70,
        totalQuestions: simQuestions.length,
        questions: simQuestions
      });
    }

    // 13. SIMULATION SUBMIT
    if (urlStr.includes('/api/adaptive/simulation/submit') && method === 'POST') {
      const { userAnswers = {}, timeSpentSeconds, questionDetails } = body;
      const questions = questionDetails || [];
      let correct = 0;
      const moduleBreakdown = {};

      questions.forEach(q => {
        const isCorrect = String(userAnswers[q.ID] || '').trim().toUpperCase() === String(q.CorrectAnswer || '').trim().toUpperCase();
        if (isCorrect) correct++;
        const mod = normalizeModule(q.Module);
        if (!moduleBreakdown[mod]) moduleBreakdown[mod] = { total: 0, correct: 0 };
        moduleBreakdown[mod].total++;
        if (isCorrect) moduleBreakdown[mod].correct++;
      });

      const total = questions.length || 100;
      const scorePct = Math.round((correct / total) * 100);
      const passed = scorePct >= 70;
      const attemptId = `att_sim_${Date.now()}`;

      const attempt = buildValidatedAttemptDoc(attemptId, currentUser, body, {
        quizId: 'board_exam_simulation',
        quizTitle: 'Full Licensure Exam Simulation',
        totalQuestions: total,
        score: correct,
        percentage: scorePct,
        passed,
        timeSpentSeconds,
        moduleBreakdown
      });

      try {
        await db.collection('attempts').doc(attemptId).set(attempt);
        await db.collection('users').doc(currentUser.id).update({
          simulationPassed: passed,
          simulationScore: scorePct,
          updatedAt: new Date().toISOString()
        });
        setLocal(STORAGE_KEYS.CURRENT_USER, { ...currentUser, simulationPassed: passed });
        const msg = passed
          ? 'Congratulations! You have passed the Licensure Exam Simulation!'
          : 'Simulation score recorded. Continuous Feedback Loop engaged for Unlimited Remediation.';
        return jsonResponse({ message: msg, attempt });
      } catch (err) {
        return jsonResponse({ error: 'Failed to save simulation exam: ' + err.message }, 500);
      }
    }

    // 14. STATS (GET /api/questions/stats)
    if (urlStr.includes('/api/questions/stats')) {
      const deletedQIds = new Set(getLocal(STORAGE_KEYS.DELETED_QUESTIONS, []));
      const questions = (window.INITIAL_QUESTIONS || []).filter(q => q && q.ID !== 'Total' && !deletedQIds.has(String(q.ID)) && q.QuestionText && q.QuestionText.trim() !== '');
      const [quizzes, attempts] = await Promise.all([
        fetchQuizzesForUser(currentUser),
        fetchAttemptsForUser(currentUser)
      ]);
      const modules = [...new Set(questions.map(q => q.Module).filter(Boolean))];
      const batches = new Set(questions.map(q => q.BatchNumber).filter(Boolean));
      const publishedCount = quizzes.filter(q => q && q.status === 'published').length;

      return jsonResponse({
        totalQuestions: questions.length,
        reviewedQuestions: questions.length,
        totalBatchesCompleted: batches.size || 63,
        totalModules: modules.length,
        totalQuizzes: quizzes.length,
        publishedQuizzesCount: publishedCount,
        totalAttempts: attempts.length,
        totalAttemptsCount: attempts.length,
        modules
      });
    }

    // 15. QUESTIONS (GET, POST, PUT, DELETE /api/questions)
    if (urlStr.includes('/api/questions')) {
      const deletedQIds = new Set(getLocal(STORAGE_KEYS.DELETED_QUESTIONS, []));

      if (method === 'GET') {
        const allQuestions = (window.INITIAL_QUESTIONS || []).filter(
          q => q && q.ID !== 'Total' && !deletedQIds.has(String(q.ID)) && q.QuestionText && q.QuestionText.trim() !== ''
        );

        const params = {};
        const qIndex = urlStr.indexOf('?');
        if (qIndex !== -1) {
          const queryStr = urlStr.slice(qIndex + 1);
          const pairs = queryStr.split('&');
          for (const p of pairs) {
            if (!p) continue;
            const eqIdx = p.indexOf('=');
            const k = eqIdx !== -1 ? p.slice(0, eqIdx) : p;
            const v = eqIdx !== -1 ? p.slice(eqIdx + 1) : '';
            try {
              params[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
            } catch (e) {
              params[k] = v;
            }
          }
        }

        let filtered = [...allQuestions];

        if (params.ids) {
          const idList = params.ids.split(',').map(i => String(i).trim());
          const matched = filtered.filter(q => idList.includes(String(q.ID)));
          return jsonResponse({
            total: matched.length,
            page: 1,
            pageSize: matched.length,
            totalPages: 1,
            questions: matched
          });
        }

        if (params.module) {
          const targetModules = params.module.split(',').map(m => m.toLowerCase().trim()).filter(Boolean);
          if (targetModules.length > 0) {
            filtered = filtered.filter(q => {
              if (!q.Module) return false;
              const qMod = q.Module.toLowerCase();
              return targetModules.some(tm => qMod.includes(tm) || tm.includes(qMod));
            });
          }
        }

        const getCanonicalTopicForEngine = (q) => {
          if (!q) return 'General';
          const mod = String(q.Module || '');
          const cmap = String(q.CurriculumMapID || '').toLowerCase();
          const top = String(q.Topic || '').toLowerCase();

          if (mod.includes('Module 1')) {
            if (cmap.includes('ppe-01-fuels') || top.includes('fuel') || top.includes('combustion')) return 'Fuels and Combustion';
            if (cmap.includes('ppe-02-variable') || top.includes('variable load')) return 'Variable Load Problems';
            if (cmap.includes('ppe-04') || top.includes('internal combustion') || top.includes('nternal combustion')) return 'Internal Combustion Engines';
            if (cmap.includes('ppe-05') || top.includes('heat transfer')) return 'Heat Transfer & Equipment';
            if (top.includes('fluid') || top.includes('nozzle') || top.includes('propeller') || top.includes('machinery') || top.includes('units') || top.includes('electrical') || top.includes('physics')) return 'Fluid Mechanics, Machinery & Units';
            return 'Engineering Thermodynamics';
          }
          if (mod.includes('Module 2')) {
            if (cmap.includes('ppe-09') || top.includes('steam power')) return 'Steam Power Plant';
            if (cmap.includes('ppe-06') || top.includes('diesel') || top.includes('internal combustion')) return 'Internal Combustion & Diesel Power Plant';
            if (cmap.includes('ppe-07') || top.includes('gas turbine')) return 'Gas Turbine Power Plant';
            if (cmap.includes('ppe-10') || top.includes('hydro')) return 'Hydro-Electric Power Plant';
            if (cmap.includes('ppe-11') || top.includes('geothermal')) return 'Geothermal Power Plant';
            if (cmap.includes('ppe-12') || top.includes('nuclear')) return 'Nuclear Power Plant';
            if (cmap.includes('ppe-13') || top.includes('non-conventional')) return 'Non-Conventional Sources of Energy';
            if (cmap.includes('ppe-08') || top.includes('combined cycle')) return 'Combined Cycle Power Plant';
            if (top.includes('chimney') || top.includes('smokestack') || top.includes('draft')) return 'Chimney, Smokestack & Draft System';
            if (top.includes('variable load')) return 'Variable Load Problems';
            if (cmap.includes('ppe-14') || cmap.includes('ppe-15') || top.includes('piping') || top.includes('instrumentation')) return 'Piping System, Instrumentation & Control';
            return 'Power Plant Design & General';
          }
          if (mod.includes('Module 3')) {
            if (top.includes('pump')) return 'Pumps';
            if (top.includes('compressor')) return 'Gas Compressors';
            if (top.includes('fan') || top.includes('blower')) return 'Fans and Blowers';
            if (cmap.includes('ppe-21') || top.includes('environmental') || top.includes('pollution')) return 'Environmental Engineering & Pollution Control';
            if (cmap.includes('ppe-17') || top.includes('safety')) return 'Industrial Safety & Accident Prevention';
            if (cmap.includes('ppe-20') || top.includes('lubrication') || top.includes('piping') || top.includes('process')) return 'Industrial Lubrication, Piping & Processes';
            return 'Fluid Machineries Principles & Operation';
          }
          if (mod.includes('Module 4')) {
            if (cmap.includes('ppe-24') || top.includes('pump')) return 'Pumps';
            if (cmap.includes('ppe-26') || top.includes('compressor')) return 'Gas Compressors';
            if (cmap.includes('ppe-31') || top.includes('foundation')) return 'Machinery Foundation';
            if (cmap.includes('ppe-27') || top.includes('chimney') || top.includes('draft')) return 'Chimney, Smokestack & Draft System';
            if (cmap.includes('ppe-30') || cmap.includes('ppe-15') || top.includes('instrumentation')) return 'Industrial Instrumentation & Control';
            if (cmap.includes('ppe-32') || top.includes('machinery performance') || top.includes('d.c')) return 'A.C. and D.C. Machinery Performance';
            if (cmap.includes('ppe-25') || top.includes('cooling tower')) return 'Cooling Towers & Water Cooling Equipment';
            if (cmap.includes('ppe-28') || top.includes('heat transfer')) return 'Heat Transfer Equipment';
            if (cmap.includes('ppe-22') || cmap.includes('ppe-23') || top.includes('dryer') || top.includes('fan')) return 'Dryers, Fans & Blowers';
            return 'Industrial Processes & Plant Design';
          }
          if (mod.includes('Module 5')) {
            if (cmap.includes('ppe-34') || top.includes('principles of')) return 'Principles of Different Refrigeration Systems';
            if (cmap.includes('ppe-36') || top.includes('ice plant') || top.includes('cold storage')) return 'Basic Design of Ice Plants & Cold Storage';
            if (cmap.includes('ppe-35') || top.includes('cooling load')) return 'Determination of Cooling Loads';
            if (top.includes('compressor') || top.includes('piping') || top.includes('instrumentation') || top.includes('safety')) return 'Refrigeration Compressors, Piping & Controls';
            return 'Design, Selection & Specification of Refrigeration Plants';
          }
          if (mod.includes('Module 6')) {
            if (cmap.includes('ppe-39') || cmap.includes('ppe-38') || top.includes('psychrometr')) return 'Psychrometric Properties of Air';
            if (cmap.includes('ppe-44') || top.includes('cooling load')) return 'Cooling Load Calculations & Determination';
            if (cmap.includes('ppe-42') || top.includes('air distribution') || top.includes('duct')) return 'Air Distribution & Duct Design';
            if (cmap.includes('ppe-43') || top.includes('drying') || top.includes('dryer') || top.includes('ventilation')) return 'Drying, Heating, Ventilation & Dryers';
            if (cmap.includes('ppe-40') || top.includes('various air')) return 'Various Air Conditioning Processes';
            if (cmap.includes('ppe-41') || top.includes('human comfort')) return 'Factors Affecting Human Comfort';
            if (top.includes('cooling tower')) return 'Cooling Towers & Water Cooling Equipment';
            return 'Selection & Specification of Air-Conditioning Plants';
          }
          if (top.includes('refrigeration') || top.includes('psychrometr')) return 'Refrigeration & Instrumentation Controls';
          if (top.includes('chemistry') || top.includes('physics') || top.includes('science') || top.includes('units')) return 'General Engineering, Physics & Chemistry';
          return 'Power Plant & Thermodynamics General';
        };

        if (params.topics) {
          const targetTopics = params.topics.split('||').map(t => t.toLowerCase().trim()).filter(Boolean);
          if (targetTopics.length > 0) {
            filtered = filtered.filter(q => {
              const canon = getCanonicalTopicForEngine(q).toLowerCase();
              const rawT = String(q.Topic || '').toLowerCase();
              const rawS = String(q.Subtopic || '').toLowerCase();
              return targetTopics.some(tt => canon === tt || canon.includes(tt) || rawT === tt || rawS === tt);
            });
          }
        }

        if (params.status) {
          if (params.status === 'reviewed') {
            filtered = filtered.filter(q => q.AIReviewStatus && q.AIReviewStatus !== '');
          } else if (params.status === 'pending') {
            filtered = filtered.filter(q => !q.AIReviewStatus || q.AIReviewStatus === '');
          } else {
            filtered = filtered.filter(q => q.AIReviewStatus === params.status);
          }
        }

        if (params.batch) {
          filtered = filtered.filter(q => String(q.BatchNumber) === String(params.batch));
        }

        if (params.search) {
          const s = params.search.toLowerCase().trim();
          filtered = filtered.filter(q =>
            (q.QuestionText && q.QuestionText.toLowerCase().includes(s)) ||
            (q.ID && String(q.ID).includes(s)) ||
            (q.Topic && q.Topic.toLowerCase().includes(s)) ||
            (q.Subtopic && q.Subtopic.toLowerCase().includes(s)) ||
            (q.Module && q.Module.toLowerCase().includes(s)) ||
            (q.Explanation && q.Explanation.toLowerCase().includes(s)) ||
            (q.CompleteSolution && q.CompleteSolution.toLowerCase().includes(s)) ||
            (q.References && q.References.toLowerCase().includes(s))
          );
        }

        const isSolvingItem = (q) => {
          const t = String((q && q.Type) || '').toLowerCase();
          return t === 'problems' || t === 'problem' || t === 'solving' || t.includes('solving') || t.includes('problem');
        };

        const solvingAvailable = filtered.filter(isSolvingItem).length;
        const elementAvailable = filtered.length - solvingAvailable;

        if (params.type) {
          const tFilter = String(params.type).toLowerCase().trim();
          if (tFilter === 'solving' || tFilter === 'problems' || tFilter === 'problem') {
            filtered = filtered.filter(isSolvingItem);
          } else if (tFilter === 'element' || tFilter === 'elements') {
            filtered = filtered.filter(q => !isSolvingItem(q));
          }
        }

        if (params.solvingCount !== undefined || params.elementCount !== undefined) {
          const sCount = Math.max(0, parseInt(params.solvingCount, 10) || 0);
          const eCount = Math.max(0, parseInt(params.elementCount, 10) || 0);
          let solvingPool = filtered.filter(isSolvingItem);
          let elementPool = filtered.filter(q => !isSolvingItem(q));
          if (params.random === 'true') {
            solvingPool = [...solvingPool].sort(() => 0.5 - Math.random());
            elementPool = [...elementPool].sort(() => 0.5 - Math.random());
          }
          const combined = [
            ...solvingPool.slice(0, sCount),
            ...elementPool.slice(0, eCount)
          ];
          const finalQuestions = params.random === 'true'
            ? [...combined].sort(() => 0.5 - Math.random())
            : combined;
          return jsonResponse({
            total: finalQuestions.length,
            page: 1,
            pageSize: finalQuestions.length,
            totalPages: 1,
            solvingAvailable,
            elementAvailable,
            questions: finalQuestions
          });
        }

        if (params.random === 'true') {
          filtered = [...filtered].sort(() => 0.5 - Math.random());
        }

        const total = filtered.length;
        if (params.limit) {
          const pageSize = Math.max(1, parseInt(params.limit, 10) || 50);
          const pageNum = Math.max(1, parseInt(params.page, 10) || 1);
          const startIdx = (pageNum - 1) * pageSize;
          const paginated = filtered.slice(startIdx, startIdx + pageSize);
          return jsonResponse({
            total,
            page: pageNum,
            pageSize,
            totalPages: Math.ceil(total / pageSize) || 1,
            solvingAvailable,
            elementAvailable,
            questions: paginated
          });
        }

        return jsonResponse({
          total,
          page: 1,
          pageSize: total,
          totalPages: 1,
          solvingAvailable,
          elementAvailable,
          questions: filtered
        });
      }

      // Admin Question Mutations
      if (currentUser.role !== 'admin') {
        return jsonResponse({ error: 'Access denied. Administrator privileges required.' }, 403);
      }

      const cleanUrl = urlStr.split('?')[0].replace(/\/+$/, '');
      const qParts = cleanUrl.split('/api/questions');
      const qSub = qParts[1] ? qParts[1].replace(/^\//, '') : '';
      const qId = qSub ? decodeURIComponent(qSub.split('/')[0]) : (body && body.ID);

      if (method === 'POST') {
        if (!body.QuestionText || !body.OptionA || !body.OptionB || !body.CorrectAnswer) {
          return jsonResponse({ error: 'Question text, Option A, Option B, and Correct Answer are required.' }, 400);
        }
        const list = window.INITIAL_QUESTIONS || [];
        const maxId = list.reduce((max, item) => Math.max(max, parseInt(item && item.ID, 10) || 0), 0);
        const newId = String(maxId + 1);
        const createdQ = {
          ID: newId,
          Type: String(body.Type || 'Multiple Choice'),
          Module: String(body.Module || CORE_MODULES[0]),
          Topic: String(body.Topic || 'Power Plant Elements'),
          Difficulty: String(body.Difficulty || 'Medium'),
          DifficultyValue: String(body.DifficultyValue || '3'),
          QuestionText: String(body.QuestionText).slice(0, 10000),
          OptionA: String(body.OptionA),
          OptionB: String(body.OptionB),
          OptionC: String(body.OptionC || ''),
          OptionD: String(body.OptionD || ''),
          CorrectAnswer: String(body.CorrectAnswer).slice(0, 50),
          Explanation: String(body.Explanation || ''),
          CompleteSolution: String(body.CompleteSolution || body.Explanation || ''),
          References: String(body.References || ''),
          AIReviewStatus: 'Verified-No Change',
          AIReviewedDate: new Date().toISOString().split('T')[0],
          BatchNumber: String(body.BatchNumber || 'Manual')
        };
        await db.collection('questions').doc(newId).set(createdQ);
        if (Array.isArray(window.INITIAL_QUESTIONS)) {
          window.INITIAL_QUESTIONS.unshift(createdQ);
        }
        return jsonResponse({ message: 'Question created successfully', question: createdQ });
      }

      if (method === 'PUT' && qId) {
        const list = window.INITIAL_QUESTIONS || [];
        const idx = list.findIndex(item => item && String(item.ID) === String(qId));
        const existing = idx !== -1 ? list[idx] : { ID: String(qId) };
        const updatedQ = {
          ...existing,
          ...body,
          ID: String(qId),
          QuestionText: String(body.QuestionText || existing.QuestionText || '').slice(0, 10000),
          CorrectAnswer: String(body.CorrectAnswer || existing.CorrectAnswer || 'A').slice(0, 50)
        };
        await db.collection('questions').doc(String(qId)).set(updatedQ);
        if (idx !== -1) window.INITIAL_QUESTIONS[idx] = updatedQ;
        return jsonResponse({ message: 'Question updated successfully', question: updatedQ });
      }

      if (method === 'DELETE' && qId) {
        await db.collection('deleted_questions').doc(String(qId)).set({
          id: String(qId).slice(0, 64),
          deletedAt: new Date().toISOString(),
          deletedBy: String(currentUser.email || 'admin').slice(0, 254)
        });
        try { await db.collection('questions').doc(String(qId)).delete(); } catch (e) {}
        deletedQIds.add(String(qId));
        setLocal(STORAGE_KEYS.DELETED_QUESTIONS, Array.from(deletedQIds));
        return jsonResponse({ message: 'Question deleted successfully' });
      }
    }

    // 16. QUIZZES SECTION (/api/quizzes)
    if (urlStr.includes('/api/quizzes')) {
      const cleanUrl = urlStr.split('?')[0].replace(/\/+$/, '');
      const parts = cleanUrl.split('/api/quizzes');
      const subPath = parts[1] ? parts[1].replace(/^\//, '') : '';
      const quizId = subPath ? decodeURIComponent(subPath.split('/')[0]) : (body && body.id);

      if (method === 'GET') {
        const [quizzes, attempts] = await Promise.all([
          fetchQuizzesForUser(currentUser),
          fetchAttemptsForUser(currentUser)
        ]);
        const myAttempts = attempts.filter(a => a && a.studentId === currentUser.id);

        const enriched = quizzes.map(q => {
          const quizAtts = attempts.filter(a => a.quizId === q.id);
          const total = quizAtts.length;
          const avg = total > 0 ? Math.round(quizAtts.reduce((acc, a) => acc + (a.scorePct || a.percentage || 0), 0) / total) : 0;
          return { ...q, totalAttempts: total, avgScorePct: avg };
        });
        return jsonResponse({ quizzes: enriched, myAttempts });
      }

      if (currentUser.role !== 'admin') {
        return jsonResponse({ error: 'Access denied. Administrator privileges required.' }, 403);
      }

      if (method === 'POST') {
        const { title, description, module: modVal, topics: topicsVal, questionCount, solvingCount, elementCount, durationMins, passingScorePct, status, selectionMode, specificQuestionIds } = body;
        if (!title || !String(title).trim()) {
          return jsonResponse({ error: 'Quiz title is required.' }, 400);
        }
        const safeIds = Array.isArray(specificQuestionIds) ? specificQuestionIds.slice(0, 500).map(String) : [];
        const hasTypeCounts = solvingCount !== undefined || elementCount !== undefined;
        const safeSolving = hasTypeCounts ? Math.min(500, Math.max(0, parseInt(solvingCount, 10) || 0)) : undefined;
        const safeElement = hasTypeCounts ? Math.min(500, Math.max(0, parseInt(elementCount, 10) || 0)) : undefined;
        const computedTotal = safeIds.length > 0
          ? safeIds.length
          : (hasTypeCounts && (safeSolving + safeElement) > 0 ? (safeSolving + safeElement) : (parseInt(questionCount, 10) || 50));
        const newId = `qz_${Date.now()}`;
        const newQuiz = {
          id: newId,
          title: String(title).trim().slice(0, 300),
          description: String(description || '').trim().slice(0, 2000),
          module: String(modVal || '').slice(0, 500),
          ...(topicsVal !== undefined ? { topics: String(topicsVal || '').slice(0, 1000) } : {}),
          questionCount: Math.min(500, Math.max(1, computedTotal)),
          ...(safeSolving !== undefined ? { solvingCount: safeSolving } : {}),
          ...(safeElement !== undefined ? { elementCount: safeElement } : {}),
          durationMins: Math.min(600, Math.max(1, parseInt(durationMins, 10) || 50)),
          passingScorePct: Math.min(100, Math.max(1, parseInt(passingScorePct, 10) || 70)),
          status: status === 'draft' ? 'draft' : 'published',
          selectionMode: selectionMode === 'manual' ? 'manual' : 'random',
          specificQuestionIds: safeIds,
          createdBy: String(currentUser.fullName || 'Administrator').slice(0, 200),
          createdDate: new Date().toISOString().split('T')[0]
        };

        try {
          await db.collection('quizzes').doc(newId).set(newQuiz);
          try { await db.collection('deleted_quizzes').doc(newId).delete(); } catch (e) {}
          return jsonResponse({ message: 'Quiz created and published live across all devices.', quiz: newQuiz });
        } catch (err) {
          return jsonResponse({ error: 'Failed to create quiz: ' + err.message }, 500);
        }
      }

      if (method === 'PUT') {
        const id = quizId;
        if (!id) return jsonResponse({ error: 'Quiz ID is required' }, 400);

        const quizzes = await fetchQuizzesForUser(currentUser);
        const existing = quizzes.find(q => q.id === id);
        if (!existing) return jsonResponse({ error: 'Quiz not found' }, 404);

        const safeIds = body.specificQuestionIds !== undefined
          ? (Array.isArray(body.specificQuestionIds) ? body.specificQuestionIds.slice(0, 500).map(String) : [])
          : (existing.specificQuestionIds || []);

        const safeSolving = body.solvingCount !== undefined
          ? Math.min(500, Math.max(0, parseInt(body.solvingCount, 10) || 0))
          : existing.solvingCount;
        const safeElement = body.elementCount !== undefined
          ? Math.min(500, Math.max(0, parseInt(body.elementCount, 10) || 0))
          : existing.elementCount;
        const safeTopics = body.topics !== undefined
          ? String(body.topics || '').slice(0, 1000)
          : existing.topics;

        const updatedQuiz = {
          id: String(id).slice(0, 128),
          title: String(body.title !== undefined ? body.title : existing.title).trim().slice(0, 300),
          description: String(body.description !== undefined ? body.description : (existing.description || '')).trim().slice(0, 2000),
          module: String(body.module !== undefined ? body.module : (existing.module || '')).slice(0, 500),
          ...(safeTopics !== undefined ? { topics: safeTopics } : {}),
          questionCount: Math.min(500, Math.max(1, parseInt(body.questionCount !== undefined ? body.questionCount : existing.questionCount, 10) || 50)),
          ...(safeSolving !== undefined ? { solvingCount: safeSolving } : {}),
          ...(safeElement !== undefined ? { elementCount: safeElement } : {}),
          durationMins: Math.min(600, Math.max(1, parseInt(body.durationMins !== undefined ? body.durationMins : existing.durationMins, 10) || 50)),
          passingScorePct: Math.min(100, Math.max(1, parseInt(body.passingScorePct !== undefined ? body.passingScorePct : existing.passingScorePct, 10) || 70)),
          status: (body.status || existing.status) === 'draft' ? 'draft' : 'published',
          selectionMode: (body.selectionMode || existing.selectionMode) === 'manual' ? 'manual' : 'random',
          specificQuestionIds: safeIds,
          createdBy: String(existing.createdBy || currentUser.fullName || 'Administrator').slice(0, 200),
          createdDate: String(existing.createdDate || new Date().toISOString().split('T')[0]).slice(0, 40),
          updatedAt: new Date().toISOString()
        };

        try {
          await db.collection('quizzes').doc(id).set(updatedQuiz);
          return jsonResponse({ message: 'Quiz updated live across all devices.', quiz: updatedQuiz });
        } catch (err) {
          return jsonResponse({ error: 'Failed to update quiz: ' + err.message }, 500);
        }
      }

      if (method === 'DELETE') {
        const id = quizId;
        if (!id) return jsonResponse({ error: 'Quiz ID required for deletion' }, 400);

        try {
          await db.collection('deleted_quizzes').doc(id).set({
            id: String(id).slice(0, 128),
            deletedAt: new Date().toISOString(),
            deletedBy: String(currentUser.email || currentUser.fullName || 'admin').slice(0, 254)
          });
          try { await db.collection('quizzes').doc(id).delete(); } catch (e) {}
          return jsonResponse({ message: 'Quiz permanently deleted across all devices and accounts.', quizId: id });
        } catch (err) {
          return jsonResponse({ error: 'Failed to delete quiz: ' + err.message }, 500);
        }
      }
    }

    // 17. ADMIN-ONLY QUIZ SETS A-Z & ANSWER KEYS (/api/quiz-sets)
    if (urlStr.includes('/api/quiz-sets')) {
      if (currentUser.role !== 'admin') {
        return jsonResponse({ error: 'Access denied. Administrator privileges required.' }, 403);
      }

      const cleanUrl = urlStr.split('?')[0].replace(/\/+$/, '');
      const parts = cleanUrl.split('/api/quiz-sets');
      const subPath = parts[1] ? parts[1].replace(/^\//, '') : '';
      const setId = subPath ? decodeURIComponent(subPath.split('/')[0]) : (body && body.id);

      if (method === 'GET') {
        const sets = await fetchQuizSetsForAdmin();
        return jsonResponse({ sets });
      }

      if (method === 'POST' || method === 'PUT') {
        const rawQuizId = String(body.quizId || '').trim().slice(0, 128);
        const rawSetLetter = String(body.setLetter || 'A').trim().toUpperCase().charAt(0);
        if (!rawQuizId || !/^[A-Z]$/.test(rawSetLetter)) {
          return jsonResponse({ error: 'Valid quizId and setLetter (A-Z) are required.' }, 400);
        }
        const docId = String(body.id || `${rawQuizId}__${rawSetLetter}`).slice(0, 160);
        const setIndex = rawSetLetter.charCodeAt(0) - 65;
        const omrQuizCode = Math.max(1, Math.min(4095, parseInt(body.omrQuizCode, 10) || 1));
        const itemCount = Math.max(1, Math.min(500, parseInt(body.itemCount, 10) || 1));
        const answerKey = String(body.answerKey || 'A').toUpperCase().replace(/[^ABCD]/g, '').slice(0, 500) || 'A';
        const questionIds = Array.isArray(body.questionIds) ? body.questionIds.slice(0, 500).map(String) : [];
        const nowIso = new Date().toISOString();

        const setDoc = {
          id: docId,
          quizId: rawQuizId,
          quizTitle: String(body.quizTitle || 'ME Board Evaluation Quiz').trim().slice(0, 300),
          omrQuizCode,
          setLetter: rawSetLetter,
          setIndex,
          itemCount,
          answerKey,
          questionIds,
          passingScorePct: Math.max(1, Math.min(100, parseInt(body.passingScorePct, 10) || 70)),
          module: String(body.module || '').slice(0, 500),
          createdAt: String(body.createdAt || nowIso).slice(0, 60),
          updatedAt: nowIso,
          createdBy: String(currentUser.fullName || currentUser.email || 'Administrator').slice(0, 200)
        };

        try {
          await db.collection('quiz_sets').doc(docId).set(setDoc);
          const localSets = getLocal(STORAGE_KEYS.QUIZ_SETS, []).filter(s => s && s.id !== docId);
          localSets.unshift(setDoc);
          setLocal(STORAGE_KEYS.QUIZ_SETS, localSets);
          window.dispatchEvent(new CustomEvent('me_quiz_sets_updated', { detail: { sets: localSets } }));
          return jsonResponse({ message: `Quiz Set ${rawSetLetter} saved to Cloud Database.`, set: setDoc });
        } catch (err) {
          return jsonResponse({ error: 'Failed to save quiz set: ' + err.message }, 500);
        }
      }

      if (method === 'DELETE' && setId) {
        try {
          await db.collection('quiz_sets').doc(setId).delete();
          const localSets = getLocal(STORAGE_KEYS.QUIZ_SETS, []).filter(s => s && s.id !== setId);
          setLocal(STORAGE_KEYS.QUIZ_SETS, localSets);
          window.dispatchEvent(new CustomEvent('me_quiz_sets_updated', { detail: { sets: localSets } }));
          return jsonResponse({ message: 'Quiz set deleted.', id: setId });
        } catch (err) {
          return jsonResponse({ error: 'Failed to delete quiz set: ' + err.message }, 500);
        }
      }
    }

    return jsonResponse({ message: 'OK' });
  };
})();
