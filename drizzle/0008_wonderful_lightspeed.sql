CREATE TABLE `email_sequence_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`sequenceType` enum('tutor_activation','learner_booking') NOT NULL,
	`emailNumber` int NOT NULL,
	`sentAt` timestamp NOT NULL DEFAULT (now()),
	`clickToken` varchar(64),
	`redirectUrl` varchar(255),
	`clickedAt` timestamp,
	`convertedAt` timestamp,
	CONSTRAINT `email_sequence_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `expenses` (
	`id` int AUTO_INCREMENT NOT NULL,
	`category` varchar(100) NOT NULL,
	`description` varchar(500) NOT NULL,
	`amount` decimal(10,2) NOT NULL,
	`currency` varchar(10) NOT NULL DEFAULT 'USD',
	`date` varchar(10) NOT NULL,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `expenses_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `intasendCheckouts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`reference` varchar(140) NOT NULL,
	`checkoutId` varchar(100) NOT NULL,
	`signature` text NOT NULL,
	`purpose` enum('tutor_registration','session_payment','wallet_topup') NOT NULL,
	`userId` int NOT NULL,
	`sessionId` int,
	`amount` decimal(10,2) NOT NULL,
	`currency` varchar(3) NOT NULL DEFAULT 'KES',
	`amountUSD` decimal(10,2),
	`status` enum('pending','succeeded','failed') NOT NULL DEFAULT 'pending',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `intasendCheckouts_id` PRIMARY KEY(`id`),
	CONSTRAINT `intasendCheckouts_reference_unique` UNIQUE(`reference`)
);
--> statement-breakpoint
CREATE TABLE `referrals` (
	`id` int AUTO_INCREMENT NOT NULL,
	`referrerId` int NOT NULL,
	`referredId` int NOT NULL,
	`bonusAmount` decimal(10,2) NOT NULL DEFAULT '5.00',
	`status` enum('pending','credited') NOT NULL DEFAULT 'pending',
	`creditedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `referrals_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sessionBids` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionId` int NOT NULL,
	`tutorId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sessionBids_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sessionViolations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionId` int NOT NULL,
	`reportedBy` int NOT NULL,
	`reportedUserId` int NOT NULL,
	`violationType` enum('contact_sharing','outside_payment','harassment','recording','other') NOT NULL,
	`description` text,
	`status` enum('pending','reviewed','banned','dismissed') NOT NULL DEFAULT 'pending',
	`reviewedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sessionViolations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `walletTransactions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`type` enum('referral_bonus','earning','withdrawal','topup','credit') NOT NULL,
	`amount` decimal(10,2) NOT NULL,
	`description` varchar(255),
	`relatedId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `walletTransactions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `notifications` MODIFY COLUMN `type` enum('booking_confirmation','session_reminder','verification_approved','verification_rejected','session_completed','payout_processed','payment','review_request','profile_view','bid_received','session_open') NOT NULL;--> statement-breakpoint
ALTER TABLE `sessions` MODIFY COLUMN `status` enum('awaiting_payment','pending','open','confirmed','completed','cancelled') NOT NULL DEFAULT 'awaiting_payment';--> statement-breakpoint
ALTER TABLE `payments` ADD `paystackReference` varchar(100);--> statement-breakpoint
ALTER TABLE `payments` ADD `intasendReference` varchar(140);--> statement-breakpoint
ALTER TABLE `sessions` ADD `agreedRate` decimal(10,2) DEFAULT '20.00' NOT NULL;--> statement-breakpoint
ALTER TABLE `sessions` ADD `acceptanceDeadline` timestamp;--> statement-breakpoint
ALTER TABLE `users` ADD `referralCode` varchar(12);--> statement-breakpoint
ALTER TABLE `users` ADD `referredBy` int;--> statement-breakpoint
ALTER TABLE `users` ADD `walletBalance` decimal(10,2) DEFAULT '0.00' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_referralCode_unique` UNIQUE(`referralCode`);--> statement-breakpoint
CREATE INDEX `esl_userId_idx` ON `email_sequence_logs` (`userId`);--> statement-breakpoint
CREATE INDEX `esl_token_idx` ON `email_sequence_logs` (`clickToken`);--> statement-breakpoint
CREATE INDEX `expenses_date_idx` ON `expenses` (`date`);--> statement-breakpoint
CREATE INDEX `expenses_createdBy_idx` ON `expenses` (`createdBy`);--> statement-breakpoint
CREATE INDEX `intasendCheckouts_reference_idx` ON `intasendCheckouts` (`reference`);--> statement-breakpoint
CREATE INDEX `intasendCheckouts_userId_idx` ON `intasendCheckouts` (`userId`);--> statement-breakpoint
CREATE INDEX `referrals_referrerId_idx` ON `referrals` (`referrerId`);--> statement-breakpoint
CREATE INDEX `referrals_referredId_idx` ON `referrals` (`referredId`);--> statement-breakpoint
CREATE INDEX `sessionBids_sessionId_idx` ON `sessionBids` (`sessionId`);--> statement-breakpoint
CREATE INDEX `sessionBids_tutorId_idx` ON `sessionBids` (`tutorId`);--> statement-breakpoint
CREATE INDEX `violations_sessionId_idx` ON `sessionViolations` (`sessionId`);--> statement-breakpoint
CREATE INDEX `violations_reportedBy_idx` ON `sessionViolations` (`reportedBy`);--> statement-breakpoint
CREATE INDEX `walletTransactions_userId_idx` ON `walletTransactions` (`userId`);