ALTER TABLE `learnerVerifications` ADD `emailVerificationToken` varchar(64);--> statement-breakpoint
ALTER TABLE `learnerVerifications` ADD `emailVerificationExpires` timestamp;--> statement-breakpoint
ALTER TABLE `sessions` ADD `meetingLink` varchar(500);--> statement-breakpoint
ALTER TABLE `tutorProfiles` ADD `mpesaCheckoutRequestId` varchar(100);