-- AlterTable
ALTER TABLE `audit_logs` MODIFY `category` ENUM('AUTH', 'USER', 'SETTINGS', 'SYSTEM', 'COURSE', 'EXAM', 'POLICY', 'INTEGRATION') NOT NULL;

-- AlterTable
ALTER TABLE `users` ADD COLUMN `ltiSubject` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `courses` ADD COLUMN `canvasCourseId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `exams` ADD COLUMN `ltiResourceLinkId` VARCHAR(191) NULL,
    ADD COLUMN `canvasAssignmentId` VARCHAR(191) NULL;

-- CreateTable
CREATE TABLE `course_enrollments` (
    `id` VARCHAR(191) NOT NULL,
    `courseId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `course_enrollments_userId_idx`(`userId`),
    UNIQUE INDEX `course_enrollments_courseId_userId_key`(`courseId`, `userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lti_login_states` (
    `state` VARCHAR(191) NOT NULL,
    `nonce` VARCHAR(191) NOT NULL,
    `targetLinkUri` VARCHAR(191) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `lti_login_states_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`state`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lti_nonces` (
    `nonce` VARCHAR(191) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `lti_nonces_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`nonce`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `users_ltiSubject_key` ON `users`(`ltiSubject`);

-- CreateIndex
CREATE UNIQUE INDEX `courses_canvasCourseId_key` ON `courses`(`canvasCourseId`);

-- CreateIndex
CREATE UNIQUE INDEX `exams_ltiResourceLinkId_key` ON `exams`(`ltiResourceLinkId`);

-- AddForeignKey
ALTER TABLE `course_enrollments` ADD CONSTRAINT `course_enrollments_courseId_fkey` FOREIGN KEY (`courseId`) REFERENCES `courses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_enrollments` ADD CONSTRAINT `course_enrollments_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
