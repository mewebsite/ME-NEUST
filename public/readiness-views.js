/**
 * ME BoardPrep — Student Performance & Module Readiness Views
 * Exposes:
 *   - window.ME_Readiness.computeStudentModuleReadiness(student, attempts, quizzes)
 *   - window.ME_Readiness.PerformanceReadinessView   (Student page + Admin drill-down report)
 *   - window.ME_Readiness.AdminClassReadinessTab     (Admin Portal Class Module Readiness Matrix)
 */
(function () {
  'use strict';

  const h = React.createElement;
  const { useState, useMemo } = React;

  const PRC_MODULES = [
    {
      key: 'Module 1 - Power Plant Elements',
      code: 'MOD 1',
      short: 'Power Plant Elements',
      filterKey: 'Module 1',
      topicsHint: 'Thermodynamics, Heat Transfer, Boilers, Steam & Gas Turbines'
    },
    {
      key: 'Module 2 - Power Plant Design',
      code: 'MOD 2',
      short: 'Power Plant Design',
      filterKey: 'Module 2',
      topicsHint: 'Thermal Cycles, Hydro, Diesel Plants, Chimney & Energy Balance'
    },
    {
      key: 'Module 3 - Industrial Plant Engineering',
      code: 'MOD 3',
      short: 'Industrial Plant Engg',
      filterKey: 'Module 3',
      topicsHint: 'Piping, Pumps, Compressors, Fans, Blowers, Conveyors, Safety'
    },
    {
      key: 'Module 4 - Industrial Plant Design',
      code: 'MOD 4',
      short: 'Industrial Plant Design',
      filterKey: 'Module 4',
      topicsHint: 'Heat Exchangers, Evaporators, Cooling Towers, Fluid Networks'
    },
    {
      key: 'Module 5 - Refrigeration Engineering',
      code: 'MOD 5',
      short: 'Refrigeration Engg',
      filterKey: 'Module 5',
      topicsHint: 'Vapor Compression, Absorption Systems, Refrigerants, COP'
    },
    {
      key: 'Module 6 - Air Conditioning',
      code: 'MOD 6',
      short: 'Air Conditioning',
      filterKey: 'Module 6',
      topicsHint: 'Psychrometrics, Cooling Loads, Duct Design, Air Handling'
    }
  ];

  function normalizeModuleKey(raw) {
    if (!raw) return null;
    const s = String(raw).toLowerCase();
    if (s.includes('module 1') || s.includes('power plant elements')) return PRC_MODULES[0].key;
    if (s.includes('module 2') || s.includes('power plant design')) return PRC_MODULES[1].key;
    if (s.includes('module 3') || s.includes('industrial plant eng')) return PRC_MODULES[2].key;
    if (s.includes('module 4') || s.includes('industrial plant design')) return PRC_MODULES[3].key;
    if (s.includes('module 5') || s.includes('refrigeration')) return PRC_MODULES[4].key;
    if (s.includes('module 6') || s.includes('air conditioning') || s.includes('hvac')) return PRC_MODULES[5].key;
    return null;
  }

  function getQuestionLookup() {
    if (window.__ME_Q_LOOKUP) return window.__ME_Q_LOOKUP;
    const map = new Map();
    const list = Array.isArray(window.INITIAL_QUESTIONS) ? window.INITIAL_QUESTIONS : [];
    for (let i = 0; i < list.length; i++) {
      const q = list[i];
      if (q && q.ID !== undefined && q.ID !== null) map.set(String(q.ID), q);
    }
    if (map.size > 0) window.__ME_Q_LOOKUP = map;
    return map;
  }

  function isSolvingItem(q) {
    if (!q) return false;
    const t = String(q.Type || q.type || '').toLowerCase();
    return t.includes('problem') || t.includes('solv') || t.includes('calc');
  }

  function getTierForPct(pct, total) {
    if (!total || total <= 0 || pct === null || pct === undefined) {
      return { id: 'not_started', label: 'Not Yet Taken', shortLabel: 'Not Taken', icon: '⚪', color: 'var(--text-dim)', badgeClass: 'badge-student' };
    }
    if (pct >= 75) {
      return { id: 'ready', label: 'Board Ready', shortLabel: 'Ready', icon: '🟢', color: 'var(--success)', badgeClass: 'badge-status' };
    }
    if (pct >= 60) {
      return { id: 'approaching', label: 'Approaching Ready', shortLabel: 'Approaching', icon: '🟡', color: 'var(--warning)', badgeClass: 'badge-pending' };
    }
    return { id: 'needs_focus', label: 'Needs Focus', shortLabel: 'Needs Focus', icon: '🔴', color: 'var(--danger)', badgeClass: 'badge-deactivated' };
  }

  function extractAttemptPct(att) {
    if (!att) return 0;
    if (typeof att.percentage === 'number' && isFinite(att.percentage)) return Math.round(att.percentage);
    if (typeof att.scorePct === 'number' && isFinite(att.scorePct)) return Math.round(att.scorePct);
    const total = Number(att.totalQuestions || att.total || 0);
    const score = Number(att.score !== undefined ? att.score : (att.correctAnswers || 0));
    return total > 0 ? Math.round((score / total) * 100) : 0;
  }

  function computeStudentModuleReadiness(student, allAttempts = [], quizzesList = []) {
    const uid = student && student.id ? String(student.id) : '';
    const email = student && student.email ? String(student.email).toLowerCase().trim() : '';

    const studentAttempts = (Array.isArray(allAttempts) ? allAttempts : [])
      .filter(a => {
        if (!a) return false;
        if (uid && String(a.studentId || '') === uid) return true;
        if (email && a.studentEmail && String(a.studentEmail).toLowerCase().trim() === email) return true;
        return false;
      })
      .sort((a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0));

    const quizById = new Map();
    (Array.isArray(quizzesList) ? quizzesList : []).forEach(q => {
      if (q && q.id) quizById.set(String(q.id), q);
    });
    const qLookup = getQuestionLookup();

    const modMap = {};
    PRC_MODULES.forEach(m => {
      modMap[m.key] = {
        ...m,
        total: 0,
        correct: 0,
        solvingTotal: 0,
        solvingCorrect: 0,
        elementTotal: 0,
        elementCorrect: 0,
        topics: {}
      };
    });

    let totalQuestionsAnswered = 0;
    let totalCorrect = 0;

    studentAttempts.forEach(att => {
      const attTotal = Number(att.totalQuestions || att.total || 0);
      const attCorrect = Number(att.score !== undefined ? att.score : (att.correctAnswers || 0));
      totalQuestionsAnswered += attTotal;
      totalCorrect += attCorrect;

      // 1. Prefer detailed questionBreakdown (gives exact per-module, per-topic, and Solving/Element splits)
      if (Array.isArray(att.questionBreakdown) && att.questionBreakdown.length > 0) {
        att.questionBreakdown.forEach(item => {
          if (!item) return;
          const qRef = item.id !== undefined ? qLookup.get(String(item.id)) : null;
          const modKey = normalizeModuleKey(item.module || (qRef && qRef.Module));
          if (!modKey || !modMap[modKey]) return;
          const bucket = modMap[modKey];
          const isRight = !!(item.isCorrect || item.correct === true);
          bucket.total += 1;
          if (isRight) bucket.correct += 1;

          if (isSolvingItem(qRef || item)) {
            bucket.solvingTotal += 1;
            if (isRight) bucket.solvingCorrect += 1;
          } else {
            bucket.elementTotal += 1;
            if (isRight) bucket.elementCorrect += 1;
          }

          const topicName = String(item.topic || item.subtopic || (qRef && (qRef.Subtopic || qRef.Topic)) || '').trim();
          if (topicName && topicName.toLowerCase() !== 'general') {
            if (!bucket.topics[topicName]) bucket.topics[topicName] = { total: 0, correct: 0 };
            bucket.topics[topicName].total += 1;
            if (isRight) bucket.topics[topicName].correct += 1;
          }
        });
        return;
      }

      // 2. Fallback to moduleBreakdown map
      if (att.moduleBreakdown && typeof att.moduleBreakdown === 'object' && Object.keys(att.moduleBreakdown).length > 0) {
        Object.keys(att.moduleBreakdown).forEach(rawMod => {
          const modKey = normalizeModuleKey(rawMod);
          if (!modKey || !modMap[modKey]) return;
          const entry = att.moduleBreakdown[rawMod] || {};
          const t = Number(entry.total || 0);
          const c = Number(entry.correct !== undefined ? entry.correct : (entry.score || 0));
          modMap[modKey].total += t;
          modMap[modKey].correct += Math.min(c, t);
        });
        return;
      }

      // 3. Last-resort fallback: infer single-module quiz from quizzesList or quizTitle
      const matchedQuiz = att.quizId ? quizById.get(String(att.quizId)) : null;
      const inferredMod = normalizeModuleKey((matchedQuiz && matchedQuiz.module) || att.quizTitle || '');
      if (inferredMod && modMap[inferredMod] && attTotal > 0) {
        modMap[inferredMod].total += attTotal;
        modMap[inferredMod].correct += Math.min(attCorrect, attTotal);
      }
    });

    const modules = PRC_MODULES.map(m => {
      const b = modMap[m.key];
      const pct = b.total > 0 ? Math.round((b.correct / b.total) * 100) : null;
      const tier = getTierForPct(pct, b.total);
      const weakTopics = Object.keys(b.topics)
        .map(name => {
          const t = b.topics[name];
          const tp = t.total > 0 ? Math.round((t.correct / t.total) * 100) : 0;
          return { name, total: t.total, correct: t.correct, pct: tp };
        })
        .filter(t => t.pct < 75)
        .sort((a, b2) => a.pct - b2.pct || b2.total - a.total)
        .slice(0, 3);

      return {
        ...b,
        pct,
        tier,
        solvingPct: b.solvingTotal > 0 ? Math.round((b.solvingCorrect / b.solvingTotal) * 100) : null,
        elementPct: b.elementTotal > 0 ? Math.round((b.elementCorrect / b.elementTotal) * 100) : null,
        weakTopics
      };
    });

    const readyModulesCount = modules.filter(m => m.tier.id === 'ready').length;
    const approachingModulesCount = modules.filter(m => m.tier.id === 'approaching').length;
    const needsFocusModulesCount = modules.filter(m => m.tier.id === 'needs_focus').length;
    const attemptedModulesCount = modules.filter(m => m.total > 0).length;

    const moduleAvgAcrossAll6 = Math.round(
      modules.reduce((acc, m) => acc + (m.pct !== null ? m.pct : 0), 0) / PRC_MODULES.length
    );
    const overallAccuracy = totalQuestionsAnswered > 0
      ? Math.round((totalCorrect / totalQuestionsAnswered) * 100)
      : 0;
    const passedAttempts = studentAttempts.filter(a => a.passed || extractAttemptPct(a) >= 70).length;
    const passRate = studentAttempts.length > 0
      ? Math.round((passedAttempts / studentAttempts.length) * 100)
      : 0;
    const avgScore = studentAttempts.length > 0
      ? Math.round(studentAttempts.reduce((acc, a) => acc + extractAttemptPct(a), 0) / studentAttempts.length)
      : 0;

    const simulationPassed = !!(student && student.simulationPassed);
    const overallReadinessPct = simulationPassed ? Math.max(moduleAvgAcrossAll6, 85) : moduleAvgAcrossAll6;

    let overallTier;
    if (simulationPassed || (readyModulesCount === PRC_MODULES.length && overallReadinessPct >= 75)) {
      overallTier = { id: 'ready', label: 'Board Exam Ready', icon: '🟢', color: 'var(--success)', badgeClass: 'badge-status' };
    } else if (studentAttempts.length === 0 && attemptedModulesCount === 0) {
      overallTier = { id: 'not_started', label: 'Not Yet Assessed', icon: '⚪', color: 'var(--text-dim)', badgeClass: 'badge-student' };
    } else if (overallReadinessPct >= 60) {
      overallTier = { id: 'approaching', label: 'Approaching Readiness', icon: '🟡', color: 'var(--warning)', badgeClass: 'badge-pending' };
    } else {
      overallTier = { id: 'needs_focus', label: 'Needs Targeted Review', icon: '🔴', color: 'var(--danger)', badgeClass: 'badge-deactivated' };
    }

    const weakestModule = [...modules].sort((a, b) => {
      const av = a.pct === null ? -1 : a.pct;
      const bv = b.pct === null ? -1 : b.pct;
      return av - bv;
    })[0];

    const daysToTargetExam = (() => {
      if (!student || !student.targetExamDate) return null;
      const ms = Date.parse(`${String(student.targetExamDate).slice(0, 10)}T00:00:00+08:00`);
      if (!isFinite(ms)) return null;
      return Math.ceil((ms - Date.now()) / 86400000);
    })();

    return {
      student,
      modules,
      readyModulesCount,
      approachingModulesCount,
      needsFocusModulesCount,
      attemptedModulesCount,
      overallReadinessPct,
      overallTier,
      overallAccuracy,
      totalAttempts: studentAttempts.length,
      passedAttempts,
      passRate,
      avgScore,
      totalQuestionsAnswered,
      totalCorrect,
      simulationPassed,
      diagnosticCompleted: !!(student && student.diagnosticCompleted),
      weakestModule,
      daysToTargetExam,
      recentAttempts: studentAttempts.slice(0, 10),
      trendAttempts: studentAttempts.slice(0, 10).reverse()
    };
  }

  // Accessible Progress Ring following modern-web-guidance `progress-ring` pattern
  function ReadinessRing({ value, label, sublabel, color, size = 148, thickness = 14 }) {
    const safeVal = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
    return h('div', { className: 'progress-ring-wrapper', style: { width: size + 'px', height: size + 'px' } },
      h('progress', {
        className: 'progress-ring',
        value: safeVal,
        max: 100,
        'aria-label': label || 'Overall board readiness',
        'aria-valuetext': `${safeVal}% ${sublabel || 'ready'}`,
        style: {
          '--size': size + 'px',
          '--thickness': thickness + 'px',
          '--value': safeVal,
          '--fill-color': color || 'var(--primary-light)'
        }
      }),
      h('div', { className: 'progress-ring-content', 'aria-hidden': 'true' },
        h('div', { className: 'progress-ring-pct', style: { color: color || 'var(--primary-light)' } }, `${safeVal}%`),
        sublabel && h('div', { className: 'progress-ring-sub' }, sublabel)
      )
    );
  }

  // =========================================================================
  // STUDENT PERFORMANCE & MODULE READINESS PAGE
  // =========================================================================
  function PerformanceReadinessView({
    user,
    attemptsList = [],
    quizzesList = [],
    startPracticeMode,
    startDiagnosticBenchmark,
    startAdaptiveSmartQuiz,
    startBoardSimulation,
    onExploreModule,
    onBack,
    isAdminPreview = false
  }) {
    const [selectedFilter, setSelectedFilter] = useState('all'); // 'all' | 'weak' | 'ready'

    const report = useMemo(
      () => computeStudentModuleReadiness(user, attemptsList, quizzesList),
      [user, attemptsList, quizzesList]
    );

    const visibleModules = report.modules.filter(m => {
      if (selectedFilter === 'weak') return m.tier.id === 'needs_focus' || m.tier.id === 'approaching' || m.tier.id === 'not_started';
      if (selectedFilter === 'ready') return m.tier.id === 'ready';
      return true;
    });

    const launchModulePractice = (mod) => {
      if (!startPracticeMode) return;
      startPracticeMode({
        moduleVal: mod.key,
        topicsVal: '',
        batchVal: '',
        solvingCount: 10,
        elementCount: 10,
        limitVal: 20
      });
    };

    return h('div', { className: 'readiness-page tab-content-fade' },
      // HEADER BAR
      h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' } },
        h('div', null,
          h('div', { style: { display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' } },
            h('h2', { style: { fontSize: '1.75rem', margin: 0 } },
              isAdminPreview ? `📈 Student Readiness Report — ${user.fullName}` : '📈 My Performance & Module Readiness'
            ),
            h('span', { className: `badge ${report.overallTier.badgeClass}`, style: { fontSize: '0.8rem' } },
              `${report.overallTier.icon} ${report.overallTier.label}`
            )
          ),
          h('p', { style: { color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: '0.35rem' } },
            `${user.studentNumber ? `ID: ${user.studentNumber} • ` : ''}${user.section ? `Section: ${user.section} • ` : ''}${user.school || 'NEUST College of Engineering'}${user.targetExamDate ? ` • Target Exam: ${user.targetExamDate}` : ''}${report.daysToTargetExam !== null && report.daysToTargetExam >= 0 ? ` (${report.daysToTargetExam}d away)` : ''}`
          )
        ),
        onBack && h('button', { type: 'button', className: 'btn-secondary', onClick: onBack },
          isAdminPreview ? '✕ Close Report' : '← Back to Dashboard'
        )
      ),

      // HERO READINESS OVERVIEW CARD
      h('div', { className: 'glass-card readiness-hero-card' },
        h('div', { className: 'readiness-hero-left' },
          h(ReadinessRing, {
            value: report.overallReadinessPct,
            label: 'Overall PRC ME Board Readiness',
            sublabel: 'Readiness',
            color: report.overallTier.color,
            size: 152,
            thickness: 14
          })
        ),
        h('div', { className: 'readiness-hero-right' },
          h('div', { className: 'readiness-kpi-grid' },
            h('div', { className: 'readiness-kpi-tile' },
              h('div', { className: 'readiness-kpi-val', style: { color: 'var(--success)' } }, `${report.readyModulesCount} / 6`),
              h('div', { className: 'readiness-kpi-lbl' }, 'Modules Ready (≥75%)')
            ),
            h('div', { className: 'readiness-kpi-tile' },
              h('div', { className: 'readiness-kpi-val', style: { color: 'var(--primary-light)' } }, `${report.overallAccuracy}%`),
              h('div', { className: 'readiness-kpi-lbl' }, `Accuracy (${report.totalCorrect}/${report.totalQuestionsAnswered})`)
            ),
            h('div', { className: 'readiness-kpi-tile' },
              h('div', { className: 'readiness-kpi-val', style: { color: 'var(--accent-light)' } }, `${report.passedAttempts} / ${report.totalAttempts}`),
              h('div', { className: 'readiness-kpi-lbl' }, `Quizzes Passed (${report.passRate}%)`)
            ),
            h('div', { className: 'readiness-kpi-tile' },
              h('div', { className: 'readiness-kpi-val', style: { color: report.simulationPassed ? 'var(--success)' : 'var(--warning)' } },
                report.simulationPassed ? 'PASSED' : (report.diagnosticCompleted ? 'IN REVIEW' : 'PENDING')
              ),
              h('div', { className: 'readiness-kpi-lbl' }, 'Board Simulation Status')
            )
          ),

          // Recommended next action strip
          h('div', { className: 'readiness-action-strip' },
            h('div', { style: { fontSize: '0.86rem', color: 'var(--text-muted)' } },
              report.weakestModule && report.weakestModule.tier.id !== 'ready'
                ? h(React.Fragment, null,
                    h('strong', { style: { color: 'var(--warning)' } }, '🎯 Priority Focus: '),
                    `${report.weakestModule.code} — ${report.weakestModule.short} (${report.weakestModule.pct === null ? 'Not Yet Taken' : report.weakestModule.pct + '%'})`
                  )
                : h('strong', { style: { color: 'var(--success)' } }, '🏆 All 6 PRC ME Curriculum Modules meet the ≥75% Board Ready benchmark!')
            ),
            !isAdminPreview && h('div', { style: { display: 'flex', gap: '0.5rem', flexWrap: 'wrap' } },
              !report.diagnosticCompleted && startDiagnosticBenchmark && h('button', {
                type: 'button',
                className: 'btn-primary',
                style: { padding: '0.45rem 0.9rem', fontSize: '0.82rem' },
                onClick: startDiagnosticBenchmark
              }, '🚀 Take Diagnostic'),
              report.diagnosticCompleted && startAdaptiveSmartQuiz && h('button', {
                type: 'button',
                className: 'btn-primary',
                style: { padding: '0.45rem 0.9rem', fontSize: '0.82rem' },
                onClick: startAdaptiveSmartQuiz
              }, '⚡ Smart-Quiz (Weak Spots)'),
              startBoardSimulation && report.overallReadinessPct >= 75 && h('button', {
                type: 'button',
                className: 'btn-success',
                style: { padding: '0.45rem 0.9rem', fontSize: '0.82rem' },
                onClick: startBoardSimulation
              }, '🏆 Take Board Simulation')
            )
          )
        )
      ),

      // MODULE READINESS SECTION HEADER + FILTER PILLS
      h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', margin: '2rem 0 1rem' } },
        h('div', null,
          h('h3', { style: { margin: 0, fontSize: '1.25rem' } }, 'PRC Mechanical Engineering — Per-Module Readiness'),
          h('div', { style: { fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.2rem' } },
            '🟢 Ready ≥ 75%  •  🟡 Approaching 60–74%  •  🔴 Needs Focus < 60%  •  ⚪ Not Yet Taken'
          )
        ),
        h('div', { style: { display: 'flex', gap: '0.4rem', flexWrap: 'wrap' } },
          [
            { id: 'all', label: `All Modules (6)` },
            { id: 'weak', label: `Needs Attention (${6 - report.readyModulesCount})` },
            { id: 'ready', label: `Board Ready (${report.readyModulesCount})` }
          ].map(f => h('button', {
            key: f.id,
            type: 'button',
            className: `btn-secondary ${selectedFilter === f.id ? 'btn-primary' : ''}`,
            style: { padding: '0.35rem 0.75rem', fontSize: '0.8rem' },
            onClick: () => setSelectedFilter(f.id)
          }, f.label))
        )
      ),

      // 6 MODULE READINESS CARDS
      h('div', { className: 'readiness-modules-grid' },
        visibleModules.length === 0
          ? h('div', { className: 'glass-card', style: { padding: '2rem', textAlign: 'center', gridColumn: '1 / -1', color: 'var(--text-muted)' } },
              'No modules match this filter.'
            )
          : visibleModules.map(mod =>
              h('div', { key: mod.key, className: `glass-card readiness-module-card tier-${mod.tier.id}` },
                h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.65rem' } },
                  h('div', null,
                    h('div', { style: { fontSize: '0.72rem', fontWeight: '800', letterSpacing: '0.06em', color: 'var(--primary-light)' } }, mod.code),
                    h('h4', { style: { margin: '0.15rem 0 0', fontSize: '1.05rem', color: 'var(--text-main)' } }, mod.short)
                  ),
                  h('span', { className: `badge ${mod.tier.badgeClass}`, style: { fontSize: '0.72rem', whiteSpace: 'nowrap' } },
                    `${mod.tier.icon} ${mod.tier.shortLabel}`
                  )
                ),

                h('p', { style: { fontSize: '0.78rem', color: 'var(--text-dim)', margin: '0 0 0.85rem', lineHeight: '1.4' } }, mod.topicsHint),

                // Score readout + progress bar with 75% readiness benchmark tick
                h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.35rem' } },
                  h('span', { style: { fontSize: '1.55rem', fontWeight: '800', color: mod.tier.color, fontFamily: "'Fira Code', monospace" } },
                    mod.pct !== null ? `${mod.pct}%` : '—'
                  ),
                  h('span', { style: { fontSize: '0.8rem', color: 'var(--text-muted)' } },
                    mod.total > 0 ? `${mod.correct} / ${mod.total} correct` : 'No items answered yet'
                  )
                ),

                h('div', { className: 'readiness-bar-track', title: 'Target benchmark: 75% for Board Ready' },
                  h('div', {
                    className: 'readiness-bar-fill',
                    style: { width: `${mod.pct !== null ? mod.pct : 0}%`, background: mod.tier.color }
                  }),
                  h('div', { className: 'readiness-bar-target', title: '75% Board Ready Target' })
                ),

                // Solving vs Element breakdown (when questionBreakdown exists)
                (mod.solvingTotal > 0 || mod.elementTotal > 0) && h('div', { style: { display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.75rem' } },
                  mod.solvingTotal > 0 && h('span', { className: 'readiness-mini-chip' },
                    `🧮 Solving: ${mod.solvingPct}% (${mod.solvingCorrect}/${mod.solvingTotal})`
                  ),
                  mod.elementTotal > 0 && h('span', { className: 'readiness-mini-chip' },
                    `📘 Element: ${mod.elementPct}% (${mod.elementCorrect}/${mod.elementTotal})`
                  )
                ),

                // Weakest topics inside this module
                mod.weakTopics.length > 0 && h('div', { style: { marginTop: '0.75rem', paddingTop: '0.65rem', borderTop: '1px solid var(--border-color)' } },
                  h('div', { style: { fontSize: '0.72rem', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.35rem' } },
                    'Topics Needing Review'
                  ),
                  h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '0.35rem' } },
                    mod.weakTopics.map(t => h('span', {
                      key: t.name,
                      className: 'readiness-topic-tag',
                      title: `${t.correct}/${t.total} correct`
                    }, `${t.name} (${t.pct}%)`))
                  )
                ),

                // Module Quick Actions for students
                !isAdminPreview && h('div', { style: { display: 'flex', gap: '0.5rem', marginTop: '1rem', paddingTop: '0.75rem', borderTop: '1px solid var(--border-color)' } },
                  startPracticeMode && h('button', {
                    type: 'button',
                    className: 'btn-primary',
                    style: { flex: 1, padding: '0.42rem 0.65rem', fontSize: '0.8rem', justifyContent: 'center' },
                    onClick: () => launchModulePractice(mod)
                  }, '📖 Practice (20 Qs)'),
                  onExploreModule && h('button', {
                    type: 'button',
                    className: 'btn-secondary',
                    style: { padding: '0.42rem 0.7rem', fontSize: '0.8rem' },
                    onClick: () => onExploreModule(mod.filterKey)
                  }, '🔍 Study Bank')
                )
              )
            )
      ),

      // SCORE PROGRESSION TREND & RECENT ATTEMPTS
      h('div', { className: 'glass-card', style: { padding: '1.5rem', marginTop: '2rem' } },
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' } },
          h('h3', { style: { margin: 0, fontSize: '1.15rem' } }, '📊 Recent Score Progression (Last 10 Assessments)'),
          h('span', { style: { fontSize: '0.8rem', color: 'var(--text-muted)' } }, `Average Score: ${report.avgScore}%`)
        ),
        report.trendAttempts.length === 0
          ? h('p', { style: { color: 'var(--text-muted)', textAlign: 'center', padding: '1.5rem 0' } },
              'No completed quizzes or exams yet. Complete your Diagnostic Benchmark or a Practice Quiz to start building your readiness trajectory!'
            )
          : h(React.Fragment, null,
              h('div', { className: 'readiness-trend-chart' },
                h('div', { className: 'readiness-trend-target-line', title: '75% Readiness Target' },
                  h('span', null, '75%')
                ),
                report.trendAttempts.map((att, idx) => {
                  const pct = extractAttemptPct(att);
                  const tier = getTierForPct(pct, 1);
                  return h('div', {
                    key: att.id || idx,
                    className: 'readiness-trend-col',
                    title: `${att.quizTitle || 'Quiz'}: ${pct}% (${att.submittedAt ? String(att.submittedAt).slice(0, 10) : ''})`
                  },
                    h('div', { className: 'readiness-trend-val' }, `${pct}%`),
                    h('div', { className: 'readiness-trend-bar-wrap' },
                      h('div', {
                        className: 'readiness-trend-bar',
                        style: { height: `${Math.max(6, pct)}%`, background: tier.color }
                      })
                    ),
                    h('div', { className: 'readiness-trend-lbl' }, `#${idx + 1}`)
                  );
                })
              ),
              h('div', { className: 'table-responsive', style: { marginTop: '1.25rem' } },
                h('table', { className: 'data-table' },
                  h('thead', null,
                    h('tr', null,
                      h('th', null, 'Assessment'),
                      h('th', null, 'Score'),
                      h('th', null, 'Accuracy'),
                      h('th', null, 'Status'),
                      h('th', null, 'Date')
                    )
                  ),
                  h('tbody', null,
                    report.recentAttempts.map((att, idx) => {
                      const pct = extractAttemptPct(att);
                      const score = att.score !== undefined ? att.score : (att.correctAnswers || 0);
                      const total = att.totalQuestions || att.total || 0;
                      const passed = att.passed !== undefined ? att.passed : pct >= 70;
                      return h('tr', { key: att.id || idx },
                        h('td', { style: { fontWeight: '600' } }, att.quizTitle || 'Board Prep Quiz'),
                        h('td', null, `${score} / ${total}`),
                        h('td', { style: { fontWeight: '700', color: pct >= 75 ? 'var(--success)' : pct >= 60 ? 'var(--warning)' : 'var(--danger)' } }, `${pct}%`),
                        h('td', null, h('span', { className: `badge ${passed ? 'badge-status' : 'badge-deactivated'}` }, passed ? 'PASSED' : 'FAILED')),
                        h('td', { style: { fontSize: '0.8rem', color: 'var(--text-muted)' } }, att.submittedAt ? String(att.submittedAt).slice(0, 16).replace('T', ' ') : '—')
                      );
                    })
                  )
                )
              )
            )
      )
    );
  }

  // =========================================================================
  // ADMIN CLASS MODULE READINESS MATRIX TAB
  // =========================================================================
  function AdminClassReadinessTab({ usersList = [], attemptsList = [], quizzesList = [], openUserDetailModal }) {
    const [searchTerm, setSearchTerm] = useState('');
    const [sectionFilter, setSectionFilter] = useState('');
    const [tierFilter, setTierFilter] = useState('');
    const [sortBy, setSortBy] = useState('readiness_asc'); // 'readiness_asc' | 'readiness_desc' | 'name'
    const [inspectingStudent, setInspectingStudent] = useState(null);

    const students = useMemo(
      () => (Array.isArray(usersList) ? usersList : []).filter(u => u && u.role !== 'admin'),
      [usersList]
    );

    const sections = useMemo(
      () => Array.from(new Set(students.map(s => String(s.section || '').trim()).filter(Boolean))).sort(),
      [students]
    );

    const studentReports = useMemo(
      () => students.map(stu => computeStudentModuleReadiness(stu, attemptsList, quizzesList)),
      [students, attemptsList, quizzesList]
    );

    const filteredReports = useMemo(() => {
      const term = searchTerm.toLowerCase().trim();
      const list = studentReports.filter(r => {
        const u = r.student;
        if (sectionFilter && String(u.section || '').trim() !== sectionFilter) return false;
        if (tierFilter && r.overallTier.id !== tierFilter) return false;
        if (term) {
          const hay = `${u.fullName || ''} ${u.email || ''} ${u.studentNumber || ''} ${u.section || ''} ${u.school || ''}`.toLowerCase();
          if (!hay.includes(term)) return false;
        }
        return true;
      });

      return list.sort((a, b) => {
        if (sortBy === 'readiness_desc') return b.overallReadinessPct - a.overallReadinessPct;
        if (sortBy === 'name') return String(a.student.fullName || '').localeCompare(String(b.student.fullName || ''));
        return a.overallReadinessPct - b.overallReadinessPct;
      });
    }, [studentReports, searchTerm, sectionFilter, tierFilter, sortBy]);

    const cohortStats = useMemo(() => {
      const ready = filteredReports.filter(r => r.overallTier.id === 'ready').length;
      const approaching = filteredReports.filter(r => r.overallTier.id === 'approaching').length;
      const needsFocus = filteredReports.filter(r => r.overallTier.id === 'needs_focus').length;
      const notStarted = filteredReports.filter(r => r.overallTier.id === 'not_started').length;

      const moduleAverages = PRC_MODULES.map((m, idx) => {
        const active = filteredReports.filter(r => r.modules[idx].pct !== null);
        const avg = active.length > 0
          ? Math.round(active.reduce((s, r) => s + r.modules[idx].pct, 0) / active.length)
          : null;
        return { ...m, avg, assessedCount: active.length, tier: getTierForPct(avg, active.length) };
      });

      return { ready, approaching, needsFocus, notStarted, moduleAverages };
    }, [filteredReports]);

    return h('div', { className: 'tab-content-fade', key: 'tab-readiness' },
      // COHORT SUMMARY CARDS
      h('div', { className: 'stats-grid', style: { marginBottom: '1.5rem' } },
        h('div', { className: 'glass-card stat-card', style: { cursor: 'pointer' }, onClick: () => setTierFilter(tierFilter === 'ready' ? '' : 'ready') },
          h('div', null,
            h('div', { className: 'stat-value', style: { color: 'var(--success)' } }, cohortStats.ready),
            h('div', { className: 'stat-label' }, 'Board Ready (≥75%)')
          ),
          h('div', { className: 'stat-icon' }, '🟢')
        ),
        h('div', { className: 'glass-card stat-card', style: { cursor: 'pointer' }, onClick: () => setTierFilter(tierFilter === 'approaching' ? '' : 'approaching') },
          h('div', null,
            h('div', { className: 'stat-value', style: { color: 'var(--warning)' } }, cohortStats.approaching),
            h('div', { className: 'stat-label' }, 'Approaching (60–74%)')
          ),
          h('div', { className: 'stat-icon' }, '🟡')
        ),
        h('div', { className: 'glass-card stat-card', style: { cursor: 'pointer' }, onClick: () => setTierFilter(tierFilter === 'needs_focus' ? '' : 'needs_focus') },
          h('div', null,
            h('div', { className: 'stat-value', style: { color: 'var(--danger)' } }, cohortStats.needsFocus),
            h('div', { className: 'stat-label' }, 'Needs Focus (<60%)')
          ),
          h('div', { className: 'stat-icon' }, '🔴')
        ),
        h('div', { className: 'glass-card stat-card', style: { cursor: 'pointer' }, onClick: () => setTierFilter(tierFilter === 'not_started' ? '' : 'not_started') },
          h('div', null,
            h('div', { className: 'stat-value', style: { color: 'var(--text-muted)' } }, cohortStats.notStarted),
            h('div', { className: 'stat-label' }, 'Not Yet Assessed')
          ),
          h('div', { className: 'stat-icon' }, '⚪')
        )
      ),

      // CLASS AVERAGE BY MODULE STRIP (MOD 1 - MOD 6)
      h('div', { className: 'glass-card', style: { padding: '1.25rem 1.5rem', marginBottom: '1.5rem' } },
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.9rem' } },
          h('h3', { style: { margin: 0, fontSize: '1.08rem' } },
            `📊 Class Average Mastery by Module ${sectionFilter ? `(Section: ${sectionFilter})` : '(All Students)'}`
          ),
          h('span', { style: { fontSize: '0.78rem', color: 'var(--text-muted)' } }, 'Benchmark: ≥75% Ready')
        ),
        h('div', { className: 'readiness-class-strip' },
          cohortStats.moduleAverages.map(m =>
            h('div', { key: m.key, className: 'readiness-class-mod-box' },
              h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' } },
                h('span', { style: { fontSize: '0.74rem', fontWeight: '800', color: 'var(--primary-light)' } }, m.code),
                h('span', { style: { fontSize: '0.95rem', fontWeight: '800', color: m.tier.color, fontFamily: "'Fira Code', monospace" } },
                  m.avg !== null ? `${m.avg}%` : '—'
                )
              ),
              h('div', { style: { fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.45rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }, title: m.short }, m.short),
              h('div', { className: 'readiness-bar-track', style: { height: '6px' } },
                h('div', { className: 'readiness-bar-fill', style: { width: `${m.avg !== null ? m.avg : 0}%`, background: m.tier.color } })
              ),
              h('div', { style: { fontSize: '0.68rem', color: 'var(--text-dim)', marginTop: '0.3rem' } },
                `${m.assessedCount} student${m.assessedCount === 1 ? '' : 's'} assessed`
              )
            )
          )
        )
      ),

      // STUDENT x MODULE READINESS MATRIX TABLE
      h('div', { className: 'glass-card', style: { padding: '1.5rem' } },
        h('div', { style: { marginBottom: '1.25rem' } },
          h('h3', { style: { margin: '0 0 0.25rem' } }, '📈 Student Performance & Per-Module Readiness Matrix'),
          h('p', { style: { color: 'var(--text-muted)', fontSize: '0.84rem', margin: 0 } },
            'Monitor every student reviewee across all 6 PRC Mechanical Engineering modules and click any student to inspect their complete readiness breakdown.'
          )
        ),

        // FILTER CONTROLS
        h('div', { style: { display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1.25rem' } },
          h('input', {
            type: 'text',
            className: 'form-control',
            placeholder: 'Search student name, ID, section, email...',
            style: { flex: '2 1 220px' },
            value: searchTerm,
            onChange: e => setSearchTerm(e.target.value)
          }),
          h('select', {
            className: 'form-control',
            style: { flex: '1 1 150px' },
            value: sectionFilter,
            onChange: e => setSectionFilter(e.target.value)
          },
            h('option', { value: '' }, 'All Sections'),
            sections.map(sec => h('option', { key: sec, value: sec }, `Section: ${sec}`))
          ),
          h('select', {
            className: 'form-control',
            style: { flex: '1 1 160px' },
            value: tierFilter,
            onChange: e => setTierFilter(e.target.value)
          },
            h('option', { value: '' }, 'All Readiness Statuses'),
            h('option', { value: 'ready' }, '🟢 Board Ready (≥75%)'),
            h('option', { value: 'approaching' }, '🟡 Approaching (60–74%)'),
            h('option', { value: 'needs_focus' }, '🔴 Needs Focus (<60%)'),
            h('option', { value: 'not_started' }, '⚪ Not Yet Assessed')
          ),
          h('select', {
            className: 'form-control',
            style: { flex: '1 1 170px' },
            value: sortBy,
            onChange: e => setSortBy(e.target.value)
          },
            h('option', { value: 'readiness_asc' }, 'Sort: Lowest Readiness First'),
            h('option', { value: 'readiness_desc' }, 'Sort: Highest Readiness First'),
            h('option', { value: 'name' }, 'Sort: Student Name (A–Z)')
          )
        ),

        h('div', { className: 'table-responsive' },
          h('table', { className: 'data-table' },
            h('thead', null,
              h('tr', null,
                h('th', null, 'Student Reviewee'),
                h('th', null, 'Overall Readiness'),
                PRC_MODULES.map(m => h('th', { key: m.key, style: { textAlign: 'center' }, title: m.key }, m.code)),
                h('th', { style: { textAlign: 'center' } }, 'Ready'),
                h('th', null, 'Report')
              )
            ),
            h('tbody', null,
              filteredReports.length === 0
                ? h('tr', null,
                    h('td', { colSpan: 10, style: { textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' } },
                      'No student accounts match the selected filters.'
                    )
                  )
                : filteredReports.map(r => {
                    const u = r.student;
                    return h('tr', { key: u.id },
                      h('td', null,
                        h('div', { style: { fontWeight: '600', color: 'var(--text-main)' } }, u.fullName),
                        h('div', { style: { fontSize: '0.74rem', color: 'var(--text-muted)' } },
                          `${u.studentNumber ? u.studentNumber + ' • ' : ''}${u.section || 'No Section'} • ${r.totalAttempts} quiz${r.totalAttempts === 1 ? '' : 'zes'}`
                        )
                      ),
                      h('td', null,
                        h('div', { style: { display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' } },
                          h('strong', { style: { fontSize: '0.95rem', color: r.overallTier.color, fontFamily: "'Fira Code', monospace" } }, `${r.overallReadinessPct}%`),
                          h('span', { className: `badge ${r.overallTier.badgeClass}`, style: { fontSize: '0.68rem' } }, `${r.overallTier.icon} ${r.overallTier.label}`)
                        )
                      ),
                      r.modules.map(m =>
                        h('td', { key: m.key, style: { textAlign: 'center' } },
                          h('span', {
                            className: `readiness-cell-pill tier-${m.tier.id}`,
                            title: m.total > 0 ? `${m.short}: ${m.correct}/${m.total} (${m.pct}%)` : `${m.short}: Not yet taken`
                          }, m.pct !== null ? `${m.pct}%` : '—')
                        )
                      ),
                      h('td', { style: { textAlign: 'center', fontWeight: '700', color: r.readyModulesCount === 6 ? 'var(--success)' : 'var(--text-main)' } },
                        `${r.readyModulesCount}/6`
                      ),
                      h('td', null,
                        h('div', { style: { display: 'flex', gap: '0.35rem', flexWrap: 'wrap' } },
                          h('button', {
                            type: 'button',
                            className: 'btn-primary',
                            style: { padding: '0.32rem 0.65rem', fontSize: '0.76rem' },
                            onClick: () => setInspectingStudent(u)
                          }, '📈 Report'),
                          openUserDetailModal && h('button', {
                            type: 'button',
                            className: 'btn-secondary',
                            style: { padding: '0.32rem 0.55rem', fontSize: '0.76rem' },
                            onClick: () => openUserDetailModal(u),
                            title: 'Open full academic & attempt history modal'
                          }, '👁️')
                        )
                      )
                    );
                  })
            )
          )
        )
      ),

      // ADMIN DRILL-DOWN MODAL SHOWING FULL STUDENT READINESS PAGE
      inspectingStudent && h('div', { className: 'modal-overlay', onClick: () => setInspectingStudent(null) },
        h('div', {
          className: 'modal-content modal-content-lg glass-card',
          style: { maxWidth: '1080px', width: '96%', maxHeight: '90vh', overflowY: 'auto' },
          onClick: e => e.stopPropagation()
        },
          h(PerformanceReadinessView, {
            user: inspectingStudent,
            attemptsList,
            quizzesList,
            isAdminPreview: true,
            onBack: () => setInspectingStudent(null)
          })
        )
      )
    );
  }

  window.ME_Readiness = {
    PRC_MODULES,
    computeStudentModuleReadiness,
    PerformanceReadinessView,
    AdminClassReadinessTab
  };
})();
