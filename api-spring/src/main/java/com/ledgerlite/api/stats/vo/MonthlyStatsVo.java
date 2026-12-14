package com.ledgerlite.api.stats.vo;

import com.ledgerlite.api.common.web.BigIntAsText;
import lombok.Data;

import java.util.List;

/** 月度统计：收支汇总 + 按收支类型分组的分类明细 */
@Data
public class MonthlyStatsVo {
    private String month;
    @BigIntAsText
    private Long incomeCents;
    @BigIntAsText
    private Long expenseCents;
    @BigIntAsText
    private Long balanceCents;
    private Long txCount;
    /** expense + income 两类切片合并返回，前端按 type 过滤 */
    private List<CategorySliceVo> categories;
}
