package com.ledgerlite.api.stats.vo;

import com.ledgerlite.api.common.web.BigIntAsText;
import lombok.AllArgsConstructor;
import lombok.Data;

/** 单个分类在某月的收支聚合 */
@Data
@AllArgsConstructor
public class CategorySliceVo {
    @BigIntAsText
    private Long categoryId;
    private String name;
    private String icon;
    private String type;
    @BigIntAsText
    private Long amountCents;
    /** 占同类型总额百分比，0-100，保留一位在前端格式化 */
    private Double percent;
}
