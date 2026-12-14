package com.ledgerlite.api.common.time;

import com.ledgerlite.api.common.exception.ApiException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;

/**
 * 日期上限约束：所有日期口径统一按北京时间（Asia/Shanghai）判断「今天」，
 * 与前端 dayKey() 的自然日一致。occurred_at 在库里存 UTC TIMESTAMPTZ，
 * 区间换算也以北京时间零点为界。
 */
public final class DateLimit {

    private static final ZoneId CN = ZoneId.of("Asia/Shanghai");

    private DateLimit() {}

    /** 北京时间今天 */
    public static LocalDate today() {
        return LocalDate.now(CN);
    }

    /** 校验 YYYY-MM-DD 不得晚于今天 */
    public static void assertNotFutureDay(String yyyyMmDd, String label) {
        LocalDate d = parseDay(yyyyMmDd, label);
        if (d.isAfter(today())) {
            throw ApiException.badRequest(label + "不能晚于今天");
        }
    }

    /** 校验 ISO 时间戳落在北京时间今天或之前 */
    public static void assertNotFutureInstant(String iso, String label) {
        LocalDate d;
        try {
            d = Instant.parse(iso).atZone(CN).toLocalDate();
        } catch (DateTimeParseException e) {
            throw ApiException.badRequest(label + "格式错误");
        }
        if (d.isAfter(today())) {
            throw ApiException.badRequest(label + "不能晚于今天");
        }
    }

    /** 北京时间某自然日零点对应的 UTC 时刻 */
    public static Instant dayStart(String yyyyMmDd) {
        return parseDay(yyyyMmDd, "日期").atStartOfDay(CN).toInstant();
    }

    /** 北京时间某自然日次日零点对应的 UTC 时刻（用于左闭右开区间） */
    public static Instant nextDayStart(String yyyyMmDd) {
        return parseDay(yyyyMmDd, "日期").plusDays(1).atStartOfDay(CN).toInstant();
    }

    private static LocalDate parseDay(String yyyyMmDd, String label) {
        try {
            return LocalDate.parse(yyyyMmDd);
        } catch (DateTimeParseException e) {
            throw ApiException.badRequest(label + "格式应为 YYYY-MM-DD");
        }
    }
}
