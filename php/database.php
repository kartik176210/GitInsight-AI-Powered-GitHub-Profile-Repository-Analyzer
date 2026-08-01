<?php
/**
 * database.php — PDO connection singleton for MySQL
 */

require_once __DIR__ . '/config.php';

function db(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', DB_HOST, DB_PORT, DB_NAME);
        try {
            $pdo = new PDO($dsn, DB_USER, DB_PASS, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            ]);
        } catch (PDOException $e) {
            // Database is optional for core analysis features (profile/repos/AI
            // review work without it). Only endpoints that persist data need it.
            if (defined('APP_DEBUG') && APP_DEBUG) {
                throw $e;
            }
            // Let the best-effort persistence helpers handle this failure.  Ending
            // the request here prevents otherwise healthy GitHub API responses
            // from reaching the browser when the optional database is absent.
            throw $e;
        }
    }
    return $pdo;
}

/**
 * Get or create a user row by GitHub login, return its id.
 */
function db_find_or_create_user(string $login, string $avatarUrl = ''): int {
    $pdo = db();
    $stmt = $pdo->prepare('SELECT id FROM users WHERE github_login = ? LIMIT 1');
    $stmt->execute([$login]);
    $row = $stmt->fetch();
    if ($row) return (int) $row['id'];

    $stmt = $pdo->prepare('INSERT INTO users (github_login, avatar_url, created_at) VALUES (?, ?, NOW())');
    $stmt->execute([$login, $avatarUrl]);
    return (int) $pdo->lastInsertId();
}

/**
 * Record a search-history entry for a username.
 */
function db_log_search(string $login): void {
    try {
        $userId = db_find_or_create_user($login);
        $stmt = db()->prepare('INSERT INTO search_history (user_id, searched_login, searched_at) VALUES (?, ?, NOW())');
        $stmt->execute([$userId, $login]);
    } catch (Throwable $e) {
        // Search history is best-effort; never break the request over it.
    }
}

/**
 * Persist a completed analysis (profile snapshot + AI score) for later retrieval.
 */
function db_save_analysis(string $login, array $profile, ?int $score): void {
    try {
        $userId = db_find_or_create_user($login, $profile['avatar_url'] ?? '');
        $stmt = db()->prepare(
            'INSERT INTO saved_analyses (user_id, github_login, public_repos, followers, portfolio_score, raw_profile_json, created_at)
             VALUES (?, ?, ?, ?, ?, ?, NOW())'
        );
        $stmt->execute([
            $userId,
            $login,
            $profile['public_repos'] ?? 0,
            $profile['followers'] ?? 0,
            $score,
            json_encode($profile),
        ]);
    } catch (Throwable $e) {
        // Non-fatal — analysis still renders even if persistence fails.
    }
}
