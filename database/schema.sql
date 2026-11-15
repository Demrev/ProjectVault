CREATE DATABASE IF NOT EXISTS projectvault CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE projectvault;
CREATE TABLE IF NOT EXISTS users (id INT AUTO_INCREMENT PRIMARY KEY,name VARCHAR(100) NOT NULL,email VARCHAR(190) UNIQUE NOT NULL,password_hash VARCHAR(255) NOT NULL,role ENUM('admin','customer') NOT NULL DEFAULT 'customer');
CREATE TABLE IF NOT EXISTS equipment (id INT AUTO_INCREMENT PRIMARY KEY,name VARCHAR(150) NOT NULL,description VARCHAR(200) NOT NULL,category VARCHAR(50) NOT NULL,rate DECIMAL(10,2) NOT NULL,status ENUM('Available','Rented','Maintenance') NOT NULL DEFAULT 'Available',image VARCHAR(1000) NOT NULL);
CREATE TABLE IF NOT EXISTS rentals (id VARCHAR(30) PRIMARY KEY,customer_user_id INT NULL,customer TEXT NOT NULL,initials VARCHAR(4) NOT NULL,color VARCHAR(20) NOT NULL,equipment VARCHAR(150) NOT NULL,start DATE NOT NULL,end DATE NOT NULL,total DECIMAL(10,2) NOT NULL,status ENUM('Active','Due today','Returned') DEFAULT 'Active',created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,FOREIGN KEY (customer_user_id) REFERENCES users(id),INDEX booking_dates (equipment,start,end));
INSERT INTO equipment (name,description,category,rate,status,image) SELECT 'Sony Alpha a7 IV','Mirrorless camera · Sony','Cameras',85,'Available','https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=500&auto=format&fit=crop' WHERE NOT EXISTS (SELECT 1 FROM equipment);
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
