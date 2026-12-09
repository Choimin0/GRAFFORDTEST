export function getTodayYmdKst(at = new Date()) {
  var parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(at);
  var map = {};
  parts.forEach(function (p) {
    if (p.type !== "literal") {
      map[p.type] = p.value;
    }
  });
  return (
    String(map.year || "") +
    "-" +
    String(map.month || "01") +
    "-" +
    String(map.day || "01")
  );
}

export function normalizePromotionDate(value) {
  var s = String(value || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "";
}

var PROMOTION_TITLE_MAX = 80;

/** 예약 페이지 뱃지에 표시할 프로모션 제목. 빈 문자열은 미설정. */
export function normalizePromotionTitle(value) {
  var s = String(value == null ? "" : value)
    .replace(/[\u0000-\u001F\u007F]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (s.length > PROMOTION_TITLE_MAX) {
    return {
      ok: false,
      error: "프로모션 제목은 80자 이내로 입력해 주세요.",
    };
  }
  return { ok: true, title: s };
}

/** PostgreSQL DATE / ISO 문자열 / Date 객체 → YYYY-MM-DD */
export function formatPromotionDateFromDb(value) {
  if (value == null || value === "") {
    return "";
  }
  if (value instanceof Date && !isNaN(value.getTime())) {
    var y = value.getUTCFullYear();
    var m = String(value.getUTCMonth() + 1).padStart(2, "0");
    var d = String(value.getUTCDate()).padStart(2, "0");
    return y + "-" + m + "-" + d;
  }
  var s = String(value).trim();
  var iso = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (iso) {
    return iso[1];
  }
  var parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    var py = parsed.getUTCFullYear();
    var pm = String(parsed.getUTCMonth() + 1).padStart(2, "0");
    var pd = String(parsed.getUTCDate()).padStart(2, "0");
    return py + "-" + pm + "-" + pd;
  }
  return "";
}

/** 기간 미설정 시 true (토글만으로 적용). 설정 시 inclusive. */
export function isPromotionInPeriod(todayYmd, startDate, endDate) {
  var start = normalizePromotionDate(startDate);
  var end = normalizePromotionDate(endDate);
  if (!start && !end) {
    return true;
  }
  if (!start || !end) {
    return false;
  }
  var today = normalizePromotionDate(todayYmd) || getTodayYmdKst();
  return today >= start && today <= end;
}

function dayBeforeYmd(ymd) {
  var parts = normalizePromotionDate(ymd).split("-");
  if (parts.length !== 3) {
    return "";
  }
  var d = new Date(
    Number(parts[0]),
    Number(parts[1]) - 1,
    Number(parts[2]),
    12,
    0,
    0,
    0,
  );
  if (isNaN(d.getTime())) {
    return "";
  }
  d.setDate(d.getDate() - 1);
  return (
    String(d.getFullYear()) +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
}

/** 투숙 박(check-in ~ check-out 전날)이 프로모션 기간과 겹치면 true. 기간 미설정 시 true. */
export function isStayInPromotionPeriod(checkInYmd, checkOutYmd, startDate, endDate) {
  var start = normalizePromotionDate(startDate);
  var end = normalizePromotionDate(endDate);
  if (!start && !end) {
    return true;
  }
  if (!start || !end) {
    return false;
  }
  var ci = normalizePromotionDate(checkInYmd);
  var co = normalizePromotionDate(checkOutYmd);
  if (!ci || !co || co <= ci) {
    return false;
  }
  var lastNight = dayBeforeYmd(co);
  if (!lastNight) {
    return false;
  }
  return ci <= end && lastNight >= start;
}

const EXCLUSION_TABLE = '"promotion-exclusion"';

export async function ensurePromotionExclusionTable(pool) {
  await pool.query(
    `CREATE TABLE IF NOT EXISTS ${EXCLUSION_TABLE} (
      id BIGSERIAL PRIMARY KEY,
      start_date DATE NOT NULL,
      end_date DATE NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT promotion_exclusion_range CHECK (end_date >= start_date)
    )`,
  );
}

export async function listPromotionExclusions(pool) {
  var sel = await pool.query(
    `SELECT id, start_date, end_date
     FROM ${EXCLUSION_TABLE}
     ORDER BY start_date ASC, end_date ASC, id ASC`,
  );
  return (sel.rows || []).map(function (row) {
    return {
      id: Number(row.id),
      startDate: formatPromotionDateFromDb(row.start_date),
      endDate: formatPromotionDateFromDb(row.end_date),
    };
  });
}
