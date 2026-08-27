-- AlterTable
ALTER TABLE `exam_policies` ADD COLUMN `maxMonitors` INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN `blockExternalStorage` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `deviceCheckRequired` BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE `device_readiness` (
    `id` VARCHAR(191) NOT NULL,
    `studentId` VARCHAR(191) NOT NULL,
    `examId` VARCHAR(191) NOT NULL,
    `monitorCount` INTEGER NOT NULL,
    `removableStorageDetected` BOOLEAN NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `device_readiness_studentId_examId_idx`(`studentId`, `examId`),
    INDEX `device_readiness_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `device_readiness` ADD CONSTRAINT `device_readiness_studentId_fkey` FOREIGN KEY (`studentId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `device_readiness` ADD CONSTRAINT `device_readiness_examId_fkey` FOREIGN KEY (`examId`) REFERENCES `exams`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
