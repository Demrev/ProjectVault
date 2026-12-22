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
