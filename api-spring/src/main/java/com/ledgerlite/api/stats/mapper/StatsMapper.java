package com.ledgerlite.api.stats.mapper;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;
import java.util.Map;

@Mapper
public interface StatsMapper {

    /**
     * 月度收支汇总。occurred_at 是 UTC 存储的 TIMESTAMPTZ，
     * 先 AT TIME ZONE 'Asia/Shanghai' 转成北京时间再按自然月切割，
     * 避免 UTC 与北京时间的跨月边界误差。
     */
    @Select("""
        SELECT COALESCE(SUM(CASE WHEN t.type = 'income'  THEN t.amount_cents ELSE 0 END), 0)::bigint AS income_cents,
               COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount_cents ELSE 0 END), 0)::bigint AS expense_cents,
               COUNT(*)::bigint AS tx_count
        FROM ledgerlite.ll_transaction_t t
        WHERE t.user_id = #{userId}
          AND t.deleted_at IS NULL
          AND (t.occurred_at AT TIME ZONE 'Asia/Shanghai') >= to_date(#{month}, 'YYYY-MM')
          AND (t.occurred_at AT TIME ZONE 'Asia/Shanghai') <  (to_date(#{month}, 'YYYY-MM') + INTERVAL '1 month')
        """)
    Map<String, Object> selectMonthlyTotals(@Param("userId") Long userId, @Param("month") String month);

    /** 月度分类明细：按分类+收支类型聚合，金额倒序。 */
    @Select("""
        SELECT c.id AS category_id, c.name AS name, c.icon AS icon, c.type AS type,
               COALESCE(SUM(t.amount_cents), 0)::bigint AS amount_cents
        FROM ledgerlite.ll_transaction_t t
        JOIN ledgerlite.ll_category_t c ON c.id = t.category_id
        WHERE t.user_id = #{userId}
          AND t.deleted_at IS NULL
          AND (t.occurred_at AT TIME ZONE 'Asia/Shanghai') >= to_date(#{month}, 'YYYY-MM')
          AND (t.occurred_at AT TIME ZONE 'Asia/Shanghai') <  (to_date(#{month}, 'YYYY-MM') + INTERVAL '1 month')
        GROUP BY c.id, c.name, c.icon, c.type
        ORDER BY amount_cents DESC
        """)
    List<Map<String, Object>> selectCategoryBreakdown(@Param("userId") Long userId, @Param("month") String month);
}
