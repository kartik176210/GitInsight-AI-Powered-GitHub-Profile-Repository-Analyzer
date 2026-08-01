/**
 * app.js — GitInsight frontend controller
 * Talks only to php/github.php and php/gemini.php (never GitHub directly),
 * so the API token in php/config.php is never exposed to the browser.
 */
(function () {
  "use strict";

  function focusUsernameInput() {
    if (!usernameInput) return;
    if (document.activeElement !== usernameInput) {
      usernameInput.focus();
      // Put caret at end
      const val = usernameInput.value || "";
      try {
        usernameInput.setSelectionRange(val.length, val.length);
      } catch (_) {}
    }
  }

  function focusRepoSearchInput() {
    const repoSearch = document.getElementById("repoSearch");
    if (!repoSearch) return;
    if (repoSearch.disabled) return;
    // Only focus if user is interacting with the repo area
    if (repoSearch && document.activeElement !== repoSearch) {
      // Don’t steal focus while user is typing elsewhere; try-catch for safety
      try {
        repoSearch.focus();
      } catch (_) {}
    }
  }

  const API_BASE = "php/github.php";
  const AI_ENDPOINT = "php/gemini.php";

  const $ = (id) => document.getElementById(id);

  const form = $("searchForm");
  const usernameInput = $("usernameInput");
  const loaderOverlay = $("loaderOverlay");
  const loaderText = $("loaderText");
  const statusPill = $("statusPill");
  const statusPillText = $("statusPillText");

  let currentUser = null;
  let currentRepos = [];
  let languageTotals = {};

  /* ---------- utilities ---------- */
  function showLoader(msg) {
    loaderText.textContent = msg || "Working…";
    loaderOverlay.classList.add("is-visible");
  }
  function hideLoader() {
    loaderOverlay.classList.remove("is-visible");
    focusUsernameInput();
  }
  function setStatus(state, text) {
    statusPill.classList.remove("is-live", "is-error");
    if (state) statusPill.classList.add(state);
    statusPillText.textContent = text;
  }
  function timeAgo(dateStr) {
    const diff = Date.now() - new Date(dateStr).getTime();
    const days = Math.floor(diff / 86400000);
    if (days < 1) return "today";
    if (days < 30) return `${days}d ago`;
    if (days < 365) return `${Math.floor(days / 30)}mo ago`;
    return `${Math.floor(days / 365)}y ago`;
  }
  const langColors = {
    JavaScript: "#f1e05a", Python: "#3572A5", TypeScript: "#3178c6", Java: "#b07219",
    HTML: "#e34c26", CSS: "#563d7c", PHP: "#4F5D95", "C++": "#f34b7d", C: "#555555",
    Go: "#00ADD8", Rust: "#dea584", Ruby: "#701516", Shell: "#89e051", Swift: "#F05138",
  };

  async function apiGet(action, params) {
    const qs = new URLSearchParams({ action, refresh: "1", ...params }).toString();
    const res = await fetch(`${API_BASE}?${qs}`);
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.error || `Request failed: ${action}`);
    return data;
  }

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function observeCard(card) {
    if (typeof window.GitInsightObserveCard === "function") {
      window.GitInsightObserveCard(card);
    }
  }

  function renderCharts(repos, totals) {
    const charts = window.GitInsightCharts;
    if (!charts) return;
    try {
      charts.renderLanguageChart(totals);
      charts.renderStarsForksChart(repos);
      charts.renderActivityChart(repos);
    } catch (error) {
      // Charts are decorative; profile analysis must remain usable if a CDN
      // dependency is unavailable or a chart cannot be drawn.
      console.warn("Chart rendering skipped:", error);
    }
  }

  /* ---------- main analysis flow ---------- */
  async function analyzeUsername(username) {
    focusUsernameInput();
    username = username.trim().replace(/^@/, "");
    // Accept a copied GitHub profile URL as well as a bare username.
    // For example: https://github.com/octocat -> octocat
    const githubProfile = username.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9-]+)\/?(?:[?#].*)?$/i);
    if (githubProfile) username = githubProfile[1];
    if (!username) return;

    setStatus(null, "Fetching…");
    showLoader(`Cloning ${username}'s profile…`);

    try {
      const profile = await apiGet("profile", { username });
      currentUser = profile;
      renderProfile(profile);

      loaderText.textContent = "Listing repositories…";
      const repos = asArray(await apiGet("repos", { username }));
      currentRepos = repos.filter((r) => r && !r.fork);
      renderRepoGrid(currentRepos);
      populateLanguageFilter(currentRepos);

      loaderText.textContent = "Aggregating language stats…";
      await computeLanguageTotals(currentRepos, username);
      renderCharts(currentRepos, languageTotals);

      loaderText.textContent = "Checking repository health…";
      renderHealth(currentRepos);

      loaderText.textContent = "Generating AI review…";
      await requestAIReview(profile, currentRepos, languageTotals);

      setStatus("is-live", `@${profile.login}`);
      document.getElementById("profile-section").scrollIntoView({ behavior: "smooth" });
    } catch (err) {
      console.error(err);
      setStatus("is-error", "Error");
      alert(`Couldn't analyze that username: ${err.message}`);
    } finally {
      hideLoader();
    }
  }

  /* ---------- profile ---------- */
  function renderProfile(p) {
    $("profileEmpty").classList.add("hidden");
    $("profileContent").classList.remove("hidden");
    $("pAvatar").src = p.avatar_url;
    $("pAvatar").alt = p.login;
    $("pName").textContent = p.name || p.login;
    $("pLogin").textContent = `@${p.login}`;
    $("pBio").textContent = p.bio || "No bio provided.";
    $("pCompany").textContent = p.company || "—";
    $("pLocation").textContent = p.location || "—";
    $("pCreated").textContent = new Date(p.created_at).toLocaleDateString("en-US", { year: "numeric", month: "short" });
    $("pFollowers").textContent = p.followers;
    $("pFollowing").textContent = p.following;
    $("pRepos").textContent = p.public_repos;
  }

  /* ---------- repositories ---------- */
  function renderRepoGrid(repos) {
    const grid = $("repoGrid");
    grid.innerHTML = "";
    if (!repos.length) {
      grid.innerHTML = `<p class="empty-note">No public repositories found.</p>`;
      return;
    }
    repos
      .sort((a, b) => b.stargazers_count - a.stargazers_count)
      .forEach((r) => {
        const card = document.createElement("div");
        card.className = "repo-card";
        card.dataset.name = r.name.toLowerCase();
        card.dataset.language = (r.language || "").toLowerCase();
        const dotColor = langColors[r.language] || "#8b949e";
        card.innerHTML = `
          <h4><a href="${r.html_url}" target="_blank" rel="noopener">${r.name}</a></h4>
          <p class="repo-desc">${r.description ? escapeHtml(r.description) : "No description provided."}</p>
          <div class="repo-meta">
            ${r.language ? `<span><span class="lang-dot" style="background:${dotColor}"></span>${r.language}</span>` : ""}
            <span><i class="fa-solid fa-star"></i> ${r.stargazers_count}</span>
            <span><i class="fa-solid fa-code-branch"></i> ${r.forks_count}</span>
            <span><i class="fa-solid fa-circle-exclamation"></i> ${r.open_issues_count}</span>
          </div>
          <div class="repo-updated">Updated ${timeAgo(r.pushed_at || r.updated_at)}</div>
        `;
        grid.appendChild(card);
        observeCard(card);
      });
  }

  function populateLanguageFilter(repos) {
    const select = $("langFilter");
    select.innerHTML = `<option value="">All languages</option>`;
    const langs = [...new Set(repos.map((r) => r.language).filter(Boolean))].sort();
    langs.forEach((l) => {
      const opt = document.createElement("option");
      opt.value = l.toLowerCase();
      opt.textContent = l;
      select.appendChild(opt);
    });
  }

  function applyRepoFilters() {
    const term = $("repoSearch").value.trim().toLowerCase();
    const lang = $("langFilter").value;
    document.querySelectorAll("#repoGrid .repo-card").forEach((card) => {
      const matchesTerm = !term || card.dataset.name.includes(term);
      const matchesLang = !lang || card.dataset.language === lang;
      card.style.display = matchesTerm && matchesLang ? "" : "none";
    });
  }
  $("repoSearch").addEventListener("input", applyRepoFilters);
  $("langFilter").addEventListener("change", applyRepoFilters);

  /* ---------- language totals (bytes per language across repos) ---------- */
  async function computeLanguageTotals(repos, username) {
    languageTotals = {};
    const sample = repos.slice(0, 12); // cap requests to stay within rate limits
    await Promise.all(
      sample.map(async (r) => {
        try {
          const langs = await apiGet("languages", { owner: username, repo: r.name });
          Object.entries(langs).forEach(([lang, bytes]) => {
            languageTotals[lang] = (languageTotals[lang] || 0) + bytes;
          });
        } catch (e) {
          /* skip repo on individual failure */
        }
      })
    );
    if (Object.keys(languageTotals).length === 0) {
      repos.forEach((r) => {
        if (r.language) languageTotals[r.language] = (languageTotals[r.language] || 0) + 1;
      });
    }
  }

  /* ---------- repository health ---------- */
  function renderHealth(repos) {
    const list = $("healthList");
    list.innerHTML = "";
    const top = [...repos].sort((a, b) => b.stargazers_count - a.stargazers_count).slice(0, 8);
    if (!top.length) {
      list.innerHTML = `<p class="empty-note">No repositories to check.</p>`;
      return;
    }
    top.forEach((r) => {
      const checks = {
        Description: !!r.description,
        License: !!r.license,
        Topics: (r.topics || []).length > 0,
        Homepage: !!r.homepage,
      };
      const passed = Object.values(checks).filter(Boolean).length;
      const score = Math.round((passed / Object.keys(checks).length) * 100);

      const row = document.createElement("div");
      row.className = "health-row";
      row.innerHTML = `
        <div>
          <h5>${r.name}</h5>
          <div class="health-checks">
            ${Object.entries(checks)
              .map(([label, ok]) => `<span class="${ok ? "ok" : "missing"}"><i class="fa-solid fa-${ok ? "check" : "xmark"}"></i> ${label}</span>`)
              .join("")}
          </div>
        </div>
        <div class="health-score">${score}<small style="font-size:0.9rem;color:var(--muted)">/100</small></div>
      `;
      list.appendChild(row);
      observeCard(row);
    });
  }

  /* ---------- AI review ---------- */
  async function requestAIReview(profile, repos, langTotals) {
    const payload = {
      username: profile.login,
      bio: profile.bio,
      public_repos: profile.public_repos,
      followers: profile.followers,
      top_repos: repos
        .sort((a, b) => b.stargazers_count - a.stargazers_count)
        .slice(0, 10)
        .map((r) => ({
          name: r.name,
          description: r.description,
          language: r.language,
          stars: r.stargazers_count,
          forks: r.forks_count,
          has_license: !!r.license,
          has_topics: (r.topics || []).length > 0,
        })),
      languages: langTotals,
    };

    let review;
    try {
      const res = await fetch(AI_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      review = await res.json();
      if (review.error) throw new Error(review.error);
    } catch (e) {
      review = null;
    }

    renderAIReview(review || fallbackReview(payload));
  }

  // deterministic local fallback so the section never looks empty if
  // no Gemini key is configured in php/config.php
  function fallbackReview(payload) {
    const langCount = Object.keys(payload.languages).length;
    const totalStars = payload.top_repos.reduce((s, r) => s + r.stars, 0);
    const licensed = payload.top_repos.filter((r) => r.has_license).length;
    const documented = payload.top_repos.filter((r) => r.description).length;
    const tagged = payload.top_repos.filter((r) => r.has_topics).length;
    const hasBio = Boolean(payload.bio && payload.bio.trim());
    const score = Math.min(
      100,
      Math.round(
        30 +
        (hasBio ? 5 : 0) +
        Math.min(langCount, 6) * 4 +
        Math.min(totalStars, 200) / 10 +
        licensed * 3 +
        Math.min(documented, 8) * 2 +
        Math.min(tagged, 5)
      )
    );
    return {
      score,
      strengths: [
        payload.public_repos > 10 ? "Active repository count shows consistent building." : "Has a working public presence on GitHub.",
        langCount >= 3 ? `Comfortable across ${langCount} languages.` : "Has a clear primary language.",
      ],
      weaknesses: [
        licensed === 0 ? "Most top repositories are missing a license." : "Some repositories could use clearer documentation.",
        !payload.bio ? "Profile bio is empty." : "Consider pinning best repositories.",
      ],
      suggestions: [
        "Add a README with setup steps to top repositories.",
        "Add topics/tags so repositories are discoverable.",
        "Pin the 6 strongest repositories to the profile.",
      ],
      missing_skills: langCount < 3 ? ["A second backend language", "Testing framework usage"] : ["CI/CD configuration", "Container tooling (Docker)"],
      best_repo: payload.top_repos[0] ? payload.top_repos[0].name : null,
    };
  }

  function renderAIReview(review) {
    const scoreVal = Math.max(0, Math.min(100, Math.round(review.score || 0)));
    $("scoreValue").textContent = scoreVal;
    const ring = $("scoreRing");
    const circumference = 327; // 2 * PI * r(52), matches CSS
    ring.style.strokeDashoffset = circumference - (circumference * scoreVal) / 100;

    fillList("strengthsList", review.strengths);
    fillList("weaknessesList", review.weaknesses);
    fillList("suggestionsList", review.suggestions);
    fillList("missingSkillsList", review.missing_skills);
  }

  function fillList(id, items) {
    const el = $(id);
    el.innerHTML = "";
    if (!items || !items.length) {
      el.innerHTML = `<li class="placeholder">Nothing notable found.</li>`;
      return;
    }
    items.forEach((text) => {
      const li = document.createElement("li");
      li.textContent = text;
      el.appendChild(li);
    });
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  /* ---------- events ---------- */
  document.addEventListener("DOMContentLoaded", () => focusUsernameInput());
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    analyzeUsername(usernameInput.value);
  });
  document.querySelectorAll(".chip-btn[data-user]").forEach((btn) => {
    btn.addEventListener("click", () => {
      usernameInput.value = btn.dataset.user;
      analyzeUsername(btn.dataset.user);
    });
  });
  $("ctaScrollTop").addEventListener("click", () => {
    document.getElementById("hero").scrollIntoView({ behavior: "smooth" });
    usernameInput.focus();
  });
})();
