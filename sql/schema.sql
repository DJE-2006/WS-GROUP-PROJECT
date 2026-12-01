CREATE DATABASE IF NOT EXISTS cleartrack
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE cleartrack;

DROP TABLE IF EXISTS clearances;
DROP TABLE IF EXISTS requirements;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS offices;

CREATE TABLE offices (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  description VARCHAR(255) NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_offices_name UNIQUE (name)
) ENGINE=InnoDB;

CREATE TABLE users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name     VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('student', 'staff', 'admin') NOT NULL DEFAULT 'student',
  student_no    VARCHAR(20) NULL,
  office_id     INT UNSIGNED NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_users_email UNIQUE (email),
  CONSTRAINT uq_users_student_no UNIQUE (student_no),
  CONSTRAINT fk_users_office FOREIGN KEY (office_id)
    REFERENCES offices (id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE requirements (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  office_id   INT UNSIGNED NOT NULL,
  title       VARCHAR(150) NOT NULL,
  description VARCHAR(500) NULL,
  is_active   TINYINT(1) NOT NULL DEFAULT 1,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_requirements_office FOREIGN KEY (office_id)
    REFERENCES offices (id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE clearances (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id     INT UNSIGNED NOT NULL,
  requirement_id INT UNSIGNED NOT NULL,
  status         ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  remarks        VARCHAR(500) NULL,
  reviewed_by    INT UNSIGNED NULL,
  submitted_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at    TIMESTAMP NULL DEFAULT NULL,
  CONSTRAINT uq_clearance_student_req UNIQUE (student_id, requirement_id),
  CONSTRAINT fk_clearances_student FOREIGN KEY (student_id)
    REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_clearances_requirement FOREIGN KEY (requirement_id)
    REFERENCES requirements (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_clearances_reviewer FOREIGN KEY (reviewed_by)
    REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  INDEX idx_clearances_status (status)
) ENGINE=InnoDB;
