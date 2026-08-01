<?php
/**
 * github.php — proxies the official GitHub REST API for the frontend.
 * The GitHub token lives only in config.php and is attached server-side,
 * so it is never visible in the browser.
 *
 * Usage: php/github.php?action=profile&username=octocat
 */

require_once __DIR__ . '/functions.php';
require_once __DIR__ . '/database.php';

header('Access-Control-Allow-Origin: *');

$action = $_GET['action'] ?? '';
// The dashboard sends refresh=1 for a new analysis so that its score is based
// on the current GitHub profile rather than a short-lived cached snapshot.
$useCache = ($_GET['refresh'] ?? '') !== '1';

switch ($action) {

    case 'profile': {
        $username = sanitize_identifier($_GET['username'] ?? '');
        // Profile details (especially bio) should reflect GitHub edits right away.
        $profile = github_get("/users/{$username}", false);
        db_log_search($username);
        json_response($profile);
        break;
    }

    case 'repos': {
        $username = sanitize_identifier($_GET['username'] ?? '');
        $page = 1;
        $all = [];
        do {
            $batch = github_get("/users/{$username}/repos?per_page=100&page={$page}&sort=updated", $useCache);
            $all = array_merge($all, $batch);
            $page++;
        } while (count($batch) === 100 && $page <= 5); // safety cap at 500 repos
        json_response($all);
        break;
    }

    case 'languages': {
        $owner = sanitize_identifier($_GET['owner'] ?? '');
        $repo = sanitize_identifier($_GET['repo'] ?? '');
        $languages = github_get("/repos/{$owner}/{$repo}/languages", $useCache);
        json_response($languages);
        break;
    }

    case 'repo': {
        $owner = sanitize_identifier($_GET['owner'] ?? '');
        $repo = sanitize_identifier($_GET['repo'] ?? '');
        $details = github_get("/repos/{$owner}/{$repo}", $useCache);
        json_response($details);
        break;
    }

    case 'readme': {
        $owner = sanitize_identifier($_GET['owner'] ?? '');
        $repo = sanitize_identifier($_GET['repo'] ?? '');
        $readme = github_get("/repos/{$owner}/{$repo}/readme", $useCache);
        if (isset($readme['content'])) {
            $readme['decoded_content'] = base64_decode(str_replace("\n", '', $readme['content']));
        }
        json_response($readme);
        break;
    }

    case 'commits': {
        $owner = sanitize_identifier($_GET['owner'] ?? '');
        $repo = sanitize_identifier($_GET['repo'] ?? '');
        $commits = github_get("/repos/{$owner}/{$repo}/commits?per_page=30", $useCache);
        json_response($commits);
        break;
    }

    default:
        json_error('Unknown or missing action. Expected one of: profile, repos, languages, repo, readme, commits.', 400);
}

exit;
