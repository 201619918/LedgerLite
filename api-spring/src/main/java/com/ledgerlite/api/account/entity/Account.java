package com.ledgerlite.api.account.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.ledgerlite.api.common.web.BigIntAsText;
import lombok.Data;

@Data
@TableName("ledgerlite.ll_account_t")
public class Account {
    @TableId(type = IdType.INPUT)
    @BigIntAsText
    private Long id;

    @TableField("user_id")
    @BigIntAsText
    private Long userId;

    @TableField("name")
    private String name;

    @TableField("type")
    private String type;

    @TableField("is_default")
    private Boolean isDefault;

    /** 实时余额，不落库；由聚合查询填充 */
    @TableField(exist = false)
    @BigIntAsText
    private Long balanceCents;
}
