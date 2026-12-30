# Implementation Plan: Quản lý Bot Zalo & Báo cáo Chiến lược AI

**Spec**: `specs/001-zalo-bot-manager/spec.md`  
**Stack**: Node.js + Express + Sequelize (PostgreSQL) | Next.js 16 + React 19 + TanStack Query + Tailwind CSS  

## Architecture Decisions
1. **Separate Bot Channel from Customer ZNS**: Keep `backend/src/services/zalo.service.js` for customer ZNS (OTP, order alerts) and add `backend/src/services/zaloBot.service.js` for internal Admin 2-way Zalo Bot API (`https://bot-api.zaloplatforms.com/bot<token>/<method>`).
2. **Secret & Config Reuse**: Register `ZALO_BOT_TOKEN` and `ZALO_BOT_WEBHOOK_SECRET` in `backend/src/utils/security-config.js` so `securityService` handles masking and storage consistently with `PAYMENT_WEBHOOK_API_KEY`.
3. **Database Tables (Sequelize auto-sync)**:
   - `system_error_logs`: API 500, chatbot AI errors, Zalo token refresh errors.
   - `ai_approval_proposals`: Pending/approved/rejected/executed/failed/expired AI marketing & system proposals.
   - `daily_report_logs`: History of generated daily reports & delivery status.
4. **Human-in-the-Loop Execution**: `aiMonitor.service.js` collects anonymized metrics, generates concise report + whitelisted proposals (with deterministic fallback if AI key fails), sends via `zaloBot.service.js`, and only executes whitelisted handlers on explicit approval (`DUYET <id>` from allowlisted `chat_id`/`from.id` or Admin UI button).
5. **Admin UI Integration**: Add `"Quản lý Bot Zalo & AI"` under `"Kết nối & Tích hợp"` in `admin-sidebar.tsx` and `admin-dashboard.tsx`, backed by `zalo-bot-manager-panel.tsx`.

## Affected Files
- Backend:
  - `backend/src/utils/security-config.js`
  - `backend/src/models/systemErrorLog.model.js`, `aiApprovalProposal.model.js`, `dailyReportLog.model.js`, `index.js`
  - `backend/src/middlewares/error.middleware.js`
  - `backend/src/services/chat.service.js`, `zalo.service.js`
  - `backend/src/services/zaloBot.service.js`, `aiMonitor.service.js`
  - `backend/src/routes/zaloBot.routes.js`, `backend/src/app.js`, `backend/src/server.js`
- Frontend:
  - `frontend/src/features/admin/api/admin.api.ts`
  - `frontend/src/features/admin/components/zalo-bot-manager-panel.tsx`
  - `frontend/src/features/admin/components/admin-sidebar.tsx`
  - `frontend/src/features/admin/components/admin-dashboard.tsx`
- Tests:
  - `backend/tests/zalo-bot.unit.test.js`
  - `backend/tests/ai-monitor.unit.test.js`
