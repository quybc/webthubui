# Tasks: Quản lý Bot Zalo & Báo cáo Chiến lược AI

## Phase 1: Setup & Data Models
- [x] T001 Create Spec Kit artifacts (`spec.md`, `plan.md`, `tasks.md`)
- [x] T002 Register `ZALO_BOT_TOKEN` & `ZALO_BOT_WEBHOOK_SECRET` in `backend/src/utils/security-config.js`
- [x] T003 Create Sequelize models `SystemErrorLog`, `AiApprovalProposal`, `DailyReportLog` and register in `backend/src/models/index.js`

## Phase 2: Foundational Error Logging & Token Lock
- [x] T004 Record 500 errors in `backend/src/middlewares/error.middleware.js` and chatbot AI failures in `backend/src/services/chat.service.js`
- [x] T005 Add in-flight refresh lock + error logging to `refreshAccessTokenIfNeeded` in `backend/src/services/zalo.service.js`

## Phase 3: Zalo Bot & AI Monitor Services + Routes
- [x] T006 Implement `backend/src/services/zaloBot.service.js` (Zalo Bot API, message chunking, allowlist guard, command parser `BAOCAO`/`CHODUYET`/`DUYET`/`TUCHOI`/`HELP`)
- [x] T007 Implement `backend/src/services/aiMonitor.service.js` (daily snapshot, AI + fallback proposal generation, whitelisted executor, scheduler)
- [x] T008 Implement `backend/src/routes/zaloBot.routes.js` and wire into `backend/src/app.js` and `backend/src/server.js`

## Phase 4: Admin UI ("Kết nối & Tích hợp")
- [x] T009 Add Zalo Bot API client methods in `frontend/src/features/admin/api/admin.api.ts`
- [x] T010 Create `frontend/src/features/admin/components/zalo-bot-manager-panel.tsx`
- [x] T011 Wire `"Quản lý Bot Zalo & AI"` into `admin-sidebar.tsx` and `admin-dashboard.tsx`

## Phase 5: Verification
- [x] T012 Add unit tests (`backend/tests/zalo-bot.unit.test.js`, `backend/tests/ai-monitor.unit.test.js`) and run backend tests + frontend lint/typecheck
