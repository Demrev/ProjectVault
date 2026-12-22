CREATE DATABASE IF NOT EXISTS projectvault CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE projectvault;
CREATE TABLE IF NOT EXISTS users (id INT AUTO_INCREMENT PRIMARY KEY,name VARCHAR(100) NOT NULL,email VARCHAR(190) UNIQUE NOT NULL,password_hash VARCHAR(255) NOT NULL,role ENUM('admin','customer') NOT NULL DEFAULT 'customer');
CREATE TABLE IF NOT EXISTS equipment (id INT AUTO_INCREMENT PRIMARY KEY,name VARCHAR(150) NOT NULL,description VARCHAR(200) NOT NULL,category VARCHAR(50) NOT NULL,rate DECIMAL(10,2) NOT NULL,status ENUM('Available','Rented','Maintenance') NOT NULL DEFAULT 'Available',image VARCHAR(1000) NOT NULL);
CREATE TABLE IF NOT EXISTS rentals (id VARCHAR(30) PRIMARY KEY,customer_user_id INT NULL,customer TEXT NOT NULL,initials VARCHAR(4) NOT NULL,color VARCHAR(20) NOT NULL,equipment VARCHAR(150) NOT NULL,start DATE NOT NULL,end DATE NOT NULL,total DECIMAL(10,2) NOT NULL,status ENUM('Active','Due today','Returned') DEFAULT 'Active',created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,FOREIGN KEY (customer_user_id) REFERENCES users(id),INDEX booking_dates (equipment,start,end));

CREATE TABLE IF NOT EXISTS rental_requests (
 id VARCHAR(30) PRIMARY KEY,
 customer_user_id INT NOT NULL,
 equipment_id INT NOT NULL,
 start DATE NOT NULL,
 end DATE NOT NULL,
 daily_rate DECIMAL(10,2) NOT NULL,
 total DECIMAL(10,2) NOT NULL,
 note VARCHAR(1000) NOT NULL DEFAULT '',
 status ENUM('Pending','Approved','Declined') NOT NULL DEFAULT 'Pending',
 review_note VARCHAR(500) NOT NULL DEFAULT '',
 rental_id VARCHAR(30) NULL UNIQUE,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 reviewed_at TIMESTAMP NULL,
 FOREIGN KEY (customer_user_id) REFERENCES users(id),
 FOREIGN KEY (equipment_id) REFERENCES equipment(id),
 FOREIGN KEY (rental_id) REFERENCES rentals(id),
 INDEX customer_requests (customer_user_id,status),
 INDEX equipment_requests (equipment_id,start,end)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE equipment
 ADD COLUMN IF NOT EXISTS asset_id VARCHAR(40) NULL UNIQUE,
 ADD COLUMN IF NOT EXISTS brand VARCHAR(100) NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS model VARCHAR(100) NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS serial_number VARCHAR(100) NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS storage_location VARCHAR(100) NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS item_condition VARCHAR(30) NOT NULL DEFAULT 'Good',
 ADD COLUMN IF NOT EXISTS service_state VARCHAR(30) NOT NULL DEFAULT 'Available';
ALTER TABLE rentals ADD COLUMN IF NOT EXISTS supervisor VARCHAR(100) NOT NULL DEFAULT '';
ALTER TABLE users
 ADD COLUMN IF NOT EXISTS enabled TINYINT(1) NOT NULL DEFAULT 1,
 ADD COLUMN IF NOT EXISTS session_version INT NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS profile_photos (
 user_id INT PRIMARY KEY,
 revision CHAR(32) NOT NULL,
 photo MEDIUMBLOB NOT NULL,
 FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS activity_log (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 actor_id INT NOT NULL,
 action VARCHAR(64) NOT NULL,
 target VARCHAR(160) NOT NULL,
 logged_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) CHARACTER SET utf8mb4;
CREATE TABLE IF NOT EXISTS category_rules (
 category VARCHAR(50) PRIMARY KEY,
 max_days INT NOT NULL,
 approval VARCHAR(40) NOT NULL
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE equipment ADD COLUMN IF NOT EXISTS rental_rate DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE rental_requests ADD COLUMN IF NOT EXISTS rental_rate DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE rentals ADD COLUMN IF NOT EXISTS rental_rate DECIMAL(10,2) NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS payment_methods (
 method VARCHAR(24) PRIMARY KEY,
 instructions VARCHAR(400) NOT NULL
);
CREATE TABLE IF NOT EXISTS payments (
 id INT AUTO_INCREMENT PRIMARY KEY,
 loan_id VARCHAR(30) NOT NULL,
 method VARCHAR(24) NOT NULL,
 amount DECIMAL(10,2) NOT NULL,
 reference_no VARCHAR(80) NOT NULL DEFAULT '',
 proof MEDIUMBLOB,
 mime VARCHAR(20),
 state ENUM('Pending','Verified','Rejected') NOT NULL,
 submitted_by INT NOT NULL,
 submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 reviewed_by INT,
 reviewed_at TIMESTAMP NULL,
 note VARCHAR(300) NOT NULL DEFAULT '',
 FOREIGN KEY (loan_id) REFERENCES rentals(id),
 INDEX lookup_ref(method,reference_no)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS maya_sandbox (
 checkout_id CHAR(36) PRIMARY KEY,
 reference CHAR(26) NOT NULL UNIQUE,
 loan_id VARCHAR(30) NOT NULL,
 borrower INT NOT NULL,
 amount DECIMAL(10,2) NOT NULL,
 checkout_url VARCHAR(1024) NOT NULL,
 state ENUM('Pending','Success','Failed','Cancelled','Expired') NOT NULL DEFAULT 'Pending',
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 checked_at TIMESTAMP NULL,
 FOREIGN KEY (loan_id) REFERENCES rentals(id),
 FOREIGN KEY (borrower) REFERENCES users(id),
 INDEX loan_status (loan_id,state)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
