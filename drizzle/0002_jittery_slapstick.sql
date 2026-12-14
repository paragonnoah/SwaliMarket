CREATE TABLE `passwordResetTokens` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`token` varchar(64) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`usedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `passwordResetTokens_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `reviews` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionId` int NOT NULL,
	`tutorId` int NOT NULL,
	`learnerId` int NOT NULL,
	`rating` int NOT NULL,
	`comment` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `reviews_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `payments` MODIFY COLUMN `currency` varchar(3) NOT NULL DEFAULT 'KES';--> statement-breakpoint
ALTER TABLE `payouts` MODIFY COLUMN `currency` varchar(3) NOT NULL DEFAULT 'KES';--> statement-breakpoint
ALTER TABLE `learnerProfiles` ADD `countryOfOrigin` varchar(100);--> statement-breakpoint
ALTER TABLE `learnerProfiles` ADD `city` varchar(100);--> statement-breakpoint
ALTER TABLE `learnerProfiles` ADD `targetLanguage` varchar(100);--> statement-breakpoint
ALTER TABLE `learnerProfiles` ADD `currentLevel` enum('complete_beginner','beginner','intermediate','advanced','native') DEFAULT 'complete_beginner';--> statement-breakpoint
ALTER TABLE `learnerProfiles` ADD `learningPurpose` varchar(200);--> statement-breakpoint
ALTER TABLE `tutorProfiles` ADD `registrationFeePaid` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `tutorProfiles` ADD `registrationFeeRef` varchar(50);--> statement-breakpoint
ALTER TABLE `tutorProfiles` ADD `mpesaPhone` varchar(20);--> statement-breakpoint
ALTER TABLE `tutorProfiles` ADD `countryOfOrigin` varchar(100);--> statement-breakpoint
ALTER TABLE `tutorProfiles` ADD `city` varchar(100);--> statement-breakpoint
ALTER TABLE `tutorProfiles` ADD `qualification` varchar(200);--> statement-breakpoint
ALTER TABLE `tutorProfiles` ADD `teachingCertificate` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `firstName` varchar(100);--> statement-breakpoint
ALTER TABLE `users` ADD `lastName` varchar(100);--> statement-breakpoint
ALTER TABLE `users` ADD `phoneNumber` varchar(30);--> statement-breakpoint
ALTER TABLE `users` ADD `dateOfBirth` varchar(20);--> statement-breakpoint
ALTER TABLE `users` ADD `gender` enum('male','female','other','prefer_not_to_say');--> statement-breakpoint
ALTER TABLE `users` ADD `nationalIdNumber` varchar(60);--> statement-breakpoint
ALTER TABLE `users` ADD `onboardingComplete` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `passwordHash` varchar(255);--> statement-breakpoint
CREATE INDEX `reviews_tutorId_idx` ON `reviews` (`tutorId`);--> statement-breakpoint
CREATE INDEX `reviews_learnerId_idx` ON `reviews` (`learnerId`);