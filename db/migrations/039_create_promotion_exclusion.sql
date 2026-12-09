-- Migration 039: 프로모션 할인 예외 기간
-- start_date / end_date 는 투숙일(체크인일) 기준, 양 끝 포함.
-- 시작일과 종료일이 같으면 해당 하루 1박만 제외한다.

CREATE TABLE IF NOT EXISTS "promotion-exclusion" (
  id BIGSERIAL PRIMARY KEY,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT promotion_exclusion_range CHECK (end_date >= start_date)
);
