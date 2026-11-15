-- Run once on an existing database. Original user accounts were administrators.
USE projectvault;
ALTER TABLE users ADD COLUMN role ENUM('admin','customer') NOT NULL DEFAULT 'admin';
ALTER TABLE users ALTER COLUMN role SET DEFAULT 'customer';
ALTER TABLE rentals ADD COLUMN customer_user_id INT NULL, ADD CONSTRAINT fk_rental_customer FOREIGN KEY (customer_user_id) REFERENCES users(id);
