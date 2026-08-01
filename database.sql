-- =========================================================
-- GitInsight — database schema
-- Import with: mysql -u root -p gitinsight < database.sql
-- =========================================================

CREATE DATABASE IF NOT EXISTS gitinsight CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE gitinsight;

-- App-known users (identified by the GitHub logins that have been analyzed)
CREATE TABLE IF NOT EXISTS users (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    github_login VARCHAR(100) NOT NULL UNIQUE,
    avatar_url VARCHAR(500) DEFAULT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- One row per completed analysis run, snapshotting the AI score and raw profile
CREATE TABLE IF NOT EXISTS saved_analyses (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    github_login VARCHAR(100) NOT NULL,
    public_repos INT UNSIGNED DEFAULT 0,
    followers INT UNSIGNED DEFAULT 0,
    portfolio_score TINYINT UNSIGNED DEFAULT NULL,
    raw_profile_json JSON DEFAULT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_login (github_login)
) ENGINE=InnoDB;

-- Repositories a signed-in visitor has starred/favorited within the app
CREATE TABLE IF NOT EXISTS favorites (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    repo_full_name VARCHAR(255) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY uniq_user_repo (user_id, repo_full_name)
) ENGINE=InnoDB;

-- Every username searched, for a lightweight "recently analyzed" feature
CREATE TABLE IF NOT EXISTS search_history (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    searched_login VARCHAR(100) NOT NULL,
    searched_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_searched_at (searched_at)
) ENGINE=InnoDB;
