-- MySQL 8.0.19 or newer. This file creates missing tables without deleting data.
CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  username VARCHAR(30) NOT NULL,
  password_hash VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NULL,
  created_at DATETIME(3) NOT NULL,
  UNIQUE KEY uq_users_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;

CREATE TABLE IF NOT EXISTS sessions (
  token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  created_at DATETIME(3) NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  KEY ix_sessions_expiry (expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;

CREATE TABLE IF NOT EXISTS score_runs (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  run_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  mode ENUM('classic', 'hunt') NOT NULL,
  rules_version VARCHAR(128) NOT NULL,
  active_duration_ms BIGINT UNSIGNED NOT NULL,
  end_reason ENUM('collision', 'board_filled', 'quit', 'completed') NOT NULL,
  food_eaten BIGINT UNSIGNED NULL,
  score BIGINT NOT NULL,
  food_score BIGINT NOT NULL,
  time_score BIGINT NOT NULL,
  fingerprint CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  created_at DATETIME(3) NOT NULL,
  UNIQUE KEY uq_runs_user_run (user_id, run_id),
  KEY ix_runs_history (user_id, mode, created_at, id),
  CONSTRAINT fk_runs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT chk_runs_score_sum CHECK (score = food_score + time_score)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;

CREATE TABLE IF NOT EXISTS run_level_results (
  run_pk CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  level_index SMALLINT UNSIGNED NOT NULL,
  level_id VARCHAR(128) NOT NULL,
  active_duration_ms BIGINT UNSIGNED NOT NULL,
  prey_caught JSON NOT NULL,
  food_score BIGINT NOT NULL,
  time_score BIGINT NOT NULL,
  score BIGINT NOT NULL,
  PRIMARY KEY (run_pk, level_index),
  UNIQUE KEY uq_levels_run_level (run_pk, level_id),
  CONSTRAINT fk_levels_run FOREIGN KEY (run_pk) REFERENCES score_runs(id) ON DELETE CASCADE,
  CONSTRAINT chk_levels_score_sum CHECK (score = food_score + time_score)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;

CREATE TABLE IF NOT EXISTS personal_records (
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  mode ENUM('classic', 'hunt') NOT NULL,
  score BIGINT NOT NULL,
  run_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  achieved_at DATETIME(3) NOT NULL,
  PRIMARY KEY (user_id, mode),
  KEY ix_records_leaderboard (mode, score, achieved_at, user_id),
  CONSTRAINT fk_records_run FOREIGN KEY (user_id, run_id) REFERENCES score_runs(user_id, run_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;
