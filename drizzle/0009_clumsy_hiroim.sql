CREATE TABLE `companyDocumentShares` (
	`id` int AUTO_INCREMENT NOT NULL,
	`documentId` int NOT NULL,
	`tokenHash` varchar(64) NOT NULL,
	`createdBy` int NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`revokedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `companyDocumentShares_id` PRIMARY KEY(`id`),
	CONSTRAINT `companyDocumentShares_tokenHash_unique` UNIQUE(`tokenHash`)
);
--> statement-breakpoint
CREATE TABLE `companyDocuments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` varchar(180) NOT NULL,
	`originalName` varchar(255) NOT NULL,
	`storageName` varchar(160) NOT NULL,
	`mimeType` varchar(120) NOT NULL,
	`sizeBytes` int NOT NULL,
	`uploadedBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `companyDocuments_id` PRIMARY KEY(`id`),
	CONSTRAINT `companyDocuments_storageName_unique` UNIQUE(`storageName`)
);
--> statement-breakpoint
CREATE INDEX `companyDocumentShares_documentId_idx` ON `companyDocumentShares` (`documentId`);
--> statement-breakpoint
CREATE INDEX `companyDocumentShares_expiresAt_idx` ON `companyDocumentShares` (`expiresAt`);
--> statement-breakpoint
CREATE INDEX `companyDocuments_uploadedBy_idx` ON `companyDocuments` (`uploadedBy`);
--> statement-breakpoint
CREATE INDEX `companyDocuments_createdAt_idx` ON `companyDocuments` (`createdAt`);
