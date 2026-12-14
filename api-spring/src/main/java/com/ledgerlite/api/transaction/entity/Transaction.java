package com.ledgerlite.api.transaction.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.ledgerlite.api.common.web.BigIntAsText;
import lombok.Data;

import java.time.Instant;

@Data
@TableName("ledgerlite.ll_transaction_t")
public class Transaction {
    @TableId(type = IdType.INPUT)
    @BigIntAsText
    private Long id;

    @TableField("user_id")
    @BigIntAsText
    private Long userId;

    @TableField("account_id")
    @BigIntAsText
    private Long accountId;

    @TableField("category_id")
    @BigIntAsText
    private Long categoryId;

    @TableField("type")
    private String type;

    @TableField("amount_cents")
    @BigIntAsText
    private Long amountCents;

    @TableField("note")
    private String note;

    @TableField("occurred_at")
    private Instant occurredAt;

    @TableField("created_at")
    private Instant createdAt;

    @TableField("deleted_at")
    private Instant deletedAt;

    /** 列表/详情内联的账户摘要 */
    @TableField(exist = false)
    private Ref account;

    /** 列表/详情内联的分类摘要 */
    @TableField(exist = false)
    private Ref category;

    @Data
    public static class Ref {
        @BigIntAsText
        private Long id;
        private String name;
        private String type;
        private String icon;
    }
}
