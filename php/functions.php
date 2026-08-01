<?php
/**
 * functions.php — shared helpers used by github.php and gemini.php
 */

require_once __DIR__ . '/config.php';

/**
 * Send a JSON response and terminate the script.
 */
function json_response($data, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_SLASHES);
    exit;
}

/**
 * Send a JSON error response and terminate the script.
 */
function json_error(string $message, int $status = 400): void {
    json_response(['error' => $message], $status);
}

/**
 * Basic allow-list sanitizer for GitHub usernames / repo names.
 */
function sanitize_identifier(string $value): string {
    // Normalize whitespace early (handles "@ octocat", pasted URLs with newlines, etc.)
    $value = trim($value);
    $value = preg_replace('/\s+/', '', $value);

    // Allow a pasted "@username" (after whitespace normalization this also covers "@username")
    if ($value !== '' && $value[0] === '@') {
        $value = substr($value, 1);
    }

    // A profile URL may be pasted directly from GitHub. Convert it to its
    // username before applying the regular identifier allow-list.
    if (preg_match('~^(?:https?://)?(?:www\.)?github\.com/([A-Za-z0-9-]+)/?(?:[?#].*)?$~i', $value, $match)) {
        $value = $match[1];
    }

    if (!preg_match('/^[A-Za-z0-9._-]{1,100}$/', $value)) {
        json_error('Invalid identifier supplied.', 422);
    }
    return $value;
}

/**
 * Perform a GET request against the GitHub REST API using cURL.
 * Returns the decoded JSON body. Handles auth header + rate limit errors.
 */
function github_get(string $path, bool $useCache = true): array {
    $url = GITHUB_API_BASE . $path;
    $cacheFile = cache_path_for($url);

    if ($useCache && ($cached = cache_read($cacheFile))) {
        return $cached;
    }

    $ch = curl_init($url);
    $headers = [
        'Accept: application/vnd.github+json',
        'User-Agent: GitInsight-App',
        'X-GitHub-Api-Version: 2022-11-28',
    ];
    if (defined('GITHUB_TOKEN') && GITHUB_TOKEN && GITHUB_TOKEN !== 'YOUR_GITHUB_PERSONAL_ACCESS_TOKEN') {
        $headers[] = 'Authorization: Bearer ' . GITHUB_TOKEN;
    }

    curl_setopt_array($ch, [
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 15,
        CURLOPT_FOLLOWLOCATION => true,
    ]);

    $body = curl_exec($ch);
    $status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlError = curl_error($ch);
    curl_close($ch);

    if ($body === false) {
        json_error('GitHub API request failed: ' . $curlError, 502);
    }

    $decoded = json_decode($body, true);

    // 403 rate-limit UX:
    // - Do NOT kill the whole frontend analysis.
    // - But return a shape that the frontend can render.
    if ($status === 403 && isset($decoded['message']) && stripos($decoded['message'], 'rate limit') !== false) {
        // If the frontend asked for the user profile, return a minimal profile object.
        // github.php typically calls /users/{username}
        if (preg_match('~^/users/([^/]+)$~', $path, $m) || preg_match('~^users/([^/]+)$~', $path, $m)) {
            $login = $m[1];
            return [
                'login' => $login,
                'bio' => null,
                'public_repos' => 0,
                'followers' => 0,
                'following' => 0,
                'avatar_url' => null,
            ];
        }

        // Other endpoints: return empty list/payload.
        return [];
    }
    if ($status === 404) {
        json_error('GitHub resource not found.', 404);
    }
    if ($status >= 400) {
        json_error($decoded['message'] ?? 'GitHub API error.', $status);
    }

    if ($useCache) {
        cache_write($cacheFile, $decoded);
    }
    return $decoded;
}

/* ---------------- lightweight file cache ---------------- */

function cache_dir(): string {
    $dir = __DIR__ . '/../cache';
    if (!is_dir($dir)) {
        @mkdir($dir, 0775, true);
    }
    return $dir;
}

function cache_path_for(string $key): string {
    return cache_dir() . '/' . md5($key) . '.json';
}

function cache_read(string $file) {
    if (!is_file($file)) return null;
    if (time() - filemtime($file) > APP_CACHE_TTL) return null;
    $contents = @file_get_contents($file);
    return $contents ? json_decode($contents, true) : null;
}

function cache_write(string $file, $data): void {
    @file_put_contents($file, json_encode($data));
}
