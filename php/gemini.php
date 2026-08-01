<?php
/**
 * gemini.php — optional AI portfolio review via Google Gemini.
 * Only runs after real GitHub data has already been fetched by github.php;
 * this endpoint never talks to GitHub itself, only summarizes JSON the
 * frontend already retrieved.
 *
 * If GEMINI_API_KEY is empty in config.php, this responds with a 501 and
 * the frontend silently falls back to its local deterministic review
 * (see fallbackReview() in js/app.js) so the feature degrades gracefully.
 */

require_once __DIR__ . '/functions.php';

header('Access-Control-Allow-Origin: *');
header('Content-Type: application/json; charset=utf-8');

if (!defined('GEMINI_API_KEY') || GEMINI_API_KEY === '') {
    json_error('Gemini API key not configured.', 501);
}

$raw = file_get_contents('php://input');
$payload = json_decode($raw, true);
if (!$payload || !isset($payload['username'])) {
    json_error('Invalid analysis payload.', 422);
}

$prompt = build_review_prompt($payload);

$url = GEMINI_API_BASE . '/' . GEMINI_MODEL . ':generateContent?key=' . urlencode(GEMINI_API_KEY);

$body = [
    'contents' => [[
        'parts' => [['text' => $prompt]],
    ]],
    'generationConfig' => [
        'temperature' => 0.4,
        'responseMimeType' => 'application/json',
    ],
];

$ch = curl_init($url);
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => json_encode($body),
    CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 20,
]);
$response = curl_exec($ch);
$status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
$curlErr = curl_error($ch);
curl_close($ch);

if ($response === false) {
    json_error('Gemini request failed: ' . $curlErr, 502);
}

$decoded = json_decode($response, true);
if ($status >= 400) {
    json_error($decoded['error']['message'] ?? 'Gemini API error.', $status);
}

$text = $decoded['candidates'][0]['content']['parts'][0]['text'] ?? null;
if (!$text) {
    json_error('Gemini returned an empty response.', 502);
}

$review = json_decode($text, true);
if (!$review) {
    json_error('Could not parse Gemini response as JSON.', 502);
}

json_response($review);

/**
 * Build a structured-output prompt from the GitHub data summary
 * the frontend collected (top repos, languages, follower counts).
 */
function build_review_prompt(array $p): string {
    $summary = json_encode($p, JSON_UNESCAPED_SLASHES);
    return <<<PROMPT
You are a senior software engineering mentor reviewing a developer's public
GitHub portfolio. Respond with ONLY valid JSON (no markdown, no commentary)
matching exactly this shape:

{
  "score": <integer 0-100>,
  "strengths": [<2-4 short strings>],
  "weaknesses": [<2-4 short strings>],
  "suggestions": [<3-5 short actionable strings>],
  "missing_skills": [<2-4 short strings>],
  "best_repo": <string, the single best repository name from the data, or null>
}

Base the review strictly on this GitHub data summary:
{$summary}
PROMPT;
}
