ALTER TABLE `notifications` MODIFY COLUMN `type` enum('booking_confirmation','session_reminder','verification_approved','verification_rejected','session_completed','payout_processed','payment','review_request') NOT NULL;--> statement-breakpoint
ALTER TABLE `payouts` MODIFY COLUMN `sessionId` int;--> statement-breakpoint
ALTER TABLE `payouts` MODIFY COLUMN `paymentId` int;--> statement-breakpoint
ALTER TABLE `payments` ADD `paypalOrderId` varchar(255);--> statement-breakpoint
ALTER TABLE `payments` ADD `paypalCaptureId` varchar(255);--> statement-breakpoint
ALTER TABLE `payouts` ADD `mpesaPhone` varchar(20);--> statement-breakpoint
ALTER TABLE `payouts` ADD `mpesaRef` varchar(100);