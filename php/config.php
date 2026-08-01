<?php
/**
 * config.php — GitInsight configuration
 * -------------------------------------------------------
 * Keep this file OUT of version control (add to .gitignore).
 * Never reference these constants from JavaScript — they are
 * only ever read on the server inside php/*.php.
 */

// ---- GitHub REST API ----
// A personal access token raises the anonymous 60 req/hr limit to 5,000 req/hr.
// Create one at https://github.com/settings/tokens (no scopes needed for public data).
/**
 * GitHub token (optional but recommended to avoid rate limits).
 * Prefer an environment variable:
 *   - Windows: setx GITHUB_TOKEN "ghp_xxx"  (then restart Apache/PHP)
 * Fallback to constant default to keep backward compatibility.
 */
$envToken = getenv('GITHUB_TOKEN');
define('GITHUB_TOKEN', $envToken ?: 'YOUR_GITHUB_PERSONAL_ACCESS_TOKEN');
define('GITHUB_API_BASE', 'https://api.github.com');

// ---- Google Gemini (optional AI review) ----
// Leave blank to let the frontend fall back to a local deterministic review.
define('GEMINI_API_KEY', '');
define('GEMINI_MODEL', 'gemini-1.5-flash');
define('GEMINI_API_BASE', 'https://generativelanguage.googleapis.com/v1beta/models');

// ---- MySQL / MariaDB ----
define('DB_HOST', '127.0.0.1');
define('DB_PORT', '3306');
define('DB_NAME', 'gitinsight');
define('DB_USER', 'root');
define('DB_PASS', '');

// ---- App ----
define('APP_CACHE_TTL', 300); // seconds to cache GitHub API responses in /php/cache
define('APP_DEBUG', false);
