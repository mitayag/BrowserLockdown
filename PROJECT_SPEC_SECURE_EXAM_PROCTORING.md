# Secure Exam & Proctoring System
## DeepSeek Project Build Specification

**Project Type:** Web-based secure examination and remote proctoring platform  
**Primary Integration:** Canvas LMS via LTI 1.3  
**Lockdown Technology:** Safe Exam Browser (SEB)  
**Deployment Target:** Self-hosted / university infrastructure  
**Initial Deployment:** Docker Compose  
**Database:** MariaDB  
**Status:** Master Development Specification

---

# 1. PROJECT OBJECTIVE

Build a secure examination and remote proctoring platform that integrates with Canvas LMS.

The system must combine:

1. Secure exam delivery through Canvas LMS
2. Canvas LTI 1.3 authentication and launch
3. Safe Exam Browser configuration and enforcement
4. Student examination session management
5. Webcam and microphone proctoring
6. Recording storage
7. Proctoring event logging
8. Suspicious-event flagging
9. Instructor review dashboard
10. Administrative controls
11. Audit logging
12. Privacy and data-retention controls

The system must NOT attempt to completely reimplement Safe Exam Browser.

Safe Exam Browser should be treated as the lockdown engine.

The custom application should manage:

- Canvas integration
- exam security policies
- SEB configuration
- proctoring sessions
- recordings
- event flags
- instructor review
- reporting
- administration

---

# 2. CORE DESIGN PRINCIPLES

DeepSeek must follow these principles throughout development.

## 2.1 Canvas remains the academic source of truth

Do not unnecessarily duplicate:

- Canvas courses
- Canvas quizzes
- Canvas enrollments
- Canvas users

Store only the identifiers and metadata necessary for integration and reporting.

## 2.2 Safe Exam Browser is the lockdown component

Do not build operating-system lockdown from scratch.

The platform should:

- generate/manage SEB configurations
- validate exam session configuration where possible
- provide secure exam launch links/workflows
- associate an SEB configuration with a Canvas assessment

## 2.3 Proctoring flags are not proof of cheating

Automated detection must only generate events for human review.

Never automatically label a student as cheating.

Use statuses such as:

- Normal
- Review Recommended
- Requires Instructor Review

## 2.4 Privacy by design

The system must minimize sensitive data collection.

Recordings must have:

- configurable retention period
- access controls
- audit logs
- deletion mechanism
- clear ownership/authorization rules

## 2.5 Build incrementally

Do not begin with AI detection.

The first complete MVP must prove:

Canvas → LTI launch → exam security configuration → SEB launch → webcam/microphone recording → Canvas exam → submission → instructor recording review.

---

# 3. USER ROLES

Implement the following roles.

## 3.1 System Administrator

Capabilities:

- configure Canvas integration
- configure LTI 1.3 credentials
- manage institution settings
- manage storage
- manage retention policies
- manage administrators/reviewers
- view audit logs
- configure proctoring policies
- configure system-wide defaults
- manage application health/settings

## 3.2 Instructor

Capabilities:

- access the tool from Canvas
- view authorized Canvas courses
- view eligible Canvas quizzes
- enable secure exam mode
- configure SEB settings
- configure proctoring requirements
- publish exam security configuration
- view student exam sessions
- view event timelines
- review recordings
- classify flagged events
- make review decisions
- export permitted reports

## 3.3 Student

Capabilities:

- launch secure examination from Canvas
- perform equipment checks
- consent/acknowledge applicable exam requirements
- launch Safe Exam Browser
- complete startup checks
- start exam session
- record webcam/microphone when required
- complete Canvas quiz
- submit examination
- end proctoring session

Students must NOT be allowed to view:

- other students
- instructor dashboards
- other recordings
- review decisions
- system administration

## 3.4 Proctor / Reviewer

Capabilities:

- view assigned sessions
- review event flags
- play authorized recordings
- add review notes
- classify events
- submit review recommendation

A Proctor/Reviewer must not automatically receive instructor-level Canvas permissions.

---

# 4. HIGH-LEVEL ARCHITECTURE

Use the following logical architecture:

```text
                        Canvas LMS
                            |
                         LTI 1.3
                            |
                            v
             Secure Exam & Proctoring Platform
                /          |           \
               /           |            \
              v            v             v
        Web Frontend    Backend API    Worker Service
             |              |               |
             |              |               |
             +--------------+---------------+
                            |
                +-----------+-----------+
                |           |           |
                v           v           v
             MariaDB      Redis       MinIO
                                      / S3
                            |
                            v
                  Recording/Event Storage

Student Workstation
       |
       +--> Safe Exam Browser
       |
       +--> Proctoring Client
               |
               +--> Webcam
               +--> Microphone
               +--> Session events
```

---

# 5. RECOMMENDED TECHNOLOGY STACK

Use this stack unless there is a compelling technical reason to change it.

## Frontend

- Next.js
- React
- TypeScript
- Tailwind CSS
- component library may use shadcn/ui
- responsive desktop-first admin/instructor UI

## Backend

Preferred:

- NestJS
- TypeScript

Alternative only if justified:

- FastAPI
- Python

Do not mix backend frameworks without a clear need.

## Database

- MariaDB

Use migrations.

Suggested ORM:

- Prisma if using TypeScript
- SQLAlchemy if using FastAPI

## Cache / Queue

- Redis

For TypeScript:

- BullMQ

For Python:

- Celery/RQ only if FastAPI is selected

## Object Storage

Development:

- MinIO

Production:

- S3-compatible storage

Recordings must NOT be stored directly in MariaDB.

## Reverse Proxy

- Nginx

## Deployment

Development:

- Docker Compose

Later production:

- Docker
- optional Kubernetes only after the application is stable

## AI / Computer Vision

Later phase only:

- Python
- OpenCV
- MediaPipe or equivalent

AI analysis must run as a separate worker/service.

---

# 6. CANVAS LMS INTEGRATION

Use LTI 1.3.

Implement:

- OpenID Connect login initiation
- LTI launch validation
- JWT validation
- state validation
- nonce validation
- issuer validation
- audience/client ID validation
- deployment ID validation
- secure session creation
- role mapping

Canvas should launch the application as an external tool.

Store relevant identifiers such as:

- platform issuer
- client ID
- deployment ID
- Canvas user ID
- Canvas course/context ID
- Canvas resource link ID
- Canvas quiz/assignment identifiers when available

Do not rely on email address as the primary identity key.

---

# 7. CANVAS COURSE AND QUIZ WORKFLOW

Instructor workflow:

```text
Instructor
   |
   v
Canvas Course
   |
   v
Launch Secure Exam Tool
   |
   v
LTI 1.3 Authentication
   |
   v
Select / identify Canvas quiz
   |
   v
Configure secure exam policy
   |
   v
Generate/publish SEB settings
   |
   v
Enable proctoring settings
   |
   v
Publish configuration
```

The application must maintain an internal Exam record associated with the Canvas assessment.

---

# 8. EXAM SECURITY CONFIGURATION

Each secured exam should support configuration fields such as:

- require Safe Exam Browser
- full screen
- clipboard restrictions
- printing restrictions
- download restrictions
- browser navigation restrictions
- permitted domains
- permitted URLs
- quit behavior
- exam start time
- exam end time
- optional grace period
- webcam required
- microphone required
- startup identity check
- room/environment check
- recording enabled
- event detection enabled
- retention policy
- instructor notes

Where SEB capabilities vary by operating system, document the limitation.

Do not claim a restriction exists unless SEB supports it on the selected platform.

---

# 9. SAFE EXAM BROWSER INTEGRATION

Do NOT fork or modify SEB in the initial implementation.

The platform should implement an SEB Configuration Service.

Responsibilities:

- create exam-specific SEB configuration
- associate configuration with exam
- version exam configuration
- store configuration metadata securely
- provide student launch instructions
- allow instructor to regenerate configuration
- log configuration changes
- validate allowed exam URLs
- support authorized external resource domains

If configuration files contain secrets, encryption must be used.

Never expose server-side secrets to the browser.

---

# 10. STUDENT EXAM SESSION WORKFLOW

Required workflow:

```text
Student logs into Canvas
        |
        v
Opens secured assessment
        |
        v
LTI launch / session validation
        |
        v
Pre-exam equipment check
        |
        +--> Webcam
        +--> Microphone
        +--> Browser/client compatibility
        |
        v
Display exam requirements
        |
        v
Launch Safe Exam Browser
        |
        v
Startup checks
        |
        v
Create proctoring session
        |
        v
Begin recording
        |
        v
Canvas quiz opens
        |
        v
Student completes assessment
        |
        v
Canvas submission
        |
        v
Finalize recording
        |
        v
Close exam session
        |
        v
Queue analysis / instructor review
```

---

# 11. PROCTORING CLIENT

The initial proctoring implementation must support:

- webcam capture
- microphone capture
- session heartbeat
- connection status
- recording start timestamp
- recording end timestamp
- client/device metadata
- recoverable upload where practical
- session termination
- event telemetry

Use Web APIs where possible:

- getUserMedia
- MediaRecorder
- WebRTC where appropriate

Do not depend on unsupported browser APIs.

Since SEB behavior differs by operating system, test the proctoring client in actual SEB-supported environments.

---

# 12. RECORDING STRATEGY

Initial recommendation:

Record manageable chunks instead of one giant browser blob.

Suggested process:

1. capture audio/video
2. segment recording
3. upload chunks securely
4. record upload manifest
5. finalize session
6. assemble/transcode asynchronously if needed
7. store final asset in MinIO/S3
8. associate recording with exam session

Requirements:

- resumable/retry-safe upload strategy
- checksums where practical
- session ownership validation
- authenticated upload endpoints
- signed URLs for playback
- no public recording URLs
- configurable deletion
- audit record for playback access

---

# 13. PROCTORING EVENTS

Create a generic event model.

Possible event types:

- SESSION_STARTED
- SESSION_ENDED
- RECORDING_STARTED
- RECORDING_STOPPED
- CAMERA_UNAVAILABLE
- CAMERA_DISCONNECTED
- MICROPHONE_UNAVAILABLE
- MICROPHONE_DISCONNECTED
- NETWORK_INTERRUPTION
- NETWORK_RESTORED
- FACE_NOT_DETECTED
- MULTIPLE_FACES_DETECTED
- AUDIO_ACTIVITY
- CLIENT_HEARTBEAT_MISSED
- EXAM_LAUNCH_FAILED
- SEB_CONFIGURATION_ERROR

Events must include:

- event ID
- session ID
- type
- event timestamp
- duration if applicable
- severity
- metadata JSON
- detection source
- confidence score if AI-generated
- review status

---

# 14. AUTOMATED EVENT DETECTION

DO NOT implement in MVP Phase 1.

Later detection may include:

- face absent
- multiple faces
- unusual audio activity
- prolonged camera obstruction
- repeated connection loss

Do NOT include emotion detection.

Do NOT infer:

- intent
- honesty
- guilt
- cheating
- personality

AI output must only be an indicator for human review.

Example:

```text
12:22:18
Event: Multiple faces detected
Confidence: 0.89
Status: Review recommended
```

Not:

```text
Student cheated.
```

---

# 15. INSTRUCTOR REVIEW DASHBOARD

Instructor should be able to:

- list students/session attempts
- filter sessions
- see session status
- see recording availability
- see number of flagged events
- open session detail
- play recording
- jump playback to flagged timestamps
- view event timeline
- classify each event
- add notes
- make final review decision

Suggested review decisions:

- No Issue
- Reviewed - Acceptable
- Student Explanation Required
- Refer for Academic Integrity Review
- Technical Failure
- Recording Incomplete

Never use a machine-generated final verdict.

---

# 16. ADMIN DASHBOARD

Admin features:

- Canvas integration settings
- LTI registration details
- system health
- storage usage
- recording retention policies
- institution defaults
- user/role administration
- audit logs
- event settings
- integration test status
- storage connectivity test
- queue/worker status
- software version
- privacy configuration

---

# 17. DATABASE DESIGN

Create normalized tables.

Minimum entities:

## institutions

- id
- name
- slug
- created_at
- updated_at

## users

- id
- institution_id
- canvas_user_id
- display_name
- role
- created_at
- updated_at

## lti_platforms

- id
- institution_id
- issuer
- client_id
- deployment_id
- auth_login_url
- auth_token_url
- jwks_url
- created_at
- updated_at

## canvas_courses

- id
- institution_id
- canvas_course_id
- name
- course_code
- metadata_json
- created_at
- updated_at

## exams

- id
- institution_id
- course_id
- canvas_assignment_id
- canvas_quiz_id
- title
- status
- starts_at
- ends_at
- created_by
- created_at
- updated_at

## exam_security_configs

- id
- exam_id
- version
- require_seb
- clipboard_restricted
- printing_restricted
- downloads_restricted
- allowed_domains_json
- webcam_required
- microphone_required
- recording_required
- identity_check_required
- room_check_required
- retention_policy_id
- config_json
- created_by
- created_at

## exam_sessions

- id
- exam_id
- student_user_id
- attempt_number
- status
- started_at
- submitted_at
- ended_at
- client_ip_hash_or_policy_approved_value
- device_metadata_json
- created_at
- updated_at

## session_recordings

- id
- session_id
- storage_provider
- object_key
- media_type
- duration_seconds
- size_bytes
- checksum
- processing_status
- created_at

## session_events

- id
- session_id
- event_type
- event_time
- duration_ms
- severity
- source
- confidence
- metadata_json
- review_status
- created_at

## review_decisions

- id
- session_id
- reviewer_user_id
- decision
- notes
- created_at
- updated_at

## retention_policies

- id
- institution_id
- name
- retention_days
- auto_delete
- created_at
- updated_at

## audit_logs

- id
- institution_id
- user_id
- action
- resource_type
- resource_id
- metadata_json
- created_at

---

# 18. SECURITY REQUIREMENTS

This is a security-sensitive application.

DeepSeek must implement:

## Authentication

- LTI 1.3 validation
- secure administrative login if separate from Canvas
- role-based access control

## Session security

- secure cookies
- HttpOnly
- SameSite
- Secure in production
- session expiration
- CSRF protection where applicable

## API security

- authentication on all protected endpoints
- authorization on every resource
- rate limiting
- schema validation
- reject unexpected fields
- safe error messages

## Storage security

- private buckets
- no public recordings
- signed playback URLs
- encryption in transit
- encryption at rest where supported

## Secrets

Use environment variables / secret manager.

Never commit:

- database passwords
- LTI private keys
- Canvas secrets
- object storage secrets
- signing keys

## Logging

Never log:

- raw passwords
- private keys
- full authentication tokens
- recording contents
- unnecessary personal information

---

# 19. PRIVACY REQUIREMENTS

Provide mechanisms for:

- configurable retention
- recording deletion
- access logging
- student session transparency
- privacy notice
- authorized access only
- minimum necessary metadata

The system must support institutional policy configuration.

Before production deployment, require institutional review covering:

- privacy
- consent/notice
- academic integrity
- data retention
- student appeals
- accessibility

---

# 20. ACCESSIBILITY REQUIREMENTS

UI should aim for WCAG-friendly implementation.

Include:

- keyboard navigation
- proper labels
- accessible forms
- focus visibility
- semantic HTML
- sufficient contrast
- clear validation messages

Do not rely on color alone for status.

---

# 21. UI / UX DESIGN

Design style:

- modern
- professional
- university / enterprise feel
- clean
- light interface by default
- responsive
- minimal clutter

Primary sections:

Admin:
- Dashboard
- Integrations
- Policies
- Storage
- Audit Logs
- System Settings

Instructor:
- Courses
- Exams
- Exam Configuration
- Sessions
- Review Queue
- Reports

Student:
- Exam Check
- Equipment Test
- Exam Requirements
- Launch Secure Exam
- Session Status

Use reusable components.

---

# 22. API DESIGN

Use REST initially.

Example endpoints:

## LTI

POST /api/lti/login
POST /api/lti/launch
GET  /api/lti/jwks

## Courses

GET /api/courses
GET /api/courses/:id

## Exams

GET    /api/exams
POST   /api/exams
GET    /api/exams/:id
PATCH  /api/exams/:id

## Exam Security

GET  /api/exams/:id/security
PUT  /api/exams/:id/security

## SEB

POST /api/exams/:id/seb/config
GET  /api/exams/:id/seb/config
POST /api/exams/:id/seb/regenerate

## Sessions

POST /api/exams/:id/sessions
GET  /api/sessions/:id
POST /api/sessions/:id/start
POST /api/sessions/:id/heartbeat
POST /api/sessions/:id/finish

## Recording

POST /api/sessions/:id/recording/init
POST /api/sessions/:id/recording/chunk
POST /api/sessions/:id/recording/finalize
GET  /api/sessions/:id/recording/playback

## Events

POST /api/sessions/:id/events
GET  /api/sessions/:id/events

## Review

GET  /api/reviews/queue
GET  /api/sessions/:id/review
POST /api/sessions/:id/review

## Admin

GET /api/admin/audit-logs
GET /api/admin/storage
GET /api/admin/system-health

---

# 23. DOCKER DEVELOPMENT ENVIRONMENT

Create a Docker Compose setup containing:

- frontend
- backend
- mariadb
- redis
- minio
- worker
- nginx optional for local integration

Suggested repository structure:

```text
secure-exam-platform/
|
|-- apps/
|   |-- web/
|   |-- api/
|   `-- worker/
|
|-- packages/
|   |-- shared/
|   |-- types/
|   `-- config/
|
|-- infrastructure/
|   |-- nginx/
|   |-- docker/
|   `-- scripts/
|
|-- docs/
|   |-- architecture/
|   |-- lti/
|   |-- seb/
|   `-- security/
|
|-- docker-compose.yml
|-- .env.example
|-- README.md
|-- SECURITY.md
`-- CONTRIBUTING.md
```

---

# 24. ENVIRONMENT VARIABLES

Create a documented `.env.example`.

Example categories:

```text
APP_URL=
API_URL=

DATABASE_HOST=
DATABASE_PORT=
DATABASE_NAME=
DATABASE_USER=
DATABASE_PASSWORD=

REDIS_URL=

MINIO_ENDPOINT=
MINIO_ACCESS_KEY=
MINIO_SECRET_KEY=
MINIO_BUCKET=

LTI_ISSUER=
LTI_CLIENT_ID=
LTI_DEPLOYMENT_ID=
LTI_AUTH_LOGIN_URL=
LTI_AUTH_TOKEN_URL=
LTI_JWKS_URL=

APP_PRIVATE_KEY=
APP_PUBLIC_KEY=

RECORDING_RETENTION_DAYS=
```

Never include real credentials in source control.

---

# 25. DEVELOPMENT PHASES

DeepSeek must implement one phase at a time.

Do not jump ahead unless the current phase passes its acceptance criteria.

## Phase 0 - Repository and Development Environment

Deliver:

- monorepo/project structure
- Docker Compose
- MariaDB
- Redis
- MinIO
- backend skeleton
- frontend skeleton
- worker skeleton
- environment configuration
- health endpoints
- README

Acceptance:

- `docker compose up` starts required services
- frontend opens
- backend health endpoint works
- backend connects to database
- Redis connectivity works
- MinIO connectivity works

---

## Phase 1 - Core Authentication and User Model

Deliver:

- base user model
- roles
- RBAC
- admin bootstrap mechanism
- session/auth foundation
- audit logging foundation

Acceptance:

- admin can authenticate
- permissions are enforced
- unauthorized resource access fails

---

## Phase 2 - LTI 1.3 Integration

Deliver:

- LTI login initiation
- launch endpoint
- JWT validation
- nonce/state validation
- user/course context creation
- role mapping
- instructor launch screen

Acceptance:

- valid Canvas LTI launch succeeds
- invalid token fails
- replayed nonce fails
- instructor context is stored correctly

---

## Phase 3 - Course and Exam Management

Deliver:

- Canvas course metadata storage
- internal exam record
- exam list
- exam detail
- instructor configuration UI

Acceptance:

- instructor sees authorized exams
- instructor cannot see another unauthorized course

---

## Phase 4 - Safe Exam Browser Configuration

Deliver:

- exam security settings
- SEB configuration service
- exam-specific configuration
- configuration versioning
- secure launch workflow
- allowed-domain configuration

Acceptance:

- instructor can enable SEB
- configuration can be generated
- configuration belongs to correct exam
- all configuration changes are audited

---

## Phase 5 - Student Pre-Exam Check

Deliver:

- webcam test
- microphone test
- compatibility check
- exam requirement page
- consent/acknowledgement step as institution config requires
- session creation

Acceptance:

- student cannot start when mandatory device requirement fails
- successful checks create an exam session

---

## Phase 6 - Recording MVP

Deliver:

- webcam/mic recording
- segmented upload
- recording manifest
- MinIO storage
- finalize recording
- instructor playback

Acceptance:

- complete recording can be played
- unauthorized user cannot access it
- session and recording are correctly associated

THIS IS THE FIRST MAJOR MVP.

---

## Phase 7 - Session Events

Deliver:

- heartbeat
- connection interruption events
- camera/microphone interruption events
- event timeline
- instructor timeline view

Acceptance:

- events appear at correct session timestamps
- instructor can jump from event to recording location where supported

---

## Phase 8 - Review Workflow

Deliver:

- review queue
- session detail
- reviewer notes
- event classification
- final review decision

Acceptance:

- reviewer can submit decision
- changes are audited
- students cannot view review internals unless policy explicitly supports it

---

## Phase 9 - Automated Detection

Only now add:

- face presence
- multiple face detection
- configurable audio activity detection

Acceptance:

- detection creates events
- confidence stored
- no automatic cheating verdict
- detection can be disabled per institution/exam

---

## Phase 10 - Reports and Administration

Deliver:

- exam session summary
- technical failures
- review status
- retention reports
- storage dashboard
- audit log viewer

---

## Phase 11 - Security and Privacy Hardening

Perform:

- threat modeling
- dependency scan
- authorization testing
- upload security testing
- signed URL testing
- LTI replay tests
- recording access tests
- retention deletion tests
- backup/restore test

---

## Phase 12 - Pilot Deployment

Pilot with:

- test Canvas course
- test instructor
- test students
- non-high-stakes assessment first

Collect:

- launch success rate
- recording success rate
- SEB configuration issues
- device compatibility
- instructor review usability
- student support incidents

Do not deploy first to a high-stakes institutional exam.

---

# 26. TESTING REQUIREMENTS

Use:

- unit tests
- integration tests
- end-to-end tests

Critical test areas:

- LTI validation
- RBAC
- course isolation
- exam isolation
- recording access
- recording upload failure/retry
- storage signed URLs
- retention deletion
- session ownership
- event creation
- reviewer authorization

Every critical API endpoint must have:

- success test
- unauthenticated test
- unauthorized test
- invalid input test

---

# 27. CODING RULES FOR DEEPSEEK

DeepSeek must follow these rules.

1. Do not generate the entire system in one response/change.
2. Work phase-by-phase.
3. Before each phase, state:
   - objective
   - files to create/change
   - database changes
   - endpoints
   - tests
4. Keep code modular.
5. Do not place business logic inside UI components.
6. Use services/repositories appropriately.
7. Validate all API input.
8. Use TypeScript strict mode.
9. Do not use `any` unless unavoidable and documented.
10. Use database migrations.
11. Never hard-code secrets.
12. Provide `.env.example`.
13. Add meaningful error handling.
14. Add structured logging.
15. Add tests with each feature.
16. Do not remove existing working functionality unless required.
17. Do not silently change architecture.
18. If a design change is needed, document:
    - reason
    - impact
    - migration requirement
19. Security-sensitive actions must be audited.
20. Avoid premature AI functionality.

---

# 28. DEFINITION OF DONE

A feature is not complete until:

- code builds
- migrations apply
- tests pass
- error cases are handled
- RBAC is enforced
- documentation is updated
- environment variables are documented
- audit requirements are satisfied
- manual verification steps are provided

---

# 29. DEEPSEEK RESPONSE FORMAT

For every implementation request, DeepSeek should respond using this format:

```text
PHASE:
TASK:

1. Goal
2. Current assumptions
3. Files to create/change
4. Database changes
5. Backend implementation
6. Frontend implementation
7. Security considerations
8. Tests
9. Commands to run
10. Manual verification checklist
11. Known limitations
12. Next recommended task
```

Do not skip testing instructions.

---

# 30. FIRST INSTRUCTION TO DEEPSEEK

When beginning the project, use this instruction:

> Read `PROJECT_SPEC.md` completely before writing code.
>
> Treat it as the authoritative source of project requirements.
>
> We will implement the project one phase at a time.
>
> Begin with **Phase 0 - Repository and Development Environment** only.
>
> Do not implement Canvas LTI, Safe Exam Browser, recording, or AI functionality yet.
>
> First inspect the existing repository, if any.
>
> Then provide:
>
> 1. proposed repository structure
> 2. Docker Compose architecture
> 3. exact services and ports
> 4. environment variables
> 5. files you will create
> 6. verification plan
>
> After planning, implement Phase 0.
>
> Use:
>
> - Next.js + TypeScript for frontend
> - NestJS + TypeScript for backend
> - MariaDB
> - Redis
> - MinIO
> - BullMQ worker
> - Docker Compose
>
> Use secure defaults.
>
> Create automated health checks.
>
> Create a detailed README containing setup commands.
>
> Phase 0 is complete only when the entire development environment can start successfully with Docker Compose and each core service passes its health check.

---

# 31. IMPORTANT NON-GOALS FOR INITIAL RELEASE

Do NOT initially build:

- proprietary replacement for Safe Exam Browser
- emotion recognition
- automatic cheating verdicts
- biometric identity database
- facial recognition matching against institutional databases
- Kubernetes deployment
- native mobile apps
- custom operating-system lockdown drivers
- complex machine-learning scoring

These may dramatically increase project risk, privacy concerns, and scope.

---

# 32. MVP SUCCESS CRITERIA

The MVP is successful when:

1. Instructor launches the tool from Canvas.
2. LTI 1.3 launch is securely validated.
3. Instructor configures a Canvas assessment as a secure exam.
4. Application generates/manages the associated SEB configuration.
5. Student performs required equipment checks.
6. Student starts a proctored session.
7. Webcam and microphone recording begins.
8. Student completes the Canvas assessment using the secure exam workflow.
9. Recording uploads successfully.
10. Instructor opens the session.
11. Instructor can play the recording.
12. Session and security actions are recorded in audit logs.

Only after these work reliably should automated event detection be added.

---

# 33. PROJECT GOVERNANCE

Maintain these documents:

- README.md
- PROJECT_SPEC.md
- ARCHITECTURE.md
- SECURITY.md
- PRIVACY.md
- LTI_SETUP.md
- SEB_SETUP.md
- DEPLOYMENT.md
- CHANGELOG.md

Every major architecture change must update the appropriate document.

---

# 34. FINAL DIRECTIVE TO DEEPSEEK

Build this as a maintainable institutional system, not as a demonstration script.

Prioritize in this order:

1. Security
2. Correctness
3. Privacy
4. Reliability
5. Maintainability
6. Usability
7. Performance
8. Advanced automation/AI

When uncertain, choose the simpler and safer design.

Do not invent Canvas, LTI, or SEB behavior.

Verify implementation decisions against official specifications/documentation during development.

Do not proceed to the next phase until the current phase's acceptance criteria have been met.
