-- Migration 038: 프로모션 제목 (예약 페이지 뱃지 문구)
-- promotion_title: room_name = 'promotion' 행에서만 사용

ALTER TABLE "room-rate"
  ADD COLUMN IF NOT EXISTS promotion_title VARCHAR(80);
