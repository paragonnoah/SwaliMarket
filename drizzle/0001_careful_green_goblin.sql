CREATE TABLE `learnerProfiles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`bio` text,
	`proficiencyLevel` enum('beginner','intermediate','advanced') DEFAULT 'beginner',
	`learningGoals` text,
	`isVerified` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `learnerProfiles_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `learnerVerifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`emailVerificationStatus` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
	`governmentIdStatus` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
	`overallStatus` enum('pending','verified','rejected') NOT NULL DEFAULT 'pending',
	`rejectionReason` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `learnerVerifications_id` PRIMARY KEY(`id`),
	CONSTRAINT `learnerVerifications_userId_unique` UNIQUE(`userId`)
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`type` enum('booking_confirmation','session_reminder','verification_approved','verification_rejected','session_completed','payout_processed') NOT NULL,
	`title` varchar(255) NOT NULL,
	`message` text NOT NULL,
	`relatedEntityId` int,
	`relatedEntityType` varchar(50),
	`isRead` boolean NOT NULL DEFAULT false,
	`emailSent` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `payments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionId` int NOT NULL,
	`learnerId` int NOT NULL,
	`tutorId` int NOT NULL,
	`amount` decimal(10,2) NOT NULL,
	`currency` varchar(3) NOT NULL DEFAULT 'USD',
	`stripePaymentIntentId` varchar(255),
	`status` enum('pending','succeeded','failed','refunded') NOT NULL DEFAULT 'pending',
	`paymentMethod` varchar(50),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `payments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `payouts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tutorId` int NOT NULL,
	`sessionId` int NOT NULL,
	`paymentId` int NOT NULL,
	`amount` decimal(10,2) NOT NULL,
	`currency` varchar(3) NOT NULL DEFAULT 'USD',
	`stripePayoutId` varchar(255),
	`status` enum('pending','in_transit','paid','failed') NOT NULL DEFAULT 'pending',
	`scheduledDate` timestamp,
	`paidDate` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `payouts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tutorId` int NOT NULL,
	`learnerId` int NOT NULL,
	`startTime` timestamp NOT NULL,
	`endTime` timestamp NOT NULL,
	`durationMinutes` int NOT NULL,
	`status` enum('pending','confirmed','completed','cancelled') NOT NULL DEFAULT 'pending',
	`cancellationReason` text,
	`cancelledBy` int,
	`cancelledAt` timestamp,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `stripeCustomers` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`stripeCustomerId` varchar(255) NOT NULL,
	`stripeConnectAccountId` varchar(255),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `stripeCustomers_id` PRIMARY KEY(`id`),
	CONSTRAINT `stripeCustomers_userId_unique` UNIQUE(`userId`),
	CONSTRAINT `stripeCustomers_stripeCustomerId_unique` UNIQUE(`stripeCustomerId`)
);
--> statement-breakpoint
CREATE TABLE `tutorAvailability` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`dayOfWeek` int NOT NULL,
	`startTime` varchar(5) NOT NULL,
	`endTime` varchar(5) NOT NULL,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tutorAvailability_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tutorProfiles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`bio` text,
	`languages` text,
	`yearsOfExperience` int,
	`hourlyRate` decimal(10,2) NOT NULL DEFAULT '20.00',
	`isVerified` boolean NOT NULL DEFAULT false,
	`verificationBadge` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tutorProfiles_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tutorVerifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`nationalIdStatus` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
	`selfieStatus` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
	`phoneVerificationStatus` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
	`profileApprovalStatus` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
	`overallStatus` enum('pending','verified','rejected') NOT NULL DEFAULT 'pending',
	`rejectionReason` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tutorVerifications_id` PRIMARY KEY(`id`),
	CONSTRAINT `tutorVerifications_userId_unique` UNIQUE(`userId`)
);
--> statement-breakpoint
CREATE TABLE `verificationDocuments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`documentType` enum('national_id','selfie','government_id') NOT NULL,
	`fileUrl` text NOT NULL,
	`fileKey` text NOT NULL,
	`status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
	`rejectionReason` text,
	`uploadedAt` timestamp NOT NULL DEFAULT (now()),
	`reviewedAt` timestamp,
	`reviewedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `verificationDocuments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `userType` enum('tutor','learner');--> statement-breakpoint
CREATE INDEX `learnerProfiles_userId_idx` ON `learnerProfiles` (`userId`);--> statement-breakpoint
CREATE INDEX `learnerVerifications_userId_idx` ON `learnerVerifications` (`userId`);--> statement-breakpoint
CREATE INDEX `notifications_userId_idx` ON `notifications` (`userId`);--> statement-breakpoint
CREATE INDEX `notifications_isRead_idx` ON `notifications` (`isRead`);--> statement-breakpoint
CREATE INDEX `payments_sessionId_idx` ON `payments` (`sessionId`);--> statement-breakpoint
CREATE INDEX `payments_learnerId_idx` ON `payments` (`learnerId`);--> statement-breakpoint
CREATE INDEX `payments_tutorId_idx` ON `payments` (`tutorId`);--> statement-breakpoint
CREATE INDEX `payments_status_idx` ON `payments` (`status`);--> statement-breakpoint
CREATE INDEX `payouts_tutorId_idx` ON `payouts` (`tutorId`);--> statement-breakpoint
CREATE INDEX `payouts_sessionId_idx` ON `payouts` (`sessionId`);--> statement-breakpoint
CREATE INDEX `payouts_status_idx` ON `payouts` (`status`);--> statement-breakpoint
CREATE INDEX `sessions_tutorId_idx` ON `sessions` (`tutorId`);--> statement-breakpoint
CREATE INDEX `sessions_learnerId_idx` ON `sessions` (`learnerId`);--> statement-breakpoint
CREATE INDEX `sessions_status_idx` ON `sessions` (`status`);--> statement-breakpoint
CREATE INDEX `sessions_startTime_idx` ON `sessions` (`startTime`);--> statement-breakpoint
CREATE INDEX `stripeCustomers_userId_idx` ON `stripeCustomers` (`userId`);--> statement-breakpoint
CREATE INDEX `tutorAvailability_userId_idx` ON `tutorAvailability` (`userId`);--> statement-breakpoint
CREATE INDEX `tutorProfiles_userId_idx` ON `tutorProfiles` (`userId`);--> statement-breakpoint
CREATE INDEX `tutorVerifications_userId_idx` ON `tutorVerifications` (`userId`);--> statement-breakpoint
CREATE INDEX `verificationDocuments_userId_idx` ON `verificationDocuments` (`userId`);--> statement-breakpoint
CREATE INDEX `verificationDocuments_status_idx` ON `verificationDocuments` (`status`);