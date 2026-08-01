/**
 * charts.js — Chart.js rendering for GitInsight analytics section
 */
(function () {
  "use strict";

  const palette = ["#58a6ff", "#3fb950", "#a371f7", "#d29922", "#f85149", "#39c5cf", "#f778ba", "#8b949e"];

  let languageChart, starsForksChart, activityChart;

  Chart.defaults.color = "#8b949e";
  Chart.defaults.font.family = "Inter, system-ui, sans-serif";
  Chart.defaults.borderColor = "rgba(230,237,243,0.08)";

  function renderLanguageChart(languageTotals) {
    const ctx = document.getElementById("languageChart");
    if (!ctx) return;
    const entries = Object.entries(languageTotals).sort((a, b) => b[1] - a[1]).slice(0, 8);
    if (languageChart) languageChart.destroy();
    languageChart = new Chart(ctx, {
      type: "doughnut",
      data: {
        labels: entries.map((e) => e[0]),
        datasets: [
          {
            data: entries.map((e) => e[1]),
            backgroundColor: palette,
            borderColor: "#0b0f16",
            borderWidth: 2,
          },
        ],
      },
      options: {
        plugins: { legend: { position: "right", labels: { boxWidth: 10, padding: 14 } } },
        cutout: "62%",
      },
    });
  }

  function renderStarsForksChart(repos) {
    const ctx = document.getElementById("starsForksChart");
    if (!ctx) return;
    const top = [...repos].sort((a, b) => b.stargazers_count - a.stargazers_count).slice(0, 6);
    if (starsForksChart) starsForksChart.destroy();
    starsForksChart = new Chart(ctx, {
      type: "bar",
      data: {
        labels: top.map((r) => r.name),
        datasets: [
          { label: "Stars", data: top.map((r) => r.stargazers_count), backgroundColor: "#58a6ff", borderRadius: 6 },
          { label: "Forks", data: top.map((r) => r.forks_count), backgroundColor: "#3fb950", borderRadius: 6 },
        ],
      },
      options: {
        scales: {
          x: { grid: { display: false } },
          y: { grid: { color: "rgba(230,237,243,0.06)" }, beginAtZero: true },
        },
        plugins: { legend: { position: "top", labels: { boxWidth: 10 } } },
      },
    });
  }

  function renderActivityChart(repos) {
    const ctx = document.getElementById("activityChart");
    if (!ctx) return;
    // Bucket repos by month of last push, last 6 months
    const now = new Date();
    const buckets = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      buckets.push({ label: d.toLocaleString("default", { month: "short" }), year: d.getFullYear(), month: d.getMonth(), count: 0 });
    }
    repos.forEach((r) => {
      const pushed = new Date(r.pushed_at || r.updated_at);
      buckets.forEach((b) => {
        if (pushed.getFullYear() === b.year && pushed.getMonth() === b.month) b.count += 1;
      });
    });
    if (activityChart) activityChart.destroy();
    activityChart = new Chart(ctx, {
      type: "line",
      data: {
        labels: buckets.map((b) => b.label),
        datasets: [
          {
            label: "Repos pushed",
            data: buckets.map((b) => b.count),
            borderColor: "#a371f7",
            backgroundColor: "rgba(163,113,247,0.18)",
            fill: true,
            tension: 0.35,
            pointBackgroundColor: "#a371f7",
          },
        ],
      },
      options: {
        scales: {
          x: { grid: { display: false } },
          y: { grid: { color: "rgba(230,237,243,0.06)" }, beginAtZero: true, ticks: { stepSize: 1 } },
        },
        plugins: { legend: { display: false } },
      },
    });
  }

  window.GitInsightCharts = { renderLanguageChart, renderStarsForksChart, renderActivityChart };
})();
