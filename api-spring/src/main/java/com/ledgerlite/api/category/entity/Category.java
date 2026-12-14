package com.ledgerlite.api.category.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.ledgerlite.api.common.web.BigIntAsText;
import lombok.Data;

@Data
@TableName("ledgerlite.ll_category_t")
public class Category {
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

    @TableField("icon")
    private String icon;

    @TableField("sort_order")
    private Integer sortOrder;

    @TableField("is_system")
    private Boolean isSystem;
}
